import { readThemeFiles, type ThemeFiles } from "../style/theme-package";
import { parseJsonc } from "../style/theme-vscode";
import { languageFromId } from "../workspace/languages";
import { showNotice } from "../workspace/workspace-store";
import { fromJetbrains, fromVscode } from "./snippet-body";
import { getSnippets, newSnippet, setSnippets, type ISnippet } from "./snippet-store";

interface IVscodeSnippet {
  prefix?: string | string[];
  body?: string | string[];
  description?: string | string[];
  scope?: string;
}

export interface IFound {
  snippets: ISnippet[];
  /** Cuántos tenían opciones o transformaciones que se han quitado. */
  simplified: number;
}

const asArray = <T>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/** Lee un archivo de snippets de VSCode (.json o .code-snippets). */
export function readVscode(text: string, fileLanguage: string | undefined, found: IFound) {
  const json = parseJsonc(text) as Record<string, IVscodeSnippet | null>;
  for (const [name, item] of Object.entries(json)) {
    if (!item || typeof item !== "object" || item.body === undefined) continue;
    const { body, isSimplified } = fromVscode(asArray(item.body).join("\n"));
    const scope = item.scope?.split(",").map((id) => id.trim()).filter(Boolean) ?? [];
    const languages = scope.length
      ? [...new Set(scope.map((id) => languageFromId(id) ?? id))]
      : asArray(fileLanguage);
    if (isSimplified) found.simplified++;
    // Con varias abreviaturas, una entrada por cada una.
    for (const prefix of asArray(item.prefix)) {
      found.snippets.push({ ...newSnippet(body), prefix, name, languages });
    }
  }
}

/** Contextos de JetBrains, por cómo empiezan; el resto vale para todo. */
const JETBRAINS_CONTEXTS: [start: string, languages: string[]][] = [
  ["JAVA_SCRIPT", ["JavaScript", "TypeScript", "JSX", "TSX"]],
  ["JS_", ["JavaScript", "TypeScript", "JSX", "TSX"]],
  ["JSX", ["JSX", "TSX"]],
  ["TypeScript", ["TypeScript", "TSX"]],
  ["TS_", ["TypeScript", "TSX"]],
  ["JAVA", ["Java"]],
  ["KOTLIN", ["Kotlin"]],
  ["HTML", ["HTML"]],
  ["XML", ["XML"]],
  ["CSS", ["CSS"]],
  ["SQL", ["SQL"]],
  ["PHP", ["PHP"]],
  ["Python", ["Python"]],
  ["GO", ["Go"]],
  ["RUST", ["Rust"]],
  ["RUBY", ["Ruby"]],
  ["SHELL", ["Shell"]],
];

/** Lee un .xml de live templates de JetBrains. */
function readJetbrains(xml: Document, found: IFound) {
  for (const template of xml.querySelectorAll("templateSet > template")) {
    const prefix = template.getAttribute("name");
    if (!prefix) continue;
    // Un valor por defecto entre comillas es texto; lo demás son funciones.
    const defaults = new Map(
      [...template.querySelectorAll("variable")].map((item) => [
        item.getAttribute("name") ?? "",
        /^"(.*)"$/.exec(item.getAttribute("defaultValue") ?? "")?.[1] ?? "",
      ]),
    );
    const languages = new Set<string>();
    for (const option of template.querySelectorAll('context > option[value="true"]')) {
      const context = option.getAttribute("name") ?? "";
      JETBRAINS_CONTEXTS.find(([start]) => context.startsWith(start))?.[1].forEach((item) =>
        languages.add(item),
      );
    }
    found.snippets.push({
      ...newSnippet(fromJetbrains(template.getAttribute("value") ?? "", defaults)),
      prefix,
      name: template.getAttribute("description") || prefix,
      languages: [...languages],
    });
  }
}

async function readFiles(files: ThemeFiles): Promise<IFound> {
  const found: IFound = { snippets: [], simplified: 0 };
  // Extensión de VSCode: su package.json dice qué archivos son snippets.
  const manifest = files.get("extension/package.json");
  if (manifest) {
    const { contributes } = parseJsonc(await manifest()) as {
      contributes?: { snippets?: { language?: string; path: string }[] };
    };
    for (const { language, path } of contributes?.snippets ?? []) {
      const read = files.get(`extension/${path.replace(/^\.\//, "")}`);
      const name = language && (languageFromId(language) ?? language);
      if (read) readVscode(await read(), name, found);
    }
    return found;
  }
  for (const [path, read] of files) {
    const text = await read();
    if (/<templateSet[\s>]/.test(text)) {
      const xml = new DOMParser().parseFromString(text, "text/xml");
      if (xml.querySelector("parsererror")) throw new Error(`${path} no es un XML válido.`);
      readJetbrains(xml, found);
    } else if (/\.(json|jsonc|code-snippets)$/i.test(path)) {
      // En VSCode, typescript.json son los snippets de TypeScript.
      const id = path.split("/").pop()!.replace(/\.[^.]+$/, "");
      try {
        readVscode(text, languageFromId(id), found);
      } catch {
        // En un paquete puede haber JSON ajeno; un archivo suelto sí importa.
        if (!path.includes("/")) throw new Error(`${path} no es un JSON válido.`);
      }
    }
  }
  return found;
}

/** Junta varios lenguajes del mismo snippet y quita los que ya están. */
function mergeNew(current: ISnippet[], imported: ISnippet[]) {
  const keyOf = ({ prefix, body }: ISnippet) => `${prefix}\n${body}`;
  const merged = new Map(current.map((item) => [keyOf(item), item]));
  let added = 0;
  for (const item of imported) {
    const known = merged.get(keyOf(item));
    if (!known) {
      added++;
      merged.set(keyOf(item), item);
    } else if (known.languages.length && !item.languages.every((id) => known.languages.includes(id))) {
      const languages = [...new Set([...known.languages, ...item.languages])];
      merged.set(keyOf(item), { ...known, languages });
    }
  }
  return { snippets: [...merged.values()], added };
}

async function importFiles(selected: File[]) {
  const { snippets: imported, simplified } = await readFiles(await readThemeFiles(selected));
  if (imported.length === 0) throw new Error("No hay ningún snippet en esos archivos.");
  const { snippets, added } = mergeNew(getSnippets().snippets, imported);
  setSnippets(snippets);
  const parts = [added === 1 ? "1 snippet importado." : `${added} snippets importados.`];
  if (added < imported.length) parts.push("Los repetidos se han juntado.");
  if (simplified) {
    parts.push(`${simplified} tenían listas de opciones o transformaciones: se han simplificado.`);
  }
  showNotice({ text: parts.join(" ") });
}

/** Pide archivos y los importa. Hay que llamarla desde un clic o un atajo. */
export function importSnippets() {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = ".json,.jsonc,.code-snippets,.xml,.vsix,.jar,.zip";
  input.dataset.purpose = "snippets";
  input.hidden = true;
  const finish = () => input.remove();
  input.addEventListener("cancel", finish);
  input.addEventListener("change", () => {
    importFiles([...(input.files ?? [])])
      .catch((reason) =>
        showNotice({ text: reason instanceof Error ? reason.message : String(reason) }),
      )
      .finally(finish);
  });
  // En la página: si no, el navegador puede descartarlo antes de elegir.
  document.body.append(input);
  input.click();
}
