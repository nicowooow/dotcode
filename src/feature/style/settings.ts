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
}

export const FONT_SIZE = { min: 10, max: 24 };

export const defaultSettings: ISettings = {
  theme: "nico",
  fontSize: 13,
  lineNumbers: true,
  wordWrap: false,
  animations: true,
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

/** Aplica los ajustes a la página; el CSS lee estos atributos. */
export function applySettings(settings: ISettings) {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.lineNumbers = settings.lineNumbers ? "on" : "off";
  root.dataset.wordWrap = settings.wordWrap ? "on" : "off";
  root.dataset.animations = settings.animations ? "on" : "off";
  root.style.setProperty("--editor-fontSize", `${settings.fontSize}px`);
}
