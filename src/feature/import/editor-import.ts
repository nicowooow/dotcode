import { TAB_SIZES, clampFontSize, type ISettings } from "../style/settings";
import { toggleTitle, type ToggleKey } from "../style/settings-schema";
import { parseJsonc } from "../style/theme-vscode";
import type { ICommand } from "../../components/layout/interfaces/workbench";

/** Resultado de leer la configuración de otro editor. */
export interface IEditorImport {
  /** Lo que se va a cambiar, en palabras. */
  applied: string[];
  /** Lo que no se ha podido traer y por qué. */
  skipped: string[];
  changes: Partial<ISettings>;
  /** Imagen de fondo que usa el editor; hay que elegirla a mano. */
  backgroundImage?: string;
}

/** Comandos de VSCode que existen en DotCode. */
const VSCODE_COMMANDS: Record<string, string> = {
  "workbench.action.files.openFolder": "file.openFolder",
  "workbench.action.files.openFolderViaWorkspace": "file.openFolder",
  "workbench.action.files.save": "file.save",
  "workbench.action.closeActiveEditor": "file.closeTab",
  "workbench.action.closeAllEditors": "file.closeAll",
  "workbench.action.reopenClosedEditor": "file.reopenTab",
  "actions.find": "edit.find",
  "editor.action.startFindReplaceAction": "edit.replace",
  "editor.action.commentLine": "edit.comment",
  "editor.action.reindentselectedlines": "edit.indent",
  "editor.action.deleteLines": "edit.deleteLine",
  "editor.action.selectAll": "select.all",
  "editor.action.smartSelect.expand": "select.expand",
  "editor.action.addSelectionToNextFindMatch": "select.next",
  "editor.action.selectHighlights": "select.matches",
  "editor.action.insertCursorAbove": "select.cursorAbove",
  "editor.action.insertCursorBelow": "select.cursorBelow",
  "editor.action.moveLinesUpAction": "select.lineUp",
  "editor.action.moveLinesDownAction": "select.lineDown",
  "editor.action.copyLinesDownAction": "select.copyDown",
  "workbench.action.files.newUntitledFile": "file.new",
  "workbench.action.files.saveAll": "file.saveAll",
  "workbench.action.gotoLine": "nav.goToLine",
  "editor.action.jumpToBracket": "nav.bracket",
  "editor.action.nextMatchFindAction": "edit.findNext",
  "editor.action.previousMatchFindAction": "edit.findPrevious",
  "editor.action.blockComment": "edit.blockComment",
  "editor.action.formatDocument": "edit.indent",
  "editor.action.indentLines": "edit.indentMore",
  "editor.action.outdentLines": "edit.indentLess",
  "editor.action.insertLineAfter": "edit.lineBelow",
  "editor.action.insertLineBefore": "edit.lineAbove",
  "editor.action.quickFix": "edit.actions",
  "editor.toggleFold": "edit.fold",
  "editor.foldAll": "edit.foldAll",
  "editor.unfoldAll": "edit.unfoldAll",
  "editor.action.copyLinesUpAction": "select.copyUp",
  expandLineSelection: "select.line",
  "workbench.action.zoomIn": "view.zoomIn",
  "workbench.action.zoomOut": "view.zoomOut",
  "workbench.action.zoomReset": "view.zoomReset",
  "workbench.action.selectTheme": "view.theme",
  "editor.action.insertSnippet": "snippets.insert",
  "workbench.action.reloadWindow": "view.reload",
  "workbench.action.openSettings": "file.settings",
  undo: "edit.undo",
  redo: "edit.redo",
  "workbench.action.quickOpen": "nav.goToFile",
  "workbench.action.showCommands": "nav.commands",
  "workbench.action.nextEditor": "nav.nextTab",
  "workbench.action.previousEditor": "nav.previousTab",
  "workbench.view.explorer": "view.explorer",
  "workbench.view.search": "view.search",
  "workbench.action.findInFiles": "view.search",
  "workbench.view.scm": "view.git",
  "outline.focus": "view.outline",
  "workbench.action.terminal.toggleTerminal": "view.terminal",
  "workbench.actions.view.problems": "view.problems",
  "workbench.action.toggleSidebarVisibility": "view.sideBar",
  "workbench.action.toggleAuxiliaryBar": "view.leftBar",
  "workbench.action.togglePanel": "view.bottomPanel",
  "workbench.action.toggleZenMode": "view.focusEditor",
  "workbench.action.debug.run": "run.start",
  "workbench.action.debug.start": "run.debug",
};

