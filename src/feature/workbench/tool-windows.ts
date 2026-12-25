import type { IToolWindow } from "../../components/layout/interfaces/workbench";

/**
 * Registro de ventanas de herramientas. `side` es solo el lado inicial:
 * cada una se mueve después por separado. Para añadir una: su id en
 * ToolWindowId, una entrada aquí y su contenido en TOOL_VIEWS
 * (components/layout/tool-window.tsx).
 */
export const toolWindows: IToolWindow[] = [
  { id: "explorer", title: "Proyecto", side: "right", icon: "folder", keys: "Alt+1", otherKeys: ["Ctrl+Shift+E"] },
  { id: "search", title: "Buscar", side: "right", icon: "search", keys: "Ctrl+Shift+F" },
  { id: "git", title: "Control de código", side: "right", icon: "branch", keys: "Alt+9", otherKeys: ["Ctrl+Shift+G"] },
  { id: "outline", title: "Estructura", side: "right", icon: "structure", keys: "Alt+7", otherKeys: ["Ctrl+Shift+O", "Ctrl+F12"] },
  // Solo en proyectos con SQL o NoSQL (hiddenTools).
  { id: "database", title: "Base de datos", side: "right", icon: "database", keys: "Alt+2" },
  { id: "docs", title: "Documentación", side: "left", icon: "book" },
  { id: "snippets", title: "Snippets", side: "left", icon: "snippet", keys: "Alt+8" },
  // Ctrl+Ñ es la de VSCode en el teclado español.
  { id: "terminal", title: "Terminal", side: "bottom", icon: "terminal", keys: "Alt+F12", otherKeys: ["Ctrl+`", "Ctrl+Ñ"] },
  { id: "problems", title: "Problemas", side: "bottom", icon: "warning", keys: "Alt+6", otherKeys: ["Ctrl+Shift+M"] },
  { id: "settings", title: "Ajustes", side: "left", icon: "settings", keys: "Ctrl+," },
];
