import { isTauri } from "@tauri-apps/api/core";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition, getCurrentWindow } from "@tauri-apps/api/window";
import type { IDetachedWindow } from "../../components/layout/interfaces/layout";

const params = new URLSearchParams(window.location.search);

/** Id de esta ventana; "main" es la principal. */
export const windowId = params.get("window") ?? "main";
export const isMainWindow = windowId === "main";

/**
 * Identifica esta instancia de DotCode, para que dos abiertas a la vez no
 * se mezclen. Está en sessionStorage para sobrevivir a una recarga.
 */
export const sessionId = (() => {
  const inherited = params.get("session");
  if (inherited) return inherited;
  const id = sessionStorage.getItem("dotcode.session") ?? crypto.randomUUID();
  sessionStorage.setItem("dotcode.session", id);
  return id;
})();

/**
 * Abre la ventana de una o varias partes: nativa en Tauri y emergente en el
 * navegador. `onClosed` avisa si falla o si el sistema la cierra.
 */
export function openDetachedWindow(item: IDetachedWindow, onClosed: () => void) {
  const url = `/?window=${item.id}&session=${sessionId}`;
  const isTool = item.active.startsWith("tool:");
  const width = isTool ? 440 : 760;
  const height = 560;

  if (!isTauri()) {
    const features = `popup,width=${width},height=${height},left=${item.x ?? 100},top=${item.y ?? 100}`;
    if (!window.open(url, item.id, features)) onClosed();
    return;
  }

  // Las coordenadas del estado son físicas; al crearla se piden lógicas.
  const scale = window.devicePixelRatio;
  const hasPosition = item.x !== undefined && item.y !== undefined;
  const created = new WebviewWindow(item.id, {
    url,
    title: "DotCode",
    width,
    height,
    ...(hasPosition && { x: item.x! / scale, y: item.y! / scale }),
    minWidth: 260,
    minHeight: 200,
    decorations: false,
    // Si robara el foco, Windows cortaría el arrastre que la ha creado.
    focus: !item.dragging,
    alwaysOnTop: item.dragging,
    // Cubre el instante en blanco mientras carga la página.
    backgroundColor: getComputedStyle(document.documentElement)
      .getPropertyValue("--p-surface")
      .trim(),
  });
  // Con varios monitores a distinta escala, la posición lógica no es exacta.
  if (hasPosition && !item.dragging) {
    void created.once("tauri://created", () => {
      created.setPosition(new PhysicalPosition(item.x!, item.y!)).catch(console.error);
    });
  }
  void created.once("tauri://error", (event) => {
    console.error("No se pudo abrir la ventana", event.payload);
    onClosed();
  });
  void created.once("tauri://destroyed", onClosed);
}

export function closeCurrentWindow() {
  if (isTauri()) void getCurrentWindow().close();
  else window.close();
}

export function focusCurrentWindow() {
  if (isTauri()) void getCurrentWindow().setFocus();
  else window.focus();
}