/** Acciones de los IDE de JetBrains que existen en DotCode. */
const JETBRAINS_ACTIONS: Record<string, string> = {
  OpenFile: "file.openFolder",
  SaveAll: "file.save",
  CloseContent: "file.closeTab",
  CloseAllEditors: "file.closeAll",
  ReopenClosedTab: "file.reopenTab",
  Find: "edit.find",
  Replace: "edit.replace",
  CommentByLineComment: "edit.comment",
  AutoIndentLines: "edit.indent",
  EditorDeleteLine: "edit.deleteLine",
  $SelectAll: "select.all",
  EditorSelectWord: "select.expand",
  SelectNextOccurrence: "select.next",
  SelectAllOccurrences: "select.matches",
  EditorCloneCaretAbove: "select.cursorAbove",
  EditorCloneCaretBelow: "select.cursorBelow",
  MoveLineUp: "select.lineUp",
  MoveLineDown: "select.lineDown",
  EditorDuplicate: "select.copyDown",
  NewFile: "file.new",
  GotoLine: "nav.goToLine",
  EditorMatchBrace: "nav.bracket",
  FindNext: "edit.findNext",
  FindPrevious: "edit.findPrevious",
  CommentByBlockComment: "edit.blockComment",
  EditorStartNewLine: "edit.lineBelow",
  EditorStartNewLineBefore: "edit.lineAbove",
  EditorToggleCase: "edit.toggleCase",
  ShowIntentionActions: "edit.actions",
  CollapseAllRegions: "edit.foldAll",
  ExpandAllRegions: "edit.unfoldAll",
  EditorIncreaseFontSize: "view.zoomIn",
  EditorDecreaseFontSize: "view.zoomOut",
  EditorResetFontSize: "view.zoomReset",
  InsertLiveTemplate: "snippets.insert",
  SaveAsTemplate: "snippets.create",
  ShowSettings: "file.advancedSettings",
  $Undo: "edit.undo",
  $Redo: "edit.redo",
  SearchEverywhere: "nav.searchEverywhere",
  GotoFile: "nav.goToFile",
  GotoAction: "nav.commands",
  NextTab: "nav.nextTab",
  PreviousTab: "nav.previousTab",
  ActivateProjectToolWindow: "view.explorer",
  FindInPath: "view.search",
  ActivateVersionControlToolWindow: "view.git",
  ActivateCommitToolWindow: "view.git",
  ActivateStructureToolWindow: "view.outline",
  ActivateTerminalToolWindow: "view.terminal",
  ActivateProblemsViewToolWindow: "view.problems",
  HideAllWindows: "view.focusEditor",
  Run: "run.start",
  Debug: "run.debug",
};

/** Nombre de cada tecla en KeyboardEvent.key. */
const KEY_NAMES: Record<string, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  pageup: "PageUp",
  pagedown: "PageDown",
  home: "Home",
  end: "End",
  enter: "Enter",
  escape: "Escape",
  tab: "Tab",
  space: " ",
  backspace: "Backspace",
  delete: "Delete",
  insert: "Insert",
  comma: ",",
  period: ".",
  slash: "/",
  minus: "-",
  semicolon: ";",
};

/** Traduce "ctrl+shift+p" o "shift ctrl P" a "Ctrl+Shift+P"; null si no se puede. */
function readKeys(text: string): string | null {
  const parts = text.trim().toLowerCase().split(/[+\s]+/);
  const has = (...names: string[]) => names.some((name) => parts.includes(name));
  const rest = parts.filter(
    (part) => !/^(ctrl|control|cmd|meta|win|shift|alt)$/.test(part),
  );
  if (rest.length !== 1) return null;
  const name = rest[0].replace(/_/g, "");
  const key =
    KEY_NAMES[name] ??
    (/^f\d{1,2}$/.test(name) || name.length === 1 ? name.toUpperCase() : null);
  if (!key) return null;
  return [
    has("ctrl", "control", "cmd", "meta") && "Ctrl",
    has("shift") && "Shift",
    has("alt") && "Alt",
    key,
  ]
    .filter(Boolean)
    .join("+");
}

/** Atajo de una o dos pulsaciones ("Ctrl+K Ctrl+S"). */
function readChord(steps: string[]): string | null {
  const keys = steps.map(readKeys);
  return keys.length <= 2 && keys.every(Boolean) ? keys.join(" ") : null;
}

type Keys = Record<string, string | null>;

