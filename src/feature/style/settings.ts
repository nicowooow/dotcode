import { loadCustomThemes } from "./custom-themes";

/**
 * Temas propios. Los colores de cada uno están en App.css, en su bloque
 * [data-theme="id"]; para añadir otro, crea el bloque y su línea aquí.
 */
export const themes = [
  { id: "nico", label: "Nico" },
  { id: "claro", label: "Claro" },
  { id: "oscuro", label: "Oscuro" },
  { id: "gris", label: "Gris" },
  { id: "neon", label: "Neón" },
  { id: "contraste", label: "Contraste" },
] as const;

/** Preferencias del usuario. */
export interface ISettings {
  /** Id de un tema propio o de uno importado. */
  theme: string;
  /** Tamaño de letra del código, en px. */
  fontSize: number;
  lineNumbers: boolean;
  wordWrap: boolean;
  animations: boolean;
  /** Como en CSS; vacía usa la de DotCode. */
  fontFamily: string;
  /** Une símbolos como => o != si la letra lo permite. */
  fontLigatures: boolean;
  /** Proporción del tamaño de letra. */
  lineHeight: number;
  tabSize: number;
  /** Falso sangra con tabulaciones. */
  insertSpaces: boolean;
  foldGutter: boolean;
  activeLine: boolean;
  matchHighlight: boolean;
  bracketMatching: boolean;
  indentGuides: boolean;
  whitespace: boolean;
  trailingSpaces: boolean;
  scrollPastEnd: boolean;
  cursorBlink: boolean;
  suggestions: boolean;
  closeBrackets: boolean;
  /** Nunca, al dejar de escribir o al salir de la ventana. */
  autoSave: "off" | "delay" | "blur";
  /** En ms. */
  autoSaveDelay: number;
  trimOnSave: boolean;
  finalNewline: boolean;
  /** Abrir al iniciar el proyecto de la última sesión. */
  restoreFolder: boolean;
  breadcrumbs: boolean;
  statusBar: boolean;
  /** Recargar girando la rueda sobre el buscador de la cabecera. */
  wheelReload: boolean;
  /** Imagen de fondo detrás de toda la interfaz. */
  background: boolean;
  /** Id de la imagen guardada (background.ts). */
  backgroundImage: string | null;
  /** De 0 a 1. */
  backgroundOpacity: number;
  /** Valores de CSS para background-size y background-position. */
  backgroundSize: string;
  backgroundPosition: string;
  /** Atajos cambiados: id del comando -> teclas, o null si se le quitan. */
  keys: Record<string, string | null>;
}

export const FONT_SIZE = { min: 10, max: 24 };
export const LINE_HEIGHT = { min: 1, max: 2.5 };
export const TAB_SIZES = [2, 4, 8];

export const defaultSettings: ISettings = {
  theme: "nico",
  fontSize: 13,
  lineNumbers: true,
  wordWrap: false,
  animations: true,
  fontFamily: "",
  fontLigatures: false,
  lineHeight: 1.6,
  tabSize: 2,
  insertSpaces: true,
  foldGutter: true,
  activeLine: true,
  matchHighlight: true,
  bracketMatching: true,
  indentGuides: true,
  whitespace: false,
  trailingSpaces: false,
  scrollPastEnd: false,
  cursorBlink: true,
  suggestions: true,
  closeBrackets: true,
  autoSave: "off",
  autoSaveDelay: 1000,
  trimOnSave: false,
  finalNewline: false,
  restoreFolder: true,
  breadcrumbs: true,
  statusBar: true,
  wheelReload: true,
  background: false,
  backgroundImage: null,
  backgroundOpacity: 0.5,
  backgroundSize: "cover",
  backgroundPosition: "center",
  keys: {},
};

export const SETTINGS_KEY = "dotcode.settings";

/** Lee los ajustes guardados; lo que falte o no valga queda por defecto. */
export function loadSettings(): ISettings {
  let saved: Partial<ISettings> | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
  } catch {
    /* guardado ilegible: se usan los de por defecto */
  }
  const settings = { ...defaultSettings, ...saved };
  const available = [...themes, ...loadCustomThemes()];
  if (!available.some((theme) => theme.id === settings.theme)) {
    settings.theme = defaultSettings.theme;
  }
  settings.fontSize = clampFontSize(settings.fontSize);
  return settings;
}

export function clampFontSize(size: number): number {
  const value = Number(size) || defaultSettings.fontSize;
  return Math.min(FONT_SIZE.max, Math.max(FONT_SIZE.min, value));
}

let current: ISettings | undefined;

/** Ajustes actuales, para el código que no es de React. */
export const getSettings = () => (current ??= loadSettings());

/** Aplica los ajustes a la página; el CSS lee estos atributos. */
export function applySettings(settings: ISettings) {
  current = settings;
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.animations = settings.animations ? "on" : "off";
  root.style.setProperty("--editor-fontSize", `${settings.fontSize}px`);
  root.style.setProperty("--editor-lineHeight", String(settings.lineHeight));
  root.style.setProperty("--editor-fontLigatures", settings.fontLigatures ? "normal" : "none");
  if (settings.fontFamily) root.style.setProperty("--editor-fontFamily", settings.fontFamily);
  else root.style.removeProperty("--editor-fontFamily");
}
