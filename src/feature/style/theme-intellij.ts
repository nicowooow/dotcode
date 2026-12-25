import type { IThemeSource, SyntaxKey } from "./theme-import";
import { IncompleteThemeError, type ThemeFiles } from "./theme-package";
import { parseJsonc } from "./theme-vscode";

interface IIntellijTheme {
  name?: string;
  dark?: boolean;
  parentTheme?: string;
  editorScheme?: string;
  colors?: Record<string, string>;
  ui?: Record<string, unknown>;
}

/** Esquema de colores del editor (.icls, o el .xml de un plugin). */
interface IScheme {
  colors: Map<string, string>;
  /** Atributos: "KEYWORD.FOREGROUND" -> color. */
  attributes: Map<string, string>;
  /** Atributo -> aquel del que hereda. */
  inherits: Map<string, string>;
}

/** Los esquemas escriben el color sin "#" y sin los ceros de delante. */
const schemeColor = (value: string) =>
  `#${value.replace("#", "").padStart(value.length > 6 ? 8 : 6, "0")}`;

async function readScheme(files: ThemeFiles, path: string, depth = 0): Promise<IScheme> {
  const xml = new DOMParser().parseFromString(await files.get(path)!(), "text/xml");
  const root = xml.querySelector("scheme");
  if (!root) throw new Error(`${path} no es un esquema de IntelliJ válido.`);

  // El padre suele ser uno de fábrica (Darcula, Default) y no estar aquí.
  const parent = await findScheme(files, root.getAttribute("parent_scheme"), path);
  const scheme: IScheme =
    parent && depth < 5
      ? await readScheme(files, parent, depth + 1)
      : { colors: new Map(), attributes: new Map(), inherits: new Map() };

  for (const option of root.querySelectorAll(":scope > colors > option")) {
    const value = option.getAttribute("value");
    if (value) scheme.colors.set(option.getAttribute("name")!, schemeColor(value));
  }
  for (const option of root.querySelectorAll(":scope > attributes > option")) {
    const name = option.getAttribute("name")!;
    const from = option.getAttribute("baseAttributes");
    if (from) scheme.inherits.set(name, from);
    for (const part of option.querySelectorAll(":scope > value > option")) {
      const value = part.getAttribute("value");
      const kind = part.getAttribute("name")!;
      if (value && /GROUND$/.test(kind)) {
        scheme.attributes.set(`${name}.${kind}`, schemeColor(value));
      }
    }
  }
  return scheme;
}

/** Busca un esquema por ruta ("/themes/X.xml") o por su nombre ("X"). */
async function findScheme(
  files: ThemeFiles,
  wanted: string | null | undefined,
  except?: string,
) {
  if (!wanted) return undefined;
  const paths = [...files.keys()].filter(
    (path) => path !== except && /\.(xml|icls)$/i.test(path),
  );
  const file = wanted.split("/").pop()!.replace(/\.(xml|icls)$/i, "").toLowerCase();
  const byPath =
    paths.find((path) => `/${path}`.endsWith(wanted)) ??
    paths.find((path) => path.split("/").pop()!.replace(/\.\w+$/, "").toLowerCase() === file);
  if (byPath) return byPath;
  for (const path of paths) {
    const name = /<scheme\s[^>]*\bname="([^"]*)"/.exec(await files.get(path)!())?.[1];
    if (name === wanted) return path;
  }
}

/**
 * Clave de VSCode -> de dónde sale en IntelliJ, por orden de preferencia.
 * "@ATRIBUTO.FOREGROUND" y "$COLOR" son del esquema; el resto, de `ui`.
 */
