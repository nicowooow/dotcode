import type {
  ICommand,
  ToolWindowId,
  ToolWindowSide,
} from "../../components/layout/interfaces/workbench";
import { editorCommands } from "./editor-commands";
import { toolWindows } from "./tool-windows";

/** Acciones del IDE que necesitan los comandos. */
export interface CommandActions {
  newWindow: () => void;
  closeWindow: () => void;
  /** Estas cuatro faltan en las ventanas separadas. */
  newProject?: () => void;
  closeProject?: () => void;
  editTechnologies?: () => void;
  manageProfiles?: () => void;
  openFolder: () => void;
  save: () => void;
  saveAll: () => void;
  newFile: () => void;
  /** Letra del código: 1 la agranda, -1 la reduce y 0 la deja como venía. */
  zoom: (step: 1 | -1 | 0) => void;
  openAdvancedSettings: () => void;
  toggleTool: (id: ToolWindowId) => void;
  toggleSide: (side: ToolWindowSide) => void;
  /** Oculta todos los paneles o los restaura. */
  toggleFocus: () => void;
  resetLayout: () => void;
  /** Falta en las ventanas separadas: al recargarse vuelven a la principal. */
  reload?: () => void;
  closeActiveTab: () => void;
  closeAllTabs: () => void;
  /** Falta si no se ha cerrado ninguna. */
  reopenTab?: () => void;
  /** Falta si no hay pestaña que sacar. */
  detachTab?: () => void;
  /** Falta si no hay ventanas separadas. */
  dockAll?: () => void;
  /** Falta si no hay ninguna base de datos conectada. */
  runInDatabase?: () => void;
  createSnippet: () => void;
  newSnippet: () => void;
  importSnippets: () => void;
  editSnippetCode: () => void;
  cycleTab: (step: 1 | -1) => void;
  openPalette: (query: string) => void;
}

/** Con qué empieza la paleta para crear un archivo y para las acciones. */
export const NEW_FILE_PREFIX = "nuevo: ";
export const ACTIONS_PREFIX = "acciones: ";

/** Id del comando que muestra u oculta un panel. */
export const toolCommandId = (id: ToolWindowId) =>
  id === "settings" ? "file.settings" : `view.${id}`;