function readVscodeKeys(entries: unknown[], result: IEditorImport, keys: Keys, commands: ICommand[]) {
  let unknown = 0;
  for (const entry of entries as { key?: string; command?: string }[]) {
    if (typeof entry?.key !== "string" || typeof entry.command !== "string") continue;
    const isRemoval = entry.command.startsWith("-");
    const id = VSCODE_COMMANDS[entry.command.replace(/^-/, "")];
    if (!id) {
      if (!isRemoval) unknown++;
      continue;
    }
    const value = readChord(entry.key.trim().split(/\s+/));
    if (isRemoval) {
      const current = id in keys ? keys[id] : commands.find((item) => item.id === id)?.keys;
      if (value !== null && value === current) keys[id] = null;
    } else if (value) keys[id] = value;
    else result.skipped.push(`${entry.key}: no se reconocen esas teclas`);
  }
  if (unknown) {
    result.skipped.push(`${unknown} atajos de funciones que DotCode aún no tiene`);
  }
}

function readKeymap(xml: Document, result: IEditorImport, keys: Keys) {
  let unknown = 0;
  for (const action of xml.querySelectorAll("keymap > action")) {
    const id = JETBRAINS_ACTIONS[action.getAttribute("id") ?? ""];
    // Una acción vacía es un atajo quitado; con varios, vale el último.
    const shortcuts = [...action.querySelectorAll("keyboard-shortcut")];
    if (!id) {
      if (shortcuts.length) unknown++;
      continue;
    }
    if (shortcuts.length === 0) {
      keys[id] = null;
      continue;
    }
    const values = shortcuts
      .map((item) =>
        readChord(
          ["first-keystroke", "second-keystroke"].flatMap((name) => item.getAttribute(name) ?? []),
        ),
      );
    const value = values.filter(Boolean).pop();
    if (value) keys[id] = value;
    else result.skipped.push(`${action.getAttribute("id")}: atajo que aún no se admite`);
  }
  if (unknown) {
    result.skipped.push(`${unknown} atajos de funciones que DotCode aún no tiene`);
  }
}

function setTabSize(value: unknown, result: IEditorImport) {
  if (typeof value !== "number") return;
  if (!TAB_SIZES.includes(value)) {
    result.skipped.push(`Tabulación de ${value} espacios`);
    return;
  }
  result.changes.tabSize = value;
  result.applied.push(`Tabulación: ${value} espacios`);
}

function setFontSize(value: unknown, result: IEditorImport) {
  if (typeof value !== "number") return;
  result.changes.fontSize = clampFontSize(value);
  result.applied.push(`Tamaño de letra: ${result.changes.fontSize} px`);
}

/** Lee la extensión «background» (shalldie), con la imagen a pantalla completa. */
function readBackground(json: Record<string, unknown>, result: IEditorImport) {
  const fullscreen = json["background.fullscreen"] as
    | { images?: unknown; style?: Record<string, unknown> }
    | undefined;
  const images = fullscreen?.images;
  if (json["background.enabled"] === false || !Array.isArray(images)) return;
  const image = images.find((item): item is string => typeof item === "string");
  if (!image) return;

  const { changes } = result;
  const style = fullscreen?.style ?? {};
  const opacity = Number(style.opacity);
  // La extensión admite más de 1, pero ya es el máximo.
  if (style.opacity !== undefined && opacity >= 0) {
    changes.backgroundOpacity = Math.min(1, opacity);
  }
  for (const [name, key] of [
    ["background-size", "backgroundSize"],
    ["background-position", "backgroundPosition"],
  ] as const) {
    const value = style[name];
    if (typeof value === "string" && CSS.supports(name, value)) changes[key] = value;
  }
  result.applied.push("Fondo: tamaño, posición e intensidad");
  if (images.length > 1) result.skipped.push("Más de una imagen de fondo: se usa la primera");
  result.backgroundImage = decodeURIComponent(image.split(/[\\/]/).pop()!);
}

/** Ajustes de sí o no de VSCode; sus otros valores ("off", "none"…) también valen. */
const VSCODE_TOGGLES: Record<string, ToggleKey> = {
  "editor.insertSpaces": "insertSpaces",
  "editor.folding": "foldGutter",
  "editor.renderLineHighlight": "activeLine",
  "editor.occurrencesHighlight": "matchHighlight",
  "editor.matchBrackets": "bracketMatching",
  "editor.guides.indentation": "indentGuides",
  "editor.scrollBeyondLastLine": "scrollPastEnd",
  "editor.autoClosingBrackets": "closeBrackets",
  "files.trimTrailingWhitespace": "trimOnSave",
  "files.insertFinalNewline": "finalNewline",
  "breadcrumbs.enabled": "breadcrumbs",
  "workbench.statusBar.visible": "statusBar",
};

const VSCODE_AUTO_SAVE: Record<string, ISettings["autoSave"]> = {
  off: "off",
  afterDelay: "delay",
  onFocusChange: "blur",
  onWindowChange: "blur",
};

