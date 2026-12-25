import { normalizeColor } from "./color";
import type { ITokenRule } from "./textmate";
import type { IThemeSource, SyntaxKey } from "./theme-import";
import { IncompleteThemeError, type ThemeFiles } from "./theme-package";

/** Recorta tras el primer valor: a veces el tema viene pegado varias veces. */
function firstValue(json: string): string {
  let depth = 0;
  for (const match of json.matchAll(/"(?:\\.|[^"\\])*"|[{}[\]]/g)) {
    if (match[0] === "{" || match[0] === "[") depth++;
    if ((match[0] === "}" || match[0] === "]") && --depth === 0)
      return json.slice(0, match.index + 1);
  }
  return json;
}

/** Lee JSON con comentarios y comas finales, como los temas de VSCode. */
export function parseJsonc(text: string): unknown {
  // El primer grupo conserva las cadenas: dentro puede haber "//" o ",}".
  const string = String.raw`("(?:\\.|[^"\\])*")`;
  const json = text
    .replace(/^\uFEFF/, "")
    .replace(new RegExp(String.raw`${string}|\/\/.*|\/\*[\s\S]*?\*\/`, "g"), "$1")
    .replace(new RegExp(String.raw`${string}|,(?=\s*[}\]])`, "g"), "$1");
  return JSON.parse(firstValue(json));
}

/** Regla tal como viene en el archivo, sin comprobar. */
type RawRule = Partial<ITokenRule>;

/** Deja las reglas con ámbito y con un color o un estilo válidos. */
function cleanRules(rules: RawRule[]): ITokenRule[] {
  return rules.flatMap(({ scope, settings }) => {
    const foreground = normalizeColor(settings?.foreground);
    const fontStyle = settings?.fontStyle;
    if (!scope?.length || (!foreground && typeof fontStyle !== "string")) return [];
    return {
      scope,
      settings: { ...(foreground && { foreground }), ...(fontStyle !== undefined && { fontStyle }) },
    };
  });
}

interface IVscodeTheme {
  name?: string;
  type?: string;
  include?: string;
  colors?: Record<string, string | null>;
  tokenColors?: RawRule[] | string;
}

/** Ámbitos TextMate de cada color del editor, por orden de preferencia. */
const SCOPES: Record<SyntaxKey, string[]> = {
  comment: ["comment.line", "comment"],
  string: ["string.quoted.double", "string"],
  keyword: ["keyword.control", "keyword", "storage.type", "storage"],
  number: ["constant.numeric", "constant"],
  function: ["entity.name.function", "support.function", "meta.function-call"],
  type: ["entity.name.type.class", "entity.name.type", "entity.name.class", "support.class", "support.type"],
};

/** Color de un ámbito: gana el selector más concreto y, a igualdad, el último. */
function colorOf(scope: string, rules: RawRule[]): string | undefined {
  let found: string | undefined;
  let length = 0;
  for (const { scope: selectors = [], settings } of rules) {
    if (!settings?.foreground) continue;
    const list = Array.isArray(selectors) ? selectors : selectors.split(",");
    for (const item of list) {
      const selector = item.trim();
      const matches = scope === selector || scope.startsWith(`${selector}.`);
      if (selector && matches && selector.length >= length) {
        found = settings.foreground;
        length = selector.length;
      }
    }
  }
  return found;
}

/** Junta un tema con los que incluye; el que incluye manda. */
async function readTheme(
  files: ThemeFiles,
  path: string,
  allowIncomplete: boolean,
  depth = 0,
) {
  const theme = parseJsonc(await files.get(path)!()) as IVscodeTheme;
  let colors: Record<string, string | null> = {};
  let rules: RawRule[] = [];
  if (theme.include) {
    const name = theme.include.split("/").pop()!;
    const folder = path.slice(0, path.lastIndexOf("/") + 1);
    const target = files.has(folder + name)
      ? folder + name
      : [...files.keys()].find((item) => item.split("/").pop() === name);
    if (target && depth <= 5) {
      ({ colors, rules } = await readTheme(files, target, allowIncomplete, depth + 1));
    } else if (!allowIncomplete) {
      throw new IncompleteThemeError(
        `Este tema necesita también ${name}: elige los dos archivos a la vez.`,
      );
    }
  }
  return {
    name: theme.name,
    type: theme.type,
    colors: { ...colors, ...theme.colors },
    rules: Array.isArray(theme.tokenColors) ? [...rules, ...theme.tokenColors] : rules,
  };
}

export async function vscodeSource(
  files: ThemeFiles,
  path: string,
  allowIncomplete = false,
): Promise<IThemeSource> {
  if (!files.has(path)) throw new Error(`Falta ${path} en el paquete.`);
  const { name, type, colors, rules } = await readTheme(files, path, allowIncomplete);
  // Las reglas sin ámbito son los colores generales de los temas antiguos.
  const general = rules.find((rule) => !rule.scope)?.settings as
    | { foreground?: string; background?: string }
    | undefined;
  const syntax: IThemeSource["syntax"] = {};
  for (const [key, scopes] of Object.entries(SCOPES) as [SyntaxKey, string[]][]) {
    for (const scope of scopes) syntax[key] ??= colorOf(scope, rules);
  }
  const defined = Object.entries(colors).filter(([, value]) => typeof value === "string");
  return {
    label: name,
    colors: {
      ...(general?.background && { "editor.background": general.background }),
      ...(general?.foreground && { "editor.foreground": general.foreground }),
      ...(Object.fromEntries(defined) as Record<string, string>),
    },
    syntax,
    tokens: cleanRules(rules),
    isLight: /light/i.test(type ?? ""),
  };
}
