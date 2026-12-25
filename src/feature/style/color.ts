/** Pasa un color hexadecimal a #rrggbb o #rrggbbaa; undefined si no lo es. */
export function normalizeColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value.trim())?.[1];
  if (!hex) return undefined;
  const long = hex.length < 6 ? [...hex].map((digit) => digit + digit).join("") : hex;
  return `#${long.toLowerCase()}`;
}

/** Rojo, verde, azul (0 a 255) y opacidad (0 a 1). */
function channels(color: string) {
  const [r, g, b, a = 255] = color
    .slice(1)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16));
  return { rgb: [r, g, b], alpha: a / 255 };
}

/** Color que se ve al poner uno translúcido sobre un fondo opaco. */
export function opaque(color: string, background: string): string {
  const { rgb, alpha } = channels(color);
  const under = channels(background).rgb;
  const mixed = rgb.map((value, i) => Math.round(value * alpha + under[i] * (1 - alpha)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** Luminancia relativa (WCAG), de 0 a 1; no mira la opacidad. */
export function luminance(color: string): number {
  const [r, g, b] = channels(color).rgb.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(one: string, other: string): number {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** El texto dado si se lee sobre ese fondo opaco; si no, blanco o negro. */
export function readable(text: string | undefined, background: string): string {
  if (text && contrast(opaque(text, background), background) >= 3) return text;
  return contrast("#ffffff", background) >= contrast("#000000", background)
    ? "#ffffff"
    : "#000000";
}
