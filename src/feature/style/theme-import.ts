import { normalizeColor, opaque, readable, luminance } from "./color";
import { intellijSource, schemeSource } from "./theme-intellij";
import type { ITokenRule } from "./textmate";
import { IncompleteThemeError, type ThemeFiles } from "./theme-package";
import { parseJsonc, vscodeSource } from "./theme-vscode";

/** Tema importado, ya convertido a las variables de App.css. */
export interface ICustomTheme {
  id: string;
  label: string;
  isLight: boolean;
  /** Nombre de la variable, sin "--", y su color. */
  vars: Record<string, string>;
  /** Reglas de color del código, si es un tema de VSCode. */
  tokens?: ITokenRule[];
}

/** Colores del código que sabe pintar el editor (variables --syntax-*). */
export type SyntaxKey =
  | "comment"
  | "string"
  | "keyword"
  | "number"
  | "function"
  | "type";

/** Punto común de los dos formatos: claves de color de VSCode y sintaxis. */
export interface IThemeSource {
  label?: string;
  colors: Record<string, string>;
  syntax: Partial<Record<SyntaxKey, string>>;
  tokens?: ITokenRule[];
  /** Lo que dice el tema; solo cuenta si no trae el fondo del editor. */
  isLight?: boolean;
}

/** Tema encontrado en los archivos; se convierte solo si se elige. */
export interface IThemeOffer {
  label: string;
  /** Si falta algo lanza IncompleteThemeError, salvo con `allowIncomplete`. */
  load: (allowIncomplete?: boolean) => Promise<IThemeSource>;
}

const baseName = (path: string) => path.split("/").pop()!;
const labelFromPath = (path: string) =>
  baseName(path).replace(/(\.theme|-color-theme)?\.\w+$/i, "");

/** Busca todos los temas de VSCode e IntelliJ que hay en los archivos. */
export async function findThemes(files: ThemeFiles): Promise<IThemeOffer[]> {
  // Extensión de VSCode: su package.json dice cuáles son los temas.
  const manifest = files.get("extension/package.json");
  if (manifest) {
    const { contributes } = parseJsonc(await manifest()) as {
      contributes?: { themes?: { label?: string; path: string }[] };
    };
    return (contributes?.themes ?? []).map(({ label, path }) => ({
      // Un "%clave%" es un texto traducido que vive en otro archivo.
      label: label && !label.startsWith("%") ? label : labelFromPath(path),
      load: (allowIncomplete) =>
        vscodeSource(files, `extension/${path.replace(/^\.\//, "")}`, allowIncomplete),
    }));
  }

  // Plugin de IntelliJ: los esquemas (.xml) los carga cada tema.
  const paths = [...files.keys()];
  const intellij = paths.filter((path) => /\.theme\.json$/i.test(path));
  const isPlugin = paths.some((path) => path.endsWith("META-INF/plugin.xml"));
  const candidates = isPlugin && intellij.length ? intellij : paths;

  const offers: (IThemeOffer & { file: string })[] = [];
  const schemes: IThemeOffer[] = [];
  const included = new Set<string>();
  for (const path of candidates) {
    const text = await files.get(path)!();
    if (/<scheme\s/.test(text)) {
      schemes.push({ label: labelFromPath(path), load: () => schemeSource(files, path) });
      continue;
    }
    if (!text.trimStart().startsWith("{") && !text.trimStart().startsWith("/")) continue;
    let json: Record<string, unknown>;
    try {
      json = parseJsonc(text) as Record<string, unknown>;
    } catch {
      // En un paquete puede haber JSON ajeno; un archivo suelto sí importa.
      if (files.size === 1) throw new Error(`${path} no es un JSON válido.`);
      continue;
    }
    const label = typeof json.name === "string" ? json.name : labelFromPath(path);
    if (json.ui || json.editorScheme) {
      offers.push({
        label,
        file: baseName(path),
        load: (allowIncomplete) => intellijSource(files, path, allowIncomplete),
      });
    } else if (json.colors || json.tokenColors || json.include) {
      if (typeof json.include === "string") included.add(baseName(json.include));
      offers.push({
        label,
        file: baseName(path),
        load: (allowIncomplete) => vscodeSource(files, path, allowIncomplete),
      });
    }
  }
  // Elegidos junto a su tema, los esquemas ya van dentro de él.
  if (offers.length === 0) return schemes;
  const main = offers.filter((offer) => !included.has(offer.file));
  return main.length ? main : offers;
}