const KEYS: Record<string, string[]> = {
  "editor.background": ["@TEXT.BACKGROUND", "Editor.background", "*.background"],
  "editor.foreground": ["@TEXT.FOREGROUND", "*.foreground"],
  "editor.selectionBackground": ["$SELECTION_BACKGROUND", "*.selectionBackground"],
  "editor.lineHighlightBackground": ["$CARET_ROW_COLOR"],
  "editor.findMatchBackground": ["@SEARCH_RESULT_ATTRIBUTES.BACKGROUND", "@TEXT_SEARCH_RESULT_ATTRIBUTES.BACKGROUND"],
  "editor.wordHighlightBackground": ["@IDENTIFIER_UNDER_CARET_ATTRIBUTES.BACKGROUND"],
  "editorCursor.foreground": ["$CARET_COLOR"],
  "editorLineNumber.foreground": ["$LINE_NUMBERS_COLOR"],
  "editorLineNumber.activeForeground": ["$LINE_NUMBER_ON_CARET_ROW_COLOR"],
  "editorGutter.addedBackground": ["$ADDED_LINES_COLOR"],
  "editorGutter.modifiedBackground": ["$MODIFIED_LINES_COLOR"],
  "editorGutter.deletedBackground": ["$DELETED_LINES_COLOR"],
  foreground: ["Label.foreground", "*.foreground"],
  descriptionForeground: ["Label.infoForeground", "Component.infoForeground", "*.infoForeground"],
  disabledForeground: ["Label.disabledForeground", "*.disabledForeground", "*.disabledText"],
  errorForeground: ["Label.errorForeground", "Component.errorFocusColor"],
  "activityBar.background": ["ToolWindow.Stripe.background", "MainWindow.background", "Panel.background", "*.background"],
  "activityBar.foreground": ["ToolWindow.Button.selectedBackground", "TabbedPane.underlineColor", "*.underlineColor"],
  "activityBar.inactiveForeground": ["ToolWindow.Button.foreground", "Label.foreground", "*.foreground"],
  "activityBarBadge.background": ["ToolWindow.Button.selectedBackground", "Button.default.startBackground", "TabbedPane.underlineColor", "*.underlineColor"],
  "activityBarBadge.foreground": ["ToolWindow.Button.selectedForeground", "Button.default.foreground"],
  "sideBar.background": ["ToolWindow.background", "Tree.background", "Panel.background", "*.background"],
  "sideBar.border": ["Borders.color", "*.borderColor", "Component.borderColor"],
  "panel.background": ["ToolWindow.background", "Panel.background", "*.background"],
  "titleBar.activeBackground": ["MainToolbar.background", "TitlePane.background", "MenuBar.background", "*.background"],
  "titleBar.activeForeground": ["MainToolbar.foreground", "TitlePane.foreground", "*.foreground"],
  "titleBar.border": ["MainWindow.Tab.borderColor", "Borders.color", "*.borderColor"],
  "statusBar.background": ["StatusBar.background", "*.background"],
  "statusBar.foreground": ["StatusBar.Widget.foreground", "Label.foreground", "*.foreground"],
  "statusBar.border": ["StatusBar.borderColor", "Borders.color", "*.borderColor"],
  "editorGroupHeader.tabsBackground": ["EditorTabs.background", "DefaultTabs.background", "*.background"],
  "tab.inactiveBackground": ["EditorTabs.background", "DefaultTabs.background", "*.background"],
  "tab.activeBackground": ["EditorTabs.underlinedTabBackground", "DefaultTabs.underlinedTabBackground", "*.background"],
  "tab.activeBorder": ["EditorTabs.underlineColor", "DefaultTabs.underlineColor", "TabbedPane.underlineColor", "*.underlineColor"],
  "tab.hoverBackground": ["EditorTabs.hoverBackground", "DefaultTabs.hoverBackground", "*.hoverBackground"],
  "tab.border": ["EditorTabs.borderColor", "Borders.color", "*.borderColor"],
  "list.activeSelectionBackground": ["List.selectionBackground", "Tree.selectionBackground", "*.selectionBackground"],
  "list.activeSelectionForeground": ["List.selectionForeground", "Tree.selectionForeground", "*.selectionForeground"],
  "list.inactiveSelectionBackground": ["List.selectionInactiveBackground", "Tree.selectionInactiveBackground", "*.selectionInactiveBackground"],
  "list.hoverBackground": ["List.hoverBackground", "Tree.hoverBackground", "*.hoverBackground", "ActionButton.hoverBackground"],
  "toolbar.hoverBackground": ["ActionButton.hoverBackground", "*.hoverBackground"],
  "button.background": ["Button.default.startBackground", "Button.startBackground"],
  "button.foreground": ["Button.default.foreground", "Button.foreground"],
  "button.secondaryBackground": ["Button.startBackground"],
  "button.secondaryForeground": ["Button.foreground", "*.foreground"],
  "input.background": ["TextField.background", "*.background"],
  "input.border": ["Component.borderColor", "*.borderColor"],
  "input.placeholderForeground": ["TextField.placeholderForeground", "Component.infoForeground", "*.infoForeground"],
  "dropdown.background": ["PopupMenu.background", "Menu.background", "Popup.background", "*.background"],
  "dropdown.border": ["Popup.borderColor", "Menu.borderColor", "*.borderColor"],
  "editorWidget.background": ["Popup.background", "PopupMenu.background", "*.background"],
  "editorWidget.border": ["Component.focusColor", "Component.focusedBorderColor", "*.focusColor", "Popup.borderColor"],
  "textLink.foreground": ["Link.activeForeground", "Link.foreground"],
  "progressBar.background": ["ProgressBar.progressColor", "ProgressBar.foreground"],
  "breadcrumb.foreground": ["@BREADCRUMBS_DEFAULT.FOREGROUND", "Label.infoForeground", "*.infoForeground"],
  "gitDecoration.modifiedResourceForeground": ["$FILESTATUS_MODIFIED", "*.modifiedItemForeground"],
  "gitDecoration.addedResourceForeground": ["$FILESTATUS_ADDED"],
  "terminal.ansiRed": ["@CONSOLE_RED_OUTPUT.FOREGROUND"],
  "terminal.ansiGreen": ["@CONSOLE_GREEN_OUTPUT.FOREGROUND"],
  "terminal.ansiYellow": ["@CONSOLE_YELLOW_OUTPUT.FOREGROUND"],
  "terminal.ansiBlue": ["@CONSOLE_BLUE_OUTPUT.FOREGROUND"],
  "terminal.ansiMagenta": ["@CONSOLE_MAGENTA_OUTPUT.FOREGROUND"],
  "terminal.ansiCyan": ["@CONSOLE_CYAN_OUTPUT.FOREGROUND"],
};

