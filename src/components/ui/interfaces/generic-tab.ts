/** Rectángulo lógico (px de ventana) de una webview/pestaña. */
export interface WebviewRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Una pestaña del sistema GenericTab. */
export interface GenericTabItem {
  /** Label de la Webview en la ventana principal (id único). */
  id: string;
  title: string;
  url: string;
  mode: "grouped" | "floating";
  /** Rectángulo lógico en la ventana; solo en modo floating. */
  rect?: WebviewRect;
}

/** Pestaña inicial que se pasa a GenericTab como contenido. */
export interface GenericTabInitialTab {
  url: string;
  title?: string;
}