/** De dónde sale cada color de la paleta (--p-*), por orden de preferencia. */
const PALETTE: Record<string, string[]> = {
  bg: ["activityBar.background", "sideBar.background", "editor.background"],
  surface: ["editor.background", "sideBar.background"],
  "surface-alt": ["input.background", "peekViewResult.background", "sideBar.background", "editor.background"],
  border: ["sideBar.border", "panel.border", "editorGroup.border", "tab.border", "input.border", "dropdown.border"],
  hover: ["toolbar.hoverBackground", "list.hoverBackground", "tab.activeBackground"],
  button: ["button.secondaryBackground", "button.background"],
  related: ["editor.wordHighlightBackground", "editor.selectionHighlightBackground", "list.hoverBackground"],
  "code-block": ["textCodeBlock.background", "editorWidget.background", "sideBar.background"],
  shadow: ["widget.shadow"],
  accent: ["activityBarBadge.background", "button.background", "progressBar.background", "textLink.foreground", "focusBorder"],
  "on-accent": ["activityBarBadge.foreground", "button.foreground"],
  selection: ["list.activeSelectionBackground", "list.focusBackground", "editor.selectionBackground"],
  "selection-dim": ["list.inactiveSelectionBackground", "editor.selectionBackground"],
  "on-selection": ["list.activeSelectionForeground", "foreground", "editor.foreground"],
  match: ["editor.findMatchBackground"],
  ink: ["editor.foreground", "foreground"],
  fg: ["foreground", "sideBar.foreground", "editor.foreground"],
  "fg-editor": ["editor.foreground", "foreground"],
  "fg-muted": ["descriptionForeground", "foreground", "editor.foreground"],
  "fg-subtle": ["breadcrumb.foreground", "tab.inactiveForeground", "editorLineNumber.foreground", "foreground"],
  "fg-button": ["button.secondaryForeground", "button.foreground", "foreground"],
  "fg-icon": ["icon.foreground", "foreground"],
  "fg-disabled": ["disabledForeground", "gitDecoration.ignoredResourceForeground"],
  "fg-faint": ["disabledForeground", "gitDecoration.ignoredResourceForeground"],
  error: ["errorForeground", "editorError.foreground"],
  "error-bg": ["inputValidation.errorBackground"],
  "warning-bg": ["inputValidation.warningBackground"],
  added: ["editorGutter.addedBackground"],
  removed: ["editorGutter.deletedBackground"],
  modified: ["editorGutter.modifiedBackground"],
  red: ["terminal.ansiRed"],
  green: ["terminal.ansiGreen", "gitDecoration.addedResourceForeground"],
  yellow: ["terminal.ansiYellow"],
  blue: ["terminal.ansiBlue"],
  magenta: ["terminal.ansiMagenta"],
  cyan: ["terminal.ansiCyan"],
};

const SYNTAX_PALETTE: Record<string, SyntaxKey> = {
  comment: "comment",
  string: "string",
  boolean: "keyword",
  number: "number",
  function: "function",
  class: "type",
  enum: "type",
};

