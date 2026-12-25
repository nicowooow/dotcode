import type { ICustomTheme } from "./theme-import";

export const CUSTOM_THEMES_KEY = "dotcode.customThemes";

/** Lee los temas importados que hay guardados. */
export function loadCustomThemes(): ICustomTheme[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_THEMES_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveCustomThemes(themes: ICustomTheme[]) {
  try {
    localStorage.setItem(CUSTOM_THEMES_KEY, JSON.stringify(themes));
  } catch {
    throw new Error("No queda espacio para guardar más temas: borra alguno.");
  }
}

/** Escribe un bloque [data-theme] por tema, como los de App.css. */
export function applyCustomThemes(themes: ICustomTheme[]) {
  const id = "custom-themes";
  let style = document.getElementById(id);
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    document.head.append(style);
  }
  style.textContent = themes
    .map(({ id, isLight, vars }) => {
      const lines = Object.entries(vars).map(([name, color]) => `--${name}:${color};`);
      // Repetido, el selector gana a App.css sin depender del orden.
      return `[data-theme="${id}"][data-theme="${id}"]{color-scheme:${isLight ? "light" : "dark"};${lines.join("")}}`;
    })
    .join("\n");
}

/** Lector de variables de los temas propios, para completar los importados. */
export function createBaseReader() {
  const cache = new Map<string, CSSStyleDeclaration>();
  const probes: HTMLElement[] = [];
  return {
    read(theme: string, name: string) {
      let computed = cache.get(theme);
      if (!computed) {
        const probe = document.createElement("div");
        probe.dataset.theme = theme;
        probe.hidden = true;
        document.body.append(probe);
        probes.push(probe);
        computed = getComputedStyle(probe);
        cache.set(theme, computed);
      }
      return computed.getPropertyValue(name).trim();
    },
    dispose: () => probes.forEach((probe) => probe.remove()),
  };
}
