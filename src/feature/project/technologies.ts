import { technologies, type IStarter } from "../../assets/data/technologies";
import type { ToolWindowId } from "../../components/layout/interfaces/workbench";
import type { ISnippet } from "../snippets/snippet-store";

/** Dónde guarda cada proyecto sus tecnologías. */
export const PROJECT_FILE = ".dotcode/project.json";

const selected = (ids: string[]) => technologies.filter((item) => ids.includes(item.id));

/** Tecnologías de una carpeta sin configurar, por sus archivos. */
export function detectTechnologies(paths: string[]): string[] {
  return technologies
    .filter(
      // La lista de archivos no trae .git: no se puede saber, así que se incluye.
      ({ id, detect }) => id === "git" || paths.some((path) => detect.test(path)),
    )
    .map((item) => item.id);
}

/** Lee PROJECT_FILE; null si no es válido. */
export function parseTechnologies(text: string): string[] | null {
  try {
    const ids: unknown = JSON.parse(text).technologies;
    if (!Array.isArray(ids)) return null;
    return technologies.filter((item) => ids.includes(item.id)).map((item) => item.id);
  } catch {
    return null;
  }
}

/** Paneles que dependen de una tecnología y que el proyecto no usa. */
export const hiddenTools = (ids: string[]): ToolWindowId[] => [
  ...(ids.includes("git") ? [] : ["git" as const]),
  ...(usesDatabase(ids) ? [] : ["database" as const]),
];

export const usesDatabase = (ids: string[]) => ids.includes("sql") || ids.includes("nosql");

const cache = new Map<string, ISnippet[]>();

/** Snippets que traen las tecnologías del proyecto. */
export function projectSnippets(ids: string[]): ISnippet[] {
  const key = ids.join();
  let snippets = cache.get(key);
  if (!snippets) {
    snippets = selected(ids).flatMap((technology) =>
      (technology.snippets ?? []).map(([prefix, name, body]) => ({
        id: `${technology.id}.${prefix}`,
        prefix,
        name,
        body,
        languages: technology.languages,
      })),
    );
    cache.set(key, snippets);
  }
  return snippets;
}

/** Los snippets del usuario y, si no repiten abreviatura, los del proyecto. */
export const withProjectSnippets = (own: ISnippet[], ids: string[]) => [
  ...own,
  ...projectSnippets(ids).filter((item) => !own.some(({ prefix }) => prefix === item.prefix)),
];

function packageJson({ slug, has }: IStarter): string {
  const usesVite = has("react") || has("vue");
  const isTyped = has("typescript");
  const dependencies = {
    ...(has("react") && { react: "^19.1.0", "react-dom": "^19.1.0" }),
    ...(has("vue") && { vue: "^3.5.0" }),
  };
  const devDependencies = {
    ...(isTyped && has("react") && { "@types/react": "^19.1.8", "@types/react-dom": "^19.1.6" }),
    ...(has("react") && { "@vitejs/plugin-react": "^6.0.2" }),
    ...(has("vue") && { "@vitejs/plugin-vue": "^6.0.0" }),
    ...(isTyped && { typescript: "~6.0.3" }),
    ...(usesVite && { vite: "^8.0.16" }),
  };
  const scripts = usesVite
    ? { dev: "vite", build: "vite build" }
    : isTyped
      ? { build: "tsc", start: "node dist/index.js" }
      : { start: "node src/index.js" };
  return `${JSON.stringify(
    { name: slug, private: true, version: "0.1.0", type: "module", scripts, dependencies, devDependencies },
    null,
    2,
  )}\n`;
}

/** Contenido de PROJECT_FILE. */
export const projectConfig = (ids: string[]) =>
  `${JSON.stringify({ technologies: ids }, null, 2)}\n`;

/** Archivos de un proyecto nuevo. */
export function starterFiles(name: string, ids: string[]): Record<string, string> {
  const slug =
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^[-\d]+|-+$/g, "") || "proyecto";
  const starter: IStarter = { slug, has: (id) => ids.includes(id) };
  const files: Record<string, string> = { "README.md": `# ${name}\n` };
  for (const technology of selected(ids)) Object.assign(files, technology.files?.(starter));
  if (["typescript", "javascript", "react", "vue"].some(starter.has)) {
    files["package.json"] = packageJson(starter);
  }
  if (starter.has("git")) {
    const ignore = new Set(selected(ids).flatMap((item) => item.ignore ?? []));
    files[".gitignore"] = [...ignore, ""].join("\n");
  }
  files[PROJECT_FILE] = projectConfig(ids);
  return files;
}