/** Lista única de comandos; ver ICommand. */
export function buildCommands(actions: CommandActions): ICommand[] {
  return [
    {
      id: "project.new",
      category: "Archivo",
      title: "Nuevo proyecto…",
      description: "Crea una carpeta con los archivos de las tecnologías que elijas.",
      run: actions.newProject,
    },
    {
      id: "project.technologies",
      category: "Archivo",
      title: "Tecnologías del proyecto…",
      description: "Elige qué usa el proyecto: de eso dependen sus snippets y paneles.",
      run: actions.editTechnologies,
    },
    {
      id: "project.close",
      category: "Archivo",
      title: "Cerrar proyecto",
      description: "Vuelve a la pantalla de inicio, con los proyectos recientes.",
      run: actions.closeProject,
    },
    {
      id: "file.new",
      category: "Archivo",
      title: "Nuevo archivo…",
      description: "Crea un archivo escribiendo su ruta dentro del proyecto.",
      keys: "Ctrl+N",
      run: actions.newFile,
    },
    {
      id: "file.openFolder",
      category: "Archivo",
      title: "Abrir carpeta…",
      description: "Abre una carpeta del disco como proyecto.",
      keys: "Ctrl+O",
      otherKeys: ["Ctrl+K Ctrl+O"],
      run: actions.openFolder,
    },
    {
      id: "file.save",
      category: "Archivo",
      title: "Guardar",
      description: "Guarda el archivo activo en el disco.",
      keys: "Ctrl+S",
      run: actions.save,
    },
    {
      id: "file.saveAll",
      category: "Archivo",
      title: "Guardar todo",
      description: "Guarda todos los archivos con cambios.",
      keys: "Ctrl+Shift+S",
      otherKeys: ["Ctrl+K S"],
      run: actions.saveAll,
    },
    {
      id: "file.closeTab",
      category: "Archivo",
      title: "Cerrar pestaña",
      description: "Cierra la pestaña activa del editor.",
      keys: "Ctrl+W",
      otherKeys: ["Ctrl+F4"],
      run: actions.closeActiveTab,
    },
    {
      id: "file.closeAll",
      category: "Archivo",
      title: "Cerrar todas las pestañas",
      description: "Deja el editor vacío, con la pantalla de bienvenida.",
      keys: "Ctrl+K Ctrl+W",
      run: actions.closeAllTabs,
    },
    {
      id: "file.reopenTab",
      category: "Archivo",
      title: "Reabrir la pestaña cerrada",
      description: "Vuelve a abrir la última pestaña cerrada; repetido, las anteriores.",
      keys: "Ctrl+Shift+T",
      run: actions.reopenTab,
    },
    {
      id: "file.settings",
      category: "Archivo",
      title: "Ajustes",
      description: "Elige el tema y las opciones básicas del editor.",
      keys: "Ctrl+,",
      run: () => actions.toggleTool("settings"),
    },
    {
      id: "file.advancedSettings",
      category: "Archivo",
      title: "Ajustes avanzados…",
      description: "Abre en su ventana todos los ajustes y atajos, con buscador.",
      keys: "Ctrl+Alt+S",
      run: actions.openAdvancedSettings,
    },
    ...editorCommands,
    {
      id: "edit.actions",
      category: "Editar",
      title: "Acciones rápidas…",
      description: "Todo lo que se puede hacer con el código del cursor.",
      keys: "Ctrl+.",
      otherKeys: ["Alt+Enter"],
      run: () => actions.openPalette(ACTIONS_PREFIX),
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
      otherKeys: ["Ctrl+E"],
      run: () => actions.openPalette(""),
    },
    {
      id: "nav.commands",
      category: "Navegar",
      title: "Paleta de comandos",
      description: "Ejecuta comandos y cambia ajustes; también con F1.",
      keys: "Ctrl+Shift+P",
      otherKeys: ["F1"],
      run: () => actions.openPalette(">"),
    },
    {
      id: "nav.nextTab",
      category: "Navegar",
      title: "Pestaña siguiente",
      description: "Pasa a la pestaña de la derecha.",
      keys: "Ctrl+PageDown",
      otherKeys: ["Ctrl+Tab"],
      run: () => actions.cycleTab(1),
    },
    {
      id: "nav.previousTab",
      category: "Navegar",
      title: "Pestaña anterior",
      description: "Pasa a la pestaña de la izquierda.",
      keys: "Ctrl+PageUp",
      otherKeys: ["Ctrl+Shift+Tab"],
      run: () => actions.cycleTab(-1),
    },
    // Los ajustes ya tienen su comando en Archivo.
    ...toolWindows.filter((tool) => tool.id !== "settings").map((tool) => ({
      id: toolCommandId(tool.id),
      category: "Ver",
      title: tool.title,
      description: `Muestra u oculta el panel ${tool.title}.`,
      keys: tool.keys,
      otherKeys: tool.otherKeys,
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
      otherKeys: ["Ctrl+K Z"],
      run: actions.toggleFocus,
    },
    {
      id: "view.zoomIn",
      category: "Ver",
      title: "Agrandar la letra",
      description: "Sube un punto la letra del código.",
      keys: "Ctrl++",
      // En el teclado inglés, el + es Shift y =.
      otherKeys: ["Ctrl+="],
      run: () => actions.zoom(1),
    },
    {
      id: "view.zoomOut",
      category: "Ver",
      title: "Reducir la letra",
      description: "Baja un punto la letra del código.",
      keys: "Ctrl+-",
      otherKeys: ["Ctrl+_"],
      run: () => actions.zoom(-1),
    },
    {
      id: "view.zoomReset",
      category: "Ver",
      title: "Tamaño de letra normal",
      description: "Deja la letra del código como venía.",
      keys: "Ctrl+0",
      run: () => actions.zoom(0),
    },
    {
      id: "view.theme",
      category: "Ver",
      title: "Cambiar de tema…",
      description: "Elige un tema de la lista.",
      keys: "Ctrl+K Ctrl+T",
      run: () => actions.openPalette(">Tema: "),
    },
    {
      id: "view.resetLayout",
      category: "Ver",
      title: "Restablecer disposición",
      description: "Devuelve cada panel a su sitio y recoge las ventanas separadas.",
      run: actions.resetLayout,
    },
    {
      id: "view.reload",
      category: "Ver",
      title: "Recargar ventana",
      description:
        "Vuelve a cargar la interfaz. También girando la rueda hacia arriba sobre el buscador de la cabecera.",
      keys: "Ctrl+R",
      run: actions.reload,
    },
    {
      id: "database.run",
      category: "Ejecutar",
      title: "Consultar la selección en la base de datos",
      description: "Ejecuta el código seleccionado en la conexión abierta.",
      keys: "Ctrl+Alt+Enter",
      run: actions.runInDatabase,
    },
    {
      id: "snippets.create",
      category: "Snippets",
      title: "Crear de la selección",
      description: "Convierte en snippet el código seleccionado; solo falta ponerle nombre.",
      keys: "Ctrl+Alt+J",
      run: actions.createSnippet,
    },
    {
      id: "snippets.insert",
      category: "Snippets",
      title: "Insertar snippet…",
      description: "Busca un snippet del lenguaje actual y lo pone en el cursor.",
      keys: "Ctrl+Alt+I",
      run: () => actions.openPalette("$"),
    },
    {
      id: "snippets.new",
      category: "Snippets",
      title: "Nuevo snippet",
      description: "Empieza un snippet vacío.",
      run: actions.newSnippet,
    },
    {
      id: "snippets.code",
      category: "Snippets",
      title: "Editar snippets como código",
      description: "Abre todos en un JSON como el de VSCode, para escribir o pegar.",
      run: actions.editSnippetCode,
    },
    {
      id: "snippets.import",
      category: "Snippets",
      title: "Importar snippets…",
      description: "Trae los de VSCode (.json, .code-snippets, .vsix) o JetBrains (.xml, .zip).",
      run: actions.importSnippets,
    },
    {
      id: "window.new",
      category: "Ventana",
      title: "Nueva ventana",
      description: "Abre otra ventana de DotCode, para otro proyecto.",
      keys: "Ctrl+Shift+N",
      run: actions.newWindow,
    },
    {
      id: "window.close",
      category: "Ventana",
      title: "Cerrar ventana",
      description: "Cierra esta ventana. Lo que no esté guardado se recupera al volver.",
      keys: "Ctrl+Shift+W",
      run: actions.closeWindow,
    },
    {
      id: "window.profiles",
      category: "Ventana",
      title: "Perfiles…",
      description: "Crea y cambia perfiles, cada uno con sus ajustes, atajos y paneles.",
      run: actions.manageProfiles,
    },
    {
      id: "window.detachTab",
      category: "Ventana",
      title: "Sacar la pestaña a otra ventana",
      description: "Abre la pestaña activa en su propia ventana.",
      run: actions.detachTab,
    },
    {
      id: "window.dockAll",
      category: "Ventana",
      title: "Recoger las ventanas separadas",
      description: "Devuelve a la ventana principal todo lo que se ha sacado.",
      run: actions.dockAll,
    },
    {
      id: "run.start",
      category: "Ejecutar",
      title: "Ejecutar",
      description: "Lanza la configuración de ejecución activa.",
      keys: "Shift+F10",
      otherKeys: ["Ctrl+F5"],
    },
    {
      id: "run.debug",
      category: "Ejecutar",
      title: "Depurar",
      description: "Lanza la configuración activa con el depurador.",
      keys: "Shift+F9",
      otherKeys: ["F5"],
    },
  ];
}

/**
 * Aplica los atajos cambiados por el usuario (ISettings.keys). Si uno ya lo
 * usaba otro comando de serie, ese otro se queda sin él.
 */
export function applyKeys(
  commands: ICommand[],
  keys: Record<string, string | null>,
): ICommand[] {
  const taken = new Set(Object.values(keys));
  return commands.map((command) => {
    const isTaken = (key: string | undefined) => key !== undefined && taken.has(key);
    return {
      ...command,
      keys:
        command.id in keys
          ? (keys[command.id] ?? undefined)
          : isTaken(command.keys)
            ? undefined
            : command.keys,
      // Si el usuario le quita el atajo, se le quitan todos.
      otherKeys:
        keys[command.id] === null
          ? undefined
          : command.otherKeys?.filter((key) => !isTaken(key)),
    };
  });
}

/**
 * Formas en las que un comando puede haber escrito unas teclas. Un símbolo que
 * lleva Shift vale también sin él: en el teclado español, Ctrl+/ se pulsa
 * Ctrl+Shift+7.
 */
export function keysOfEvent(event: KeyboardEvent): string[] {
  const keys = keysFromEvent(event);
  if (!event.shiftKey || !/^[^\p{L}\p{N}\s]$/u.test(event.key)) return [keys];
  const modifiers = [(event.ctrlKey || event.metaKey) && "Ctrl", event.altKey && "Alt"];
  return [keys, [...modifiers, event.key].filter(Boolean).join("+")];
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
