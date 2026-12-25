import type { IToolWindow } from "../../components/layout/interfaces/workbench";

/**
 * Registro de ventanas de herramientas. `side` es solo el lado inicial:
 * cada una se mueve después por separado. Para añadir una: su id en
 * ToolWindowId, una entrada aquí y su contenido en TOOL_VIEWS
 * (components/layout/tool-window.tsx).
 */
export const toolWindows: IToolWindow[] = [
  { id: "explorer", title: "Proyecto", side: "right", icon: "folder", keys: "Alt+1" },
  { id: "search", title: "Buscar", side: "right", icon: "search", keys: "Ctrl+Shift+F" },
  { id: "git", title: "Control de código", side: "right", icon: "branch", keys: "Alt+9" },
  { id: "outline", title: "Estructura", side: "right", icon: "structure", keys: "Alt+7" },
  { id: "docs", title: "Documentación", side: "left", icon: "book", keys: "F1" },
  { id: "terminal", title: "Terminal", side: "bottom", icon: "terminal", keys: "Alt+F12" },
  { id: "problems", title: "Problemas", side: "bottom", icon: "warning", keys: "Alt+6" },
];