const ATTRIBUTES: Record<SyntaxKey, string[]> = {
  comment: ["DEFAULT_LINE_COMMENT", "DEFAULT_BLOCK_COMMENT", "DEFAULT_DOC_COMMENT"],
  string: ["DEFAULT_STRING"],
  keyword: ["DEFAULT_KEYWORD"],
  number: ["DEFAULT_NUMBER"],
  function: ["DEFAULT_FUNCTION_DECLARATION", "DEFAULT_FUNCTION_CALL", "DEFAULT_INSTANCE_METHOD"],
  type: ["DEFAULT_CLASS_NAME", "CLASS_NAME_ATTRIBUTES", "DEFAULT_CLASS_REFERENCE"],
};

/** Sin `ui` (un .icls suelto), la interfaz se deduce de los colores del editor. */
function convert(ui: Map<string, string>, scheme: IScheme | undefined, label?: string) {
  const attribute = (name: string, kind: string, depth = 0): string | undefined => {
    const own = scheme?.attributes.get(`${name}.${kind}`);
    const from = scheme?.inherits.get(name);
    return own ?? (from && depth < 10 ? attribute(from, kind, depth + 1) : undefined);
  };
  const lookup = (key: string) => {
    if (key.startsWith("$")) return scheme?.colors.get(key.slice(1));
    if (!key.startsWith("@")) return ui.get(key);
    const [name, kind] = key.slice(1).split(".");
    return attribute(name, kind);
  };
  const first = (keys: string[], read: (key: string) => string | undefined) => {
    for (const key of keys) {
      const value = read(key);
      if (value) return value;
    }
  };

  const source: IThemeSource = { label, colors: {}, syntax: {} };
  for (const [key, from] of Object.entries(KEYS)) {
    const value = first(from, lookup);
    if (value) source.colors[key] = value;
  }
  for (const [key, from] of Object.entries(ATTRIBUTES) as [SyntaxKey, string[]][]) {
    source.syntax[key] = first(from, (name) => attribute(name, "FOREGROUND"));
  }
  return source;
}

export async function schemeSource(files: ThemeFiles, path: string): Promise<IThemeSource> {
  return convert(new Map(), await readScheme(files, path));
}

/** Aplana `ui`: { Button: { default: { x } } } -> "Button.default.x". */
function flatten(node: Record<string, unknown>, prefix: string, out: Map<string, string>) {
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else if (value && typeof value === "object") {
      // Un valor puede cambiar según el sistema: se usa el de Windows.
      const perOs = value as Record<string, unknown>;
      const own = perOs["os.windows"] ?? perOs["os.default"];
      if (typeof own === "string") out.set(path, own);
      else flatten(perOs, path, out);
    }
  }
}

/** Busca el tema padre entre los archivos, por su nombre. */
async function findParent(files: ThemeFiles, name: string | undefined, except: string) {
  if (!name) return undefined;
  for (const [path, read] of files) {
    if (path === except || !/\.theme\.json$/i.test(path)) continue;
    if ((parseJsonc(await read()) as IIntellijTheme).name === name) return path;
  }
}

interface IUi {
  label?: string;
  isLight: boolean;
  /** Colores con nombre del tema (y de sus padres). */
  palette: Record<string, string>;
  /** Claves de `ui` aplanadas, sin resolver esos nombres. */
  raw: Map<string, string>;
  scheme?: string;
}

async function readUi(files: ThemeFiles, path: string, depth = 0): Promise<IUi> {
  const theme = parseJsonc(await files.get(path)!()) as IIntellijTheme;
  const parentPath = depth < 5 && (await findParent(files, theme.parentTheme, path));
  const parent = parentPath ? await readUi(files, parentPath, depth + 1) : undefined;
  const palette: Record<string, string> = { ...parent?.palette, ...theme.colors };
  const raw = new Map(parent?.raw);
  flatten(theme.ui ?? {}, "", raw);
  return {
    label: theme.name,
    isLight: theme.dark === false,
    palette,
    raw,
    scheme: theme.editorScheme ?? parent?.scheme,
  };
}

export async function intellijSource(
  files: ThemeFiles,
  path: string,
  allowIncomplete = false,
): Promise<IThemeSource> {
  const { label, isLight, palette, raw, scheme: wanted } = await readUi(files, path);
  // Los valores de `ui` pueden ser nombres de `colors`, también encadenados.
  const ui = new Map<string, string>();
  for (const [key, value] of raw) {
    let color = value;
    for (let i = 0; i < 5 && palette[color]; i++) color = palette[color];
    if (color.startsWith("#")) ui.set(key, color);
  }
  const schemePath = await findScheme(files, wanted);
  if (wanted && !schemePath && !allowIncomplete) {
    throw new IncompleteThemeError(
      `Falta el esquema «${wanted}», con los colores del código: elige también su archivo (.xml o .icls).`,
    );
  }
  const scheme = schemePath ? await readScheme(files, schemePath) : undefined;
  return { ...convert(ui, scheme, label), isLight };
}
