import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";

/** Lenguaje de un archivo según su nombre; null si no se conoce. */
export const languageOf = (path: string) =>
  LanguageDescription.matchFilename(languages, path.split("/").pop()!);

export const languageNames = languages
  .map((language) => language.name)
  .sort((a, b) => a.localeCompare(b));

/** Ids de VSCode que no coinciden con ningún nombre ni alias de aquí. */
const VSCODE_IDS: Record<string, string> = {
  javascriptreact: "JSX",
  typescriptreact: "TSX",
  shellscript: "Shell",
  jsonc: "JSON",
  dockercompose: "YAML",
};

/** Id de VSCode de un lenguaje ("TSX" -> "typescriptreact"). */
export const languageId = (name: string): string =>
  ({ JSX: "javascriptreact", TSX: "typescriptreact", Shell: "shellscript" })[name] ??
  name.toLowerCase();

/** Nombre del lenguaje con un id de VSCode ("typescriptreact" -> "TSX"). */
export const languageFromId = (id: string): string | undefined =>
  VSCODE_IDS[id] ?? LanguageDescription.matchLanguageName(languages, id, false)?.name;
