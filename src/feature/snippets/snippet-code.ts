import { parseJsonc } from "../style/theme-vscode";
import { languageId } from "../workspace/languages";
import { toVscode } from "./snippet-body";
import { readVscode, type IFound } from "./snippet-import";
import type { ISnippet } from "./snippet-store";

/** Punto de partida cuando no hay ninguno. */
const EXAMPLE = `{
  // Lo mismo que en VSCode: \${1:texto} es un hueco y $0, el cursor al terminar.
  // "scope" son los lenguajes; sin él, sale en todos.
  "Función flecha": {
    "prefix": "fl",
    "scope": "typescript,javascript",
    "body": [
      "const \${1:nombre} = () => {",
      "  $0",
      "};"
    ]
  }
}
`;

/** Todos los snippets en el formato .code-snippets de VSCode. */
export function snippetsToCode(snippets: ISnippet[]): string {
  if (snippets.length === 0) return EXAMPLE;
  // Los que solo cambian en la abreviatura van juntos, como en VSCode.
  const groups = new Map<string, { prefixes: string[]; snippet: ISnippet }>();
  for (const snippet of snippets) {
    const { name, languages, body } = snippet;
    const id = JSON.stringify([name || snippet.prefix, languages, body]);
    const group = groups.get(id);
    if (group) group.prefixes.push(snippet.prefix);
    else groups.set(id, { prefixes: [snippet.prefix], snippet });
  }
  // Sin prototipo: un snippet puede llamarse «constructor».
  const entries: Record<string, unknown> = Object.create(null);
  for (const { prefixes, snippet } of groups.values()) {
    const { name, languages, body } = snippet;
    // El nombre es la clave: si se repite, se numera para no perder ninguno.
    const base = name || snippet.prefix;
    let key = base;
    for (let count = 2; key in entries; count++) key = `${base} (${count})`;
    entries[key] = {
      prefix: prefixes.length === 1 ? prefixes[0] : prefixes,
      ...(languages.length && { scope: languages.map(languageId).join(",") }),
      body: toVscode(body).split("\n"),
    };
  }
  return `${JSON.stringify(entries, null, 2)}\n`;
}

/** Lee el código; lanza un error claro si algo no se podría guardar. */
export function codeToSnippets(code: string): ISnippet[] {
  let json: unknown;
  try {
    json = parseJsonc(code);
  } catch (reason) {
    throw new Error(`No es un JSON válido. ${reason instanceof Error ? reason.message : ""}`);
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    throw new Error("Los snippets van dentro de un objeto: { … }.");
  }
  for (const [name, item] of Object.entries(json)) {
    if (!item?.prefix?.length || item.body === undefined) {
      throw new Error(`A «${name}» le falta "prefix" o "body".`);
    }
  }
  const found: IFound = { snippets: [], simplified: 0 };
  readVscode(code, undefined, found);
  return found.snippets;
}
