import { createHighlighterCore, type LanguageInput } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import ownRules from "../../assets/data/token-colors.json";
import { loadCustomThemes } from "./custom-themes";
import { themes } from "./settings";

/** Regla de `tokenColors` de un tema de VSCode. */
export interface ITokenRule {
  scope?: string | string[];
  settings: { foreground?: string; fontStyle?: string };
}

/** Gramáticas de VSCode por extensión; cada una se descarga al usarla. */
const GRAMMARS: [extensions: string, name: string, load: LanguageInput][] = [
  ["ts mts cts", "typescript", () => import("shiki/langs/typescript.mjs")],
  ["tsx", "tsx", () => import("shiki/langs/tsx.mjs")],
  ["js mjs cjs", "javascript", () => import("shiki/langs/javascript.mjs")],
  ["jsx", "jsx", () => import("shiki/langs/jsx.mjs")],
  ["json webmanifest", "json", () => import("shiki/langs/json.mjs")],
  ["jsonc", "jsonc", () => import("shiki/langs/jsonc.mjs")],
  ["css", "css", () => import("shiki/langs/css.mjs")],
  ["scss", "scss", () => import("shiki/langs/scss.mjs")],
  ["less", "less", () => import("shiki/langs/less.mjs")],
  ["html htm", "html", () => import("shiki/langs/html.mjs")],
  ["md markdown", "markdown", () => import("shiki/langs/markdown.mjs")],
  ["vue", "vue", () => import("shiki/langs/vue.mjs")],
  ["svelte", "svelte", () => import("shiki/langs/svelte.mjs")],
  ["astro", "astro", () => import("shiki/langs/astro.mjs")],
  ["rs", "rust", () => import("shiki/langs/rust.mjs")],
  ["toml", "toml", () => import("shiki/langs/toml.mjs")],
  ["yaml yml", "yaml", () => import("shiki/langs/yaml.mjs")],
  ["xml svg xaml csproj", "xml", () => import("shiki/langs/xml.mjs")],
  ["py pyw", "python", () => import("shiki/langs/python.mjs")],
  ["java", "java", () => import("shiki/langs/java.mjs")],
  ["kt kts", "kotlin", () => import("shiki/langs/kotlin.mjs")],
  ["cs", "csharp", () => import("shiki/langs/csharp.mjs")],
  ["c h", "c", () => import("shiki/langs/c.mjs")],
  ["cpp cc cxx hpp hh", "cpp", () => import("shiki/langs/cpp.mjs")],
  ["go", "go", () => import("shiki/langs/go.mjs")],
  ["php", "php", () => import("shiki/langs/php.mjs")],
  ["rb", "ruby", () => import("shiki/langs/ruby.mjs")],
  ["swift", "swift", () => import("shiki/langs/swift.mjs")],
  ["dart", "dart", () => import("shiki/langs/dart.mjs")],
  ["lua", "lua", () => import("shiki/langs/lua.mjs")],
  ["sql", "sql", () => import("shiki/langs/sql.mjs")],
  ["graphql gql", "graphql", () => import("shiki/langs/graphql.mjs")],
  ["sh bash zsh", "shellscript", () => import("shiki/langs/shellscript.mjs")],
  ["ps1 psm1", "powershell", () => import("shiki/langs/powershell.mjs")],
  ["bat cmd", "bat", () => import("shiki/langs/bat.mjs")],
  ["dockerfile", "docker", () => import("shiki/langs/docker.mjs")],
  ["ini env properties", "ini", () => import("shiki/langs/ini.mjs")],
];

/** Para temas sin reglas propias (IntelliJ): solo los colores que traen. */
const PLAIN_RULES: ITokenRule[] = [
  { scope: ["string"], settings: { foreground: "var(--syntax-string)" } },
  { scope: ["constant.numeric"], settings: { foreground: "var(--syntax-number)" } },
  {
    scope: ["keyword", "storage", "constant.language", "variable.language", "entity.name.tag"],
    settings: { foreground: "var(--syntax-keyword)" },
  },
  // En IntelliJ los operadores son texto normal, salvo los que son palabras.
  { scope: ["keyword.operator"], settings: { foreground: "var(--editor-foreground)" } },
  {
    scope: ["keyword.operator.new", "keyword.operator.expression"],
    settings: { foreground: "var(--syntax-keyword)" },
  },
  {
    scope: ["entity.name.function", "support.function"],
    settings: { foreground: "var(--syntax-function)" },
  },
  {
    scope: ["entity.name.type", "entity.name.class", "support.class", "support.type"],
    settings: { foreground: "var(--syntax-type)" },
  },
  {
    scope: ["comment", "punctuation.definition.comment"],
    settings: { foreground: "var(--syntax-comment)", fontStyle: "italic" },
  },
];

const highlighter = createHighlighterCore({
  themes: [],
  langs: [],
  engine: createJavaScriptRegexEngine({ forgiving: true }),
});

function rulesOf(themeId: string): [name: string, rules: ITokenRule[]] {
  // Los temas propios comparten reglas: sus colores son variables de App.css.
  if (themes.some((theme) => theme.id === themeId)) return ["dotcode", ownRules];
  const tokens = loadCustomThemes().find((theme) => theme.id === themeId)?.tokens;
  return tokens?.length ? [themeId, tokens] : ["plain", PLAIN_RULES];
}

/**
 * Gramática y colores para un archivo, como los resuelve VSCode; null si el
 * lenguaje no está en la lista.
 */
export async function loadTextmate(path: string, themeId: string) {
  const extension = path.split(/[./\\]/).pop()!.toLowerCase();
  const found = GRAMMARS.find(([extensions]) => extensions.split(" ").includes(extension));
  if (!found) return null;
  const [, language, load] = found;
  const [name, rules] = rulesOf(themeId);
  const core = await highlighter;
  if (!core.getLoadedLanguages().includes(language)) await core.loadLanguage(load);
  if (!core.getLoadedThemes().includes(name)) {
    await core.loadTheme({
      name,
      type: "dark",
      fg: "var(--editor-foreground)",
      bg: "#000000",
      settings: [
        { settings: { foreground: "var(--editor-foreground)", background: "#000000" } },
        ...rules,
      ],
    });
  }
  return {
    grammar: core.getLanguage(language),
    /** Activa este tema; hay que llamarlo antes de cada tanda de líneas. */
    use: () => core.setTheme(name),
  };
}

export type Textmate = NonNullable<Awaited<ReturnType<typeof loadTextmate>>>;