function readVscodeSettings(json: Record<string, unknown>, result: IEditorImport) {
  const { changes, applied } = result;
  setFontSize(json["editor.fontSize"], result);
  setTabSize(json["editor.tabSize"], result);
  const font = json["editor.fontFamily"];
  if (typeof font === "string" && CSS.supports("font-family", font)) {
    changes.fontFamily = font;
    applied.push(`Letra: ${font}`);
  }
  const ligatures = json["editor.fontLigatures"];
  if (ligatures !== undefined) {
    changes.fontLigatures = Boolean(ligatures);
    applied.push(`Ligaduras: ${changes.fontLigatures ? "sí" : "no"}`);
  }
  if (json["editor.lineNumbers"] !== undefined) {
    changes.lineNumbers = json["editor.lineNumbers"] !== "off";
    applied.push(`Números de línea: ${changes.lineNumbers ? "sí" : "no"}`);
  }
  if (json["editor.wordWrap"] !== undefined) {
    changes.wordWrap = json["editor.wordWrap"] !== "off";
    applied.push(`Partir líneas largas: ${changes.wordWrap ? "sí" : "no"}`);
  }
  for (const [name, key] of Object.entries(VSCODE_TOGGLES)) {
    const value = json[name];
    if (value === undefined) continue;
    changes[key] = value !== false && !/^(off|never|none)$/.test(String(value));
    applied.push(`${toggleTitle(key)}: ${changes[key] ? "sí" : "no"}`);
  }
  const autoSave = VSCODE_AUTO_SAVE[String(json["files.autoSave"])];
  if (autoSave) {
    changes.autoSave = autoSave;
    applied.push(`Guardado automático: ${autoSave === "off" ? "no" : "sí"}`);
  }
  const delay = json["files.autoSaveDelay"];
  if (typeof delay === "number") changes.autoSaveDelay = Math.min(10000, Math.max(200, delay));
  readBackground(json, result);
  if (json["workbench.colorTheme"]) {
    result.skipped.push("Tema de color: se importa aparte, con «Importar tema…»");
  }
  if (json["editor.formatOnSave"]) {
    result.skipped.push("Formatear al guardar: DotCode aún no formatea");
  }
}

function readFontOptions(xml: Document, result: IEditorImport) {
  const option = (name: string) =>
    xml
      .querySelector(`component[name="DefaultFont"] > option[name="${name}"]`)
      ?.getAttribute("value");
  const size = option("FONT_SIZE");
  if (size) setFontSize(Number(size), result);
  const family = option("FONT_FAMILY");
  if (family) {
    result.changes.fontFamily = JSON.stringify(family);
    result.applied.push(`Letra: ${family}`);
  }
  const ligatures = option("USE_LIGATURES");
  if (ligatures) {
    result.changes.fontLigatures = ligatures === "true";
    result.applied.push(`Ligaduras: ${ligatures === "true" ? "sí" : "no"}`);
  }
}

/**
 * Lee settings.json y keybindings.json de VSCode (y Cursor, Windsurf,
 * VSCodium) y los .xml de atajos y letra de JetBrains. Solo mira las claves
 * que conoce: el resto del archivo, que puede tener claves privadas, ni se
 * guarda ni se enseña.
 */
export async function readEditorConfig(
  files: Iterable<File>,
  commands: ICommand[],
  currentKeys: Keys,
): Promise<IEditorImport> {
  const result: IEditorImport = { applied: [], skipped: [], changes: {} };
  const keys: Keys = { ...currentKeys };
  for (const file of files) {
    const text = await file.text();
    if (/\.xml$/i.test(file.name)) {
      const xml = new DOMParser().parseFromString(text, "text/xml");
      if (xml.querySelector("parsererror")) throw new Error(`${file.name} no es un XML válido.`);
      if (xml.querySelector("keymap")) readKeymap(xml, result, keys);
      else if (xml.querySelector('component[name="DefaultFont"]')) readFontOptions(xml, result);
      else result.skipped.push(`${file.name}: no tiene atajos ni letra`);
      continue;
    }
    let json: unknown;
    try {
      json = parseJsonc(text);
    } catch {
      throw new Error(`${file.name} no es un JSON válido.`);
    }
    if (Array.isArray(json)) readVscodeKeys(json, result, keys, commands);
    else readVscodeSettings(json as Record<string, unknown>, result);
  }

  const changed = Object.keys(keys).filter((id) => keys[id] !== currentKeys[id]);
  if (changed.length) {
    result.changes.keys = keys;
    for (const id of changed) {
      const title = commands.find((command) => command.id === id)?.title ?? id;
      result.applied.push(`Atajo de «${title}»: ${keys[id] ?? "ninguno"}`);
    }
  }
  return result;
}
