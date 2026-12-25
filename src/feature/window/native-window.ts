import { isTauri } from "@tauri-apps/api/core";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition, getCurrentWindow } from "@tauri-apps/api/window";
import type { IDetachedWindow } from "../../components/layout/interfaces/layout";

const params = new URLSearchParams(window.location.search);

/** Id de esta ventana; "main" es la principal. */
export const windowId = params.get("window") ?? "main";
/**
 * Prefijos de las otras ventanas principales («Nueva ventana») y de la de
 * ajustes. Empiezan por part- para tener los permisos de las separadas.
 */
const IDE_PREFIX = "part-ide-";
const SETTINGS_PREFIX = "part-settings";
/** Una con cabecera y proyecto propios: la primera o una de «Nueva ventana». */
export const isMainWindow = windowId === "main" || windowId.startsWith(IDE_PREFIX);
export const isSettingsWindow = windowId.startsWith(SETTINGS_PREFIX);

/**
 * Identifica una ventana principal y sus separadas, para que dos abiertas a la
 * vez no se mezclen. En las de «Nueva ventana» es su propio id; en la primera
 * está en sessionStorage, para sobrevivir a una recarga.
 */
export const sessionId = (() => {
  const inherited = params.get("session");
  if (inherited) return inherited;
  const id = sessionStorage.getItem("dotcode.session") ?? crypto.randomUUID();
  sessionStorage.setItem("dotcode.session", id);
  return id;
})();

/** Ventana principal a la que pertenece esta. */
export const mainWindowId = sessionId.startsWith(IDE_PREFIX) ? sessionId : "main";

/** Fondo del tema: cubre el instante en blanco mientras carga la página. */
const surfaceColor = () =>
  getComputedStyle(document.documentElement).getPropertyValue("--p-surface").trim();

/**
 * Abre la ventana de una o varias partes: nativa en Tauri y emergente en el
 * navegador. `onClosed` avisa si falla o si el sistema la cierra.
 */
export function openDetachedWindow(item: IDetachedWindow, onClosed: () => void) {
  const url = `/?window=${item.id}&session=${sessionId}`;
  const isTool = item.active.startsWith("tool:");
  // La base de datos se abre como un cliente completo: necesita sitio.
  const isDatabase = item.active === "tool:database";
  const width = isDatabase ? 1120 : isTool ? 440 : 760;
  const height = isDatabase ? 720 : 560;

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
    backgroundColor: surfaceColor(),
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

/** Abre otra ventana principal, independiente de esta. */
export function openIdeWindow() {
  const id = `${IDE_PREFIX}${crypto.randomUUID()}`;
  const url = `/?window=${id}&session=${id}`;
  const size = { width: 1100, height: 760 };
  if (!isTauri()) {
    window.open(url, id, `popup,width=${size.width},height=${size.height}`);
    return;
  }
  const created = new WebviewWindow(id, {
    url,
    title: "DotCode",
    ...size,
    minWidth: 480,
    minHeight: 320,
    center: true,
    decorations: false,
    backgroundColor: surfaceColor(),
  });
  void created.once("tauri://error", (event) => {
    console.error("No se pudo abrir la ventana", event.payload);
  });
}

/** Abre los ajustes avanzados o, si ya lo están, los trae delante. */
export async function openSettingsWindow() {
  // Cada ventana principal tiene la suya.
  const id = mainWindowId === "main" ? SETTINGS_PREFIX : `${SETTINGS_PREFIX}-${mainWindowId}`;
  const url = `/?window=${id}&session=${sessionId}`;
  const size = { width: 860, height: 620 };
  if (!isTauri()) {
    window.open(url, id, `popup,width=${size.width},height=${size.height}`);
    return;
  }
  const opened = await WebviewWindow.getByLabel(id);
  if (opened) {
    if (!(await opened.isMinimized())) {
      await opened.setFocus();
      return;
    }
    // Minimizada no admite el foco: se abre de nuevo. Los ajustes ya están guardados.
    await new Promise<void>((resolve, reject) => {
      opened
        .once("tauri://destroyed", () => resolve())
        .then(() => opened.close())
        .catch(reject);
    });
  }
  const created = new WebviewWindow(id, {
    url,
    title: "Ajustes avanzados - DotCode",
    ...size,
    minWidth: 480,
    minHeight: 320,
    center: true,
    decorations: false,
    // Como un diálogo: siempre sobre la principal, y se cierra con ella.
    parent: mainWindowId,
    // No sale en la barra de tareas: minimizada, quedaría como un trozo suelto.
    minimizable: false,
    backgroundColor: surfaceColor(),
  });
  void created.once("tauri://error", (event) => {
    console.error("No se pudieron abrir los ajustes", event.payload);
  });
}

export function closeCurrentWindow() {
  if (isTauri()) void getCurrentWindow().close();
  else window.close();
}

export function focusCurrentWindow() {
  if (isTauri()) void getCurrentWindow().setFocus();
  else window.focus();
}
