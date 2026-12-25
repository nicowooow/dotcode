import type {
  ICommand,
  ToolWindowId,
  ToolWindowSide,
} from "../../components/layout/interfaces/workbench";
import { toolWindows } from "./tool-windows";

/** Acciones del IDE que necesitan los comandos. */
export interface CommandActions {
  toggleTool: (id: ToolWindowId) => void;
  toggleSide: (side: ToolWindowSide) => void;
  /** Oculta todos los paneles o los restaura. */
  toggleFocus: () => void;
  resetLayout: () => void;
  closeActiveTab: () => void;
  closeAllTabs: () => void;
  cycleTab: (step: 1 | -1) => void;
  openPalette: (query: string) => void;
  openSettings: () => void;
}

/** Lista única de comandos; ver ICommand. */
export function buildCommands(actions: CommandActions): ICommand[] {
  return [
    {
      id: "file.openFolder",
      category: "Archivo",
      title: "Abrir carpeta…",
      description: "Abre una carpeta del disco como proyecto.",
      keys: "Ctrl+O",
    },
    {
      id: "file.save",
      category: "Archivo",
      title: "Guardar",
      description: "Guarda el archivo activo en el disco.",
      keys: "Ctrl+S",
    },
    {
      id: "file.closeTab",
      category: "Archivo",
      title: "Cerrar pestaña",
      description: "Cierra la pestaña activa del editor.",
      keys: "Ctrl+W",
      run: actions.closeActiveTab,
    },
    {
      id: "file.closeAll",
      category: "Archivo",
      title: "Cerrar todas las pestañas",
      description: "Deja el editor vacío, con la pantalla de bienvenida.",
      run: actions.closeAllTabs,
    },
    {
      id: "file.settings",
      category: "Archivo",
      title: "Ajustes",
      description: "Elige el tema y las opciones básicas del editor.",
      keys: "Ctrl+,",
      run: actions.openSettings,
    },
    {
      id: "edit.undo",
      category: "Editar",
      title: "Deshacer",
      description: "Deshace el último cambio del editor.",
      keys: "Ctrl+Z",
    },
    {
      id: "edit.redo",
      category: "Editar",
      title: "Rehacer",
      description: "Rehace el último cambio deshecho.",
      keys: "Ctrl+Y",
    },
    {
      id: "nav.searchEverywhere",
      category: "Navegar",
      title: "Buscar en todas partes",
      description: "Busca archivos y comandos a la vez, como en JetBrains.",
      keys: "Shift Shift",
      run: () => actions.openPalette(""),
    },
    {
      id: "nav.goToFile",
      category: "Navegar",
      title: "Ir a archivo…",
      description: "Abre un archivo escribiendo parte de su nombre.",
      keys: "Ctrl+P",
      run: () => actions.openPalette(""),
    },
    {
      id: "nav.commands",
      category: "Navegar",
      title: "Paleta de comandos",
      description: "Ejecuta cualquier comando; «>» filtra solo comandos.",
      keys: "Ctrl+Shift+P",
      run: () => actions.openPalette(">"),
    },
    {
      id: "nav.nextTab",
      category: "Navegar",
      title: "Pestaña siguiente",
      description: "Pasa a la pestaña de la derecha.",
      keys: "Ctrl+PageDown",
      run: () => actions.cycleTab(1),
    },
    {
      id: "nav.previousTab",
      category: "Navegar",
      title: "Pestaña anterior",
      description: "Pasa a la pestaña de la izquierda.",
      keys: "Ctrl+PageUp",
      run: () => actions.cycleTab(-1),
    },
    ...toolWindows.map((tool) => ({
      id: `view.${tool.id}`,
      category: "Ver",
      title: tool.title,
      description: `Muestra u oculta el panel ${tool.title}.`,
      keys: tool.keys,
      run: () => actions.toggleTool(tool.id),
    })),
    {
      id: "view.sideBar",
      category: "Ver",
      title: "Barra lateral derecha",
      description: "Muestra u oculta los paneles de la derecha.",
      keys: "Ctrl+B",
      run: () => actions.toggleSide("right"),
    },
    {
      id: "view.leftBar",
      category: "Ver",
      title: "Barra lateral izquierda",
      description: "Muestra u oculta los paneles de la izquierda.",
      keys: "Ctrl+Alt+B",
      run: () => actions.toggleSide("left"),
    },
    {
      id: "view.bottomPanel",
      category: "Ver",
      title: "Panel inferior",
      description: "Muestra u oculta el panel inferior.",
      keys: "Ctrl+J",
      run: () => actions.toggleSide("bottom"),
    },
    {
      id: "view.focusEditor",
      category: "Ver",
      title: "Solo el editor",
      description: "Oculta todos los paneles; repetido, los restaura.",
      keys: "Ctrl+Shift+F12",
      run: actions.toggleFocus,
    },
    {
      id: "view.resetLayout",
      category: "Ver",
      title: "Restablecer disposición",
      description: "Devuelve cada panel a su sitio y recoge las ventanas separadas.",
      run: actions.resetLayout,
    },
    {
      id: "run.start",
      category: "Ejecutar",
      title: "Ejecutar",
      description: "Lanza la configuración de ejecución activa.",
      keys: "Shift+F10",
    },
    {
      id: "run.debug",
      category: "Ejecutar",
      title: "Depurar",
      description: "Lanza la configuración activa con el depurador.",
      keys: "Shift+F9",
    },
  ];
}

/** Convierte un evento de teclado al formato de `keys` ("Ctrl+Shift+P"). */
export function keysFromEvent(event: KeyboardEvent): string {
  // Con Alt u otras distribuciones event.key no trae el dígito; code sí.
  const key = event.code.startsWith("Digit") ? event.code.slice(5) : event.key;
  return [
    (event.ctrlKey || event.metaKey) && "Ctrl",
    event.shiftKey && "Shift",
    event.altKey && "Alt",
    key.length === 1 ? key.toUpperCase() : key,
  ]
    .filter(Boolean)
    .join("+");
}
