import type { PartId, WorkbenchAction } from "../../components/layout/interfaces/layout";
import type { ToolWindowSide } from "../../components/layout/interfaces/workbench";
import { isMainWindow, windowId } from "../window/native-window";
import { parsePart } from "./layout-reducer";

/** Margen por encima y por debajo de las pestañas en el que aún cuentan. */
const TAB_MARGIN = 24;

/** Lado que corresponde a un punto relativo (0 a 1); null en el centro. */
function sideAt(fx: number, fy: number): ToolWindowSide | null {
  if (fy > 0.7) return "bottom";
  if (fx < 0.3) return "left";
  if (fx > 0.7) return "right";
  return null;
}

/**
 * Parte delante de la que caería el cursor en una lista; null es el final.
 * Mide con offset* porque no nota las animaciones: si no, la vista previa
 * movería las pestañas, eso cambiaría el destino y todo parpadearía.
 */
function partAfterCursor(list: HTMLElement, x: number, y: number, dragged: PartId) {
  const box = list.getBoundingClientRect();
  const next = [...list.querySelectorAll<HTMLElement>("[data-part]")]
    .filter((element) => element.dataset.part !== dragged)
    .find((element) => {
      const left = box.left - list.scrollLeft + element.offsetLeft - list.offsetLeft;
      const top = box.top + element.offsetTop - list.offsetTop;
      return list.dataset.drop === "tabs"
        ? x < left + element.offsetWidth / 2
        : y < top + element.offsetHeight / 2;
    });
  return (next?.dataset.part as PartId | undefined) ?? null;
}

/** Lista de pestañas de esta ventana, si el punto está a su altura. */
function tabsAt(x: number, y: number) {
  const list = document.querySelector<HTMLElement>("[data-drop=tabs]");
  const area = list?.closest("[data-drop-area]")?.getBoundingClientRect();
  if (!area) return null;
  const isOver =
    x >= area.left &&
    x <= area.right &&
    y >= area.top - TAB_MARGIN &&
    y <= area.bottom + TAB_MARGIN;
  return isOver ? list : null;
}

/** Qué pasaría al soltar una parte en un punto de esta ventana; null es nada. */
export function dropActionAt(part: PartId, x: number, y: number): WorkbenchAction | null {
  const parsed = parsePart(part);

  if (parsed.kind === "file" || !isMainWindow) {
    const list = tabsAt(x, y);
    if (!list) return null;
    const before = partAfterCursor(list, x, y, part);
    return parsed.kind === "file" && isMainWindow
      ? { type: "moveFile", path: parsed.path, before }
      : { type: "moveToWindow", part, window: windowId, before };
  }

  const stripe = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-drop]:not([data-drop=tabs])");
  if (stripe) {
    return {
      type: "moveTool",
      id: parsed.id,
      side: stripe.dataset.drop as ToolWindowSide,
      before: partAfterCursor(stripe, x, y, part),
    };
  }
  const side = sideAt(x / window.innerWidth, y / window.innerHeight);
  return side && { type: "moveTool", id: parsed.id, side };
}