/** Texto y fondo que la interfaz usa juntos: si falta el texto, se calcula. */
const TEXT_ON: [text: string, background: string][] = [
  ["activityBarBadge.foreground", "activityBarBadge.background"],
  ["badge.foreground", "badge.background"],
  ["button.foreground", "button.background"],
  ["button.secondaryForeground", "button.secondaryBackground"],
  ["statusBar.foreground", "statusBar.background"],
  ["titleBar.activeForeground", "titleBar.activeBackground"],
  ["dropdown.foreground", "dropdown.background"],
  ["list.activeSelectionForeground", "list.activeSelectionBackground"],
  ["keybindingLabel.foreground", "keybindingLabel.background"],
];

/** Lee una variable del tema propio en el que se apoya el importado. */
export type ReadBase = (base: "claro" | "oscuro", name: string) => string;

/** Convierte un tema leído a las variables de la aplicación. */
export function buildTheme(
  source: IThemeSource,
  label: string,
  readBase: ReadBase,
  allowIncomplete = false,
): ICustomTheme {
  // Compilado, el CSS abrevia: #ffffff llega como #fff.
  const readPalette = (base: "claro" | "oscuro", name: string) => {
    const value = readBase(base, `--p-${name}`);
    return normalizeColor(value) ?? value;
  };

  const colors: Record<string, string> = {};
  for (const [key, value] of Object.entries(source.colors)) {
    const color = /^[\w.]+$/.test(key) && normalizeColor(value);
    if (color) colors[key] = color;
  }
  let background = colors["editor.background"] ?? colors["sideBar.background"];
  if (!background) {
    if (!allowIncomplete) {
      throw new IncompleteThemeError(`«${label}» no define el fondo del editor.`);
    }
    background = readPalette(source.isLight ? "claro" : "oscuro", "surface");
  }
  const isLight = luminance(background) > 0.18;
  const base = isLight ? "claro" : "oscuro";
  const surface = opaque(background, isLight ? "#ffffff" : "#000000");
  const fallbackText = colors.foreground ?? colors["editor.foreground"];

  for (const [text, over] of TEXT_ON) {
    if (!colors[over] || colors[text]) continue;
    // El texto del tema; si no se lee, el de las insignias; si no, blanco o negro.
    const under = opaque(colors[over], surface);
    const badge = readable(colors["activityBarBadge.foreground"], under);
    colors[text] = readable(fallbackText, under) === fallbackText ? fallbackText : badge;
  }

  const vars: Record<string, string> = {};
  for (const [name, keys] of Object.entries(PALETTE)) {
    const key = keys.find((item) => colors[item]);
    vars[`p-${name}`] = key ? colors[key] : readPalette(base, name);
  }
  vars["p-bg"] = opaque(vars["p-bg"], surface);
  vars["p-surface"] = surface;
  vars["p-on-accent"] = readable(vars["p-on-accent"], opaque(vars["p-accent"], surface));
  vars["p-on-selection"] = readable(
    vars["p-on-selection"],
    opaque(vars["p-selection"], surface),
  );

  // Las claves que trae el tema mandan sobre la paleta, si App.css las usa.
  for (const [key, color] of Object.entries(colors)) {
    const name = key.replace(/\./g, "-");
    if (readBase(base, `--${name}`)) vars[name] = color;
  }
  // Opaco: también se usa sobre la barra de título, que puede ser oscura.
  const hover = opaque(vars["p-hover"], surface);
  vars["toolbar-hoverBackground"] = hover;
  vars["toolbar-hoverForeground"] = readable(vars["p-fg"], hover);

  // Un tema que no colorea nada del código usa la sintaxis del tema base.
  const hasSyntax = Object.values(source.syntax).some(Boolean);
  for (const [name, key] of Object.entries(SYNTAX_PALETTE)) {
    const color =
      normalizeColor(source.syntax[key]) ??
      (hasSyntax ? vars["p-fg-editor"] : readPalette(base, name));
    vars[`p-${name}`] = color;
    vars[`syntax-${key}`] = color;
  }
  const tokens = source.tokens?.length ? { tokens: source.tokens } : undefined;
  return { id: `custom-${crypto.randomUUID()}`, label, isLight, vars, ...tokens };
}
