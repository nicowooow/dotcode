import type { ToolWindowId, ToolWindowSide } from "./workbench";

/** Cualquier parte movible del IDE: un panel o la pestaña de un archivo. */
export type PartId = `tool:${ToolWindowId}` | `file:${string}`;

/** Ventana del sistema sacada de la principal, con una o varias partes. */
export interface IDetachedWindow {
  id: string;
  parts: PartId[];
  active: PartId;
  /** Posición inicial en pantalla; sin ella decide el sistema. */
  x?: number;
  y?: number;
  /** Se crea en pleno arrastre: sin robar el foco y por encima de todo. */
  dragging?: boolean;
}

export type OpenTools = Record<ToolWindowSide, ToolWindowId | null>;

/**
 * Estado completo del IDE. Es serializable porque la ventana principal
 * lo guarda y lo envía tal cual a las ventanas separadas.
 */
export interface IWorkbenchState {
  /** Pestañas de la ventana principal, en orden. */
  openPaths: string[];
  activePath: string | null;
  /** Línea marcada en cada archivo (empieza en 1). */
  cursorLines: Record<string, number>;
  /** Paneles de cada lado, en el orden de sus iconos. */
  toolSides: Record<ToolWindowSide, ToolWindowId[]>;
  /** Panel visible en cada lado. */
  openTools: OpenTools;
  /** Último panel visible de cada lado, para reabrir el mismo. */
  lastTools: OpenTools;
  /** Paneles que había antes de «Solo el editor». */
  toolsBeforeFocus: OpenTools;
  sizes: Record<ToolWindowSide, number>;
  detached: IDetachedWindow[];
}

export type WorkbenchAction =
  | { type: "openFile"; path: string; line?: number }
  | { type: "activatePart"; part: PartId }
  | { type: "closePart"; part: PartId }
  | { type: "closeAllFiles" }
  | { type: "toggleTool"; id: ToolWindowId }
  | { type: "toggleSide"; side: ToolWindowSide }
  | { type: "toggleFocus" }
  | { type: "resize"; side: ToolWindowSide; size: number }
  | { type: "resetLayout" }
  /** Coloca un panel en un lado, delante de `before` o al final. */
  | {
      type: "moveTool";
      id: ToolWindowId;
      side: ToolWindowSide;
      before?: PartId | null;
    }
  /** Coloca un archivo en las pestañas de la ventana principal. */
  | { type: "moveFile"; path: string; before?: PartId | null }
  /** Lleva una parte a las pestañas de una ventana separada. */
  | { type: "moveToWindow"; part: PartId; window: string; before?: PartId | null }
  /** Saca una parte a una ventana nueva. */
  | {
      type: "detach";
      part: PartId;
      window: string;
      x?: number;
      y?: number;
      dragging?: boolean;
    }
  /** Vuelve a un estado anterior (arrastre cancelado). */
  | { type: "restore"; state: IWorkbenchState }
  /** Devuelve a la principal todo lo que hay en una ventana separada. */
  | { type: "dockWindow"; window: string }
  | { type: "closeWindow"; window: string };
