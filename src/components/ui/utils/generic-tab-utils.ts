import { Window } from "@tauri-apps/api/window";
import { Webview } from "@tauri-apps/api/webview";
import { LogicalPosition, LogicalSize } from "@tauri-apps/api/dpi";
import type { WebviewRect } from "../interfaces/generic-tab";

// Alto reservado arriba de las webviews, en px lógicos de ventana:
// borde de #root (1) + nav (32) + gap de #root (3.2) + tira de pestañas (36)
// + gap (3.2) ≈ 75. Si cambias alturas o el gap en CSS, ajusta este número.
export const TOP_OFFSET = 75;

/** Alto de la cabecera del marco flotante (la webview empieza debajo). */
export const FLOAT_HEADER_HEIGHT = 32;
/** Franja inferior reservada para redimensionar (la webview no la cubre). */
export const FLOAT_GRIP_HEIGHT = 14;

/** Tamaño de la ventana principal en píxeles lógicos (CSS px). */
export async function getLogicalWindowSize(): Promise<{ width: number; height: number }> {
  const win = Window.getCurrent();
  const scale = await win.scaleFactor();
  const size = await win.innerSize();
  return { width: size.width / scale, height: size.height / scale };
}

/**
 * Primitiva: crea una webview hija "suelta" dentro de la ventana principal
 * y la devuelve ya lista para usar.
 *
 * @param label id único de la webview en esta ventana (no repetir uno abierto)
 * @param url ruta local de la app ("/editor-1") o URL completa ("https://…")
 * @param topOffset alto reservado arriba (nav + tira de pestañas); la
 *        webview empieza en esa Y y ocupa el resto de la ventana
 * @param rect rectángulo lógico explícito; si se pasa, manda sobre topOffset
 */
export async function createTabWebview(
  label: string,
  url: string,
  topOffset = 32,
  rect?: WebviewRect,
) {
  const appWindow = Window.getCurrent();
  const size = await getLogicalWindowSize();

  const webview = new Webview(appWindow, label, {
    url,
    x: rect?.x ?? 0,
    y: rect?.y ?? topOffset,
    width: rect?.w ?? size.width,
    height: rect?.h ?? Math.max(0, size.height - topOffset),
  });

  // Esperar a que la webview exista de verdad antes de devolverla,
  // para que setSize/setPosition/show no lleguen antes de tiempo.
  await new Promise<void>((resolve, reject) => {
    void webview.once("tauri://created", () => resolve());
    void webview.once("tauri://error", (event) => reject(event));
  });

  return webview;
}

/** Normaliza una URL pegada por el usuario (local o sin esquema). */
export function normalizeUrl(raw: string): string {
  const url = raw.trim();
  if (!url) return "https://example.com";
  if (url.startsWith("/")) return url;
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(url)) return url;
  return `https://${url}`;
}

/** Título visible para una pestaña a partir de su URL. */
export function titleForUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname || url;
  } catch {
    const last = url.split("/").filter(Boolean).pop();
    return last ?? "Pestaña";
  }
}

/** Limita un rect flotante a la ventana (margen para poder agarrarlo). */
export function clampRect(
  rect: WebviewRect,
  size: { width: number; height: number },
  topOffset: number,
): WebviewRect {
  const x = Math.min(Math.max(0, rect.x), Math.max(0, size.width - 80));
  const y = Math.min(
    Math.max(topOffset, rect.y),
    Math.max(topOffset, size.height - 120),
  );
  const w = Math.min(Math.max(280, rect.w), Math.max(280, size.width - x));
  const h = Math.min(
    Math.max(200, rect.h),
    Math.max(200, size.height - y),
  );
  return { x, y, w, h };
}

/** Coloca una webview flotante bajo su cabecera, dentro de su rect. */
export function applyFloatBounds(webview: Webview, rect: WebviewRect) {
  void webview
    .setPosition(new LogicalPosition(rect.x, rect.y + FLOAT_HEADER_HEIGHT))
    .catch(() => {});
  void webview
    .setSize(
      new LogicalSize(
        rect.w,
        Math.max(0, rect.h - FLOAT_HEADER_HEIGHT - FLOAT_GRIP_HEIGHT),
      ),
    )
    .catch(() => {});
}

/** Coloca una webview agrupada a ancho completo bajo nav + tira. */
export function applyGroupedBounds(
  webview: Webview,
  size: { width: number; height: number },
  topOffset: number,
) {
  void webview.setPosition(new LogicalPosition(0, topOffset)).catch(() => {});
  void webview
    .setSize(new LogicalSize(size.width, Math.max(0, size.height - topOffset)))
    .catch(() => {});
}
