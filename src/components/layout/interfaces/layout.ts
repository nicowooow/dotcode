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
  /** Proyecto al que pertenecen las pestañas; null en el inicio. */
  project: string | null;
  /** Pestañas de la ventana principal, en orden. */
  openPaths: string[];
  activePath: string | null;
  /** Pestañas cerradas, la última al final, para poder reabrirlas. */
  closedPaths: string[];
  /** Línea marcada en cada archivo (empieza en 1). */
  cursorLines: Record<string, number>;
  /** Último salto pedido a una línea; `id` distingue dos iguales. */
  jump: { id: number; path: string; line: number } | null;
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

/** Disposición de los paneles: lo que se guarda entre sesiones. */
export type ILayout = Pick<
  IWorkbenchState,
  "toolSides" | "openTools" | "lastTools" | "toolsBeforeFocus" | "sizes"
>;

export type WorkbenchAction =
  | { type: "openFile"; path: string; line?: number }
  /** El cursor ha cambiado de línea; no mueve el editor. */
  | { type: "setCursor"; path: string; line: number }
  /** Cierra los archivos de todas las ventanas y abre los del otro proyecto. */
  | {
      type: "openProject";
      project: string | null;
      tabs: Pick<IWorkbenchState, "openPaths" | "activePath" | "closedPaths">;
    }
  | { type: "activatePart"; part: PartId }
  | { type: "closePart"; part: PartId }
  | { type: "closeAllFiles" }
  /** Vuelve a abrir la última pestaña cerrada. */
  | { type: "reopenFile" }
  | { type: "toggleTool"; id: ToolWindowId }
  /** `hidden`: paneles que el proyecto no usa. */
  | { type: "toggleSide"; side: ToolWindowSide; hidden?: ToolWindowId[] }
  | { type: "toggleFocus" }
  | { type: "resize"; side: ToolWindowSide; size: number }
  /** Coloca los paneles como en `layout` o, sin él, como venían. */
  | { type: "resetLayout"; layout?: ILayout }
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
