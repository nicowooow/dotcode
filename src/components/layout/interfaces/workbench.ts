/** Lado de la ventana en el que se ancla una ventana de herramientas. */
export type ToolWindowSide = "left" | "right" | "bottom";

/** Identificador de cada ventana de herramientas del IDE. */
export type ToolWindowId =
  | "explorer"
  | "search"
  | "git"
  | "outline"
  | "database"
  | "docs"
  | "terminal"
  | "problems"
  | "settings"
  | "snippets";

/** Ventana de herramientas (concepto de JetBrains) anclada a un lado. */
export interface IToolWindow {
  id: ToolWindowId;
  title: string;
  side: ToolWindowSide;
  /** Nombre del símbolo en public/svg/icons.svg, sin el prefijo "icon-". */
  icon: string;
  /** Atajo que la muestra u oculta, p. ej. "Alt+1". */
  keys?: string;
  otherKeys?: string[];
}

/**
 * Comando del IDE. Los menús, la paleta, los atajos y el panel de
 * documentación salen de la misma lista (feature/workbench/commands.ts).
 */
export interface ICommand {
  id: string;
  category: string;
  title: string;
  /** Qué hace, en una frase; se muestra en el panel Documentación. */
  description: string;
  keys?: string;
  /** Atajos que también valen (los de otros editores); no salen en los menús. */
  otherKeys?: string[];
  /** Sin `run`, el comando sale desactivado: su parte aún no existe. */
  run?: () => void;
}

/** Archivo del espacio de trabajo; su texto está en workspace-store.ts. */
export interface IWorkspaceFile {
  path: string;
  /** Estado en git: modificado o sin seguimiento. */
  status?: "M" | "U";
}

/** Aviso del panel Problemas. */
export interface IProblem {
  path: string;
  line: number;
  severity: "error" | "warning";
  message: string;
}
