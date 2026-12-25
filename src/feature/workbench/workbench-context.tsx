import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { sampleFiles } from "../../assets/data/sample-workspace";
import type {
  IDetachedWindow,
  IWorkbenchState,
  PartId,
  WorkbenchAction,
} from "../../components/layout/interfaces/layout";
import type {
  ICommand,
  IWorkspaceFile,
  ToolWindowId,
} from "../../components/layout/interfaces/workbench";
import {
  closeDatabase,
  openDatabase,
  runFromEditor,
  useHasDatabase,
} from "../database/database-store";
import { switchProfile, useProfiles } from "../profile/profiles";
import { SAMPLE_PATH, loadTabs } from "../project/projects";
import { hiddenTools } from "../project/technologies";
import {
  closeCurrentWindow,
  focusCurrentWindow,
  isMainWindow,
  isSettingsWindow,
  openDetachedWindow,
  openIdeWindow,
  openSettingsWindow,
  sessionId,
  windowId,
} from "../window/native-window";
import { clampFontSize, defaultSettings } from "../style/settings";
import { settingCommands } from "../style/setting-commands";
import { useStyle } from "../style/style-context";
import { dedent } from "../snippets/snippet-body";
import { snippetsToCode } from "../snippets/snippet-code";
import { importSnippets } from "../snippets/snippet-import";
import { getSnippets, newSnippet, setCode, setDraft } from "../snippets/snippet-store";
import { getSelectedCode, insertInEditor } from "../workspace/active-editor";
import { languageOf } from "../workspace/languages";
import {
  backUp,
  chooseFolder,
  closeProject,
  createFile,
  openProject,
  saveAll,
  saveDocument,
  getWorkspace,
  showNotice,
  useWorkspace,
} from "../workspace/workspace-store";
import {
  NEW_FILE_PREFIX,
  applyKeys,
  buildCommands,
  keysOfEvent,
  toolCommandId,
} from "./commands";
import {
  filePart,
  layoutReducer,
  loadLayout,
  loadState,
  parsePart,
  saveState,
  toolPart,
  windowOf,
} from "./layout-reducer";

/** Mensajes entre la ventana principal y las separadas. */
export type WindowMessage =
  /** Una ventana separada acaba de abrirse y pide el estado. */
  | { type: "hello" }
  | { type: "state"; state: IWorkbenchState }
  | { type: "action"; action: WorkbenchAction }
  | { type: "focus"; window: string }
  /** Un panel separado pide insertar en el editor de la principal. */
  | { type: "insertSnippet"; body: string }
  /** La principal se ha recargado: las separadas ya no valen. */
  | { type: "reset" }
  /** Arrastre sobre otra ventana, con la posición relativa en ella (0 a 1). */
  | {
      type: "dragOver";
      window: string;
      from: string;
      part: PartId;
      fx: number;
      fy: number;
    }
  /** Si la ventana `from` admite la parte en ese punto. */
  | { type: "dragAccept"; to: string; from: string; accepted: boolean }
  | { type: "dragLeave"; window: string }
  | { type: "drop"; window: string };

export type DialogId = "newProject" | "technologies" | "profiles";

type MessageListener = (message: WindowMessage) => void;

interface IWorkbenchContext {
  /** Estado que se pinta: durante un arrastre, su vista previa. */
  state: IWorkbenchState;
  /** Estado real, sin vista previa. */
  getState: () => IWorkbenchState;
  /** Pinta el resultado de una acción sin aplicarla; null la quita. */
  setPreview: (action: WorkbenchAction | null, part?: PartId) => void;
  /** Parte que se está recolocando en la vista previa. */
  previewPart: PartId | null;
  post: (message: WindowMessage) => void;
  /** Escucha los mensajes de las otras ventanas; devuelve cómo dejarlo. */
  subscribe: (listener: MessageListener) => () => void;
  dispatch: (action: WorkbenchAction) => void;
  /** Esta ventana, si es una separada. */
  detachedWindow: IDetachedWindow | undefined;
  files: IWorkspaceFile[];
  /** Ruta del archivo activo de la ventana principal. */
  activePath: string | null;
  commands: ICommand[];
  /** Texto inicial de la paleta de esta ventana; null si está cerrada. */
  paletteQuery: string | null;
  /** Diálogo abierto en esta ventana. */
  dialog: DialogId | null;
  openDialog: (dialog: DialogId | null) => void;
  openProject: (path: string) => void;
  /** Muestra un panel, esté donde esté. */
  showTool: (id: ToolWindowId) => void;
  /** Paneles que no salen porque el proyecto no usa su tecnología. */
  hidden: ToolWindowId[];
  openFile: (path: string, line?: number) => void;
  /** Muestra u oculta un panel; si está en otra ventana, la trae delante. */
  toggleTool: (id: ToolWindowId) => void;
  /** Crea un archivo vacío y lo abre. */
  newFile: (path: string) => void;
  closePalette: () => void;
  /** Inserta un snippet en el editor de esta ventana o de la principal. */
  insertSnippet: (body: string) => void;
  runCommand: (id: string) => void;
}

const WorkbenchContext = createContext<IWorkbenchContext | undefined>(undefined);

const NO_COMMANDS: ICommand[] = [];
const NO_TABS = { openPaths: [], activePath: null, closedPaths: [] };

/** Comandos que sirven también en el inicio, sin ningún proyecto abierto. */
const WITHOUT_PROJECT =
  /^(project\.new|file\.(openFolder|settings|advancedSettings)|nav\.commands|view\.(theme|zoom.*|reload)|window\.(new|close|profiles)|(profile|theme|setting)\..*)$/;

/** Tiempo máximo entre las dos pulsaciones de Shift, en ms. */
const DOUBLE_SHIFT_MS = 350;
/** Espera de la segunda pulsación en un atajo de dos pasos (Ctrl+K Ctrl+S). */
const CHORD_MS = 2500;
/** Teclas con las que la webview recarga, busca o imprime por su cuenta. */
const WEBVIEW_KEYS =
  /^(F3|F5|F7|Shift\+F3|Shift\+F5|Ctrl\+(F5|[FGHJPRU0]|[-+=]|Shift\+[GR]))$/;

/**
 * Estado compartido entre ventanas. Solo la principal ejecuta el reducer;
 * las separadas le envían sus acciones y pintan el estado que reciben.
 */
function useSharedState() {
  const [ownState, ownDispatch] = useReducer(layoutReducer, undefined, loadState);
  const [remoteState, setRemoteState] = useState<IWorkbenchState | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const stateRef = useRef(ownState);
  const listeners = useRef(new Set<MessageListener>());

  const post = useCallback((message: WindowMessage) => {
    channelRef.current?.postMessage(message);
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel(`dotcode-${sessionId}`);
    channelRef.current = channel;
    channel.onmessage = ({ data }: MessageEvent<WindowMessage>) => {
      listeners.current.forEach((listener) => listener(data));
      if (data.type === "focus") {
        if (data.window === windowId) focusCurrentWindow();
      } else if (isMainWindow) {
        if (data.type === "hello") post({ type: "state", state: stateRef.current });
        if (data.type === "action") ownDispatch(data.action);
      } else {
        if (data.type === "state") setRemoteState(data.state);
        if (data.type === "reset") closeCurrentWindow();
      }
    };
    post({ type: isMainWindow ? "reset" : "hello" });
    return () => channel.close();
  }, [post]);

  useEffect(() => {
    stateRef.current = ownState;
    if (!isMainWindow) return;
    post({ type: "state", state: ownState });
    saveState(ownState);
  }, [ownState, post]);

  const dispatch = useCallback(
    (action: WorkbenchAction) => {
      if (isMainWindow) ownDispatch(action);
      else post({ type: "action", action });
    },
    [post],
  );

  const subscribe = useCallback((listener: MessageListener) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  return { state: isMainWindow ? ownState : remoteState, dispatch, post, subscribe };
}

/** Vista previa de una acción sobre el estado, sin aplicarla. */
function usePreview(state: IWorkbenchState | null) {
  const [preview, setPreviewState] = useState<{
    action: WorkbenchAction;
    part: PartId;
  } | null>(null);
  const clearTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const setPreview = useCallback((action: WorkbenchAction | null, part?: PartId) => {
    clearTimeout(clearTimer.current);
    if (action && part) {
      // Llega con cada movimiento del ratón: solo repinta si cambia.
      setPreviewState((prev) =>
        prev && JSON.stringify(prev.action) === JSON.stringify(action)
          ? prev
          : { action, part },
      );
    } else if (isMainWindow) {
      setPreviewState(null);
    } else {
      // El estado definitivo tarda un instante en llegar de la principal;
      // quitarla ya haría parpadear el estado viejo.
      clearTimer.current = setTimeout(() => setPreviewState(null), 80);
    }
  }, []);

  const shown = useMemo(
    () => (state && preview ? layoutReducer(state, preview.action) : state),
    [state, preview],
  );
  return { shown, previewPart: preview?.part ?? null, setPreview };
}

/** Abre las ventanas separadas que aparecen en el estado (desde la principal). */
function useDetachedWindows(
  detached: IDetachedWindow[] | undefined,
  dispatch: (action: WorkbenchAction) => void,
) {
  const opened = useRef(new Set<string>());

  useEffect(() => {
    if (!isMainWindow || !detached) return;
    for (const item of detached) {
      if (opened.current.has(item.id)) continue;
      opened.current.add(item.id);
      let isAlive = true;
      openDetachedWindow(item, () => {
        if (isAlive) dispatch({ type: "dockWindow", window: item.id });
        isAlive = false;
      });
    }
  }, [detached, dispatch]);

  // Una ventana separada se cierra sola al quedarse sin partes.
  const isGone = detached && !detached.some((item) => item.id === windowId);
  useEffect(() => {
    if (!isMainWindow && !isSettingsWindow && isGone) closeCurrentWindow();
  }, [isGone]);

  // Si la cierra el sistema (Alt+F4), sus partes vuelven a la principal.
  useEffect(() => {
    if (isMainWindow || isSettingsWindow) return;
    const dock = () => dispatch({ type: "dockWindow", window: windowId });
    window.addEventListener("pagehide", dock);
    return () => window.removeEventListener("pagehide", dock);
  }, [dispatch]);
}

/** Pone las pestañas del proyecto abierto y los paneles del perfil activo. */
function useProjectState(dispatch: (action: WorkbenchAction) => void) {
  const { project, isReady } = useWorkspace();
  // Antes de pintar: las pestañas del anterior no existen en el nuevo.
  useLayoutEffect(() => {
    if (!isMainWindow || !isReady) return;
    const tabs = project === null ? NO_TABS : loadTabs(project, getWorkspace().paths);
    dispatch({ type: "openProject", project, tabs });
  }, [project, isReady, dispatch]);

  // Aparte: aquí no importa isReady, solo entrar y salir del proyecto.
  useEffect(() => {
    if (!isMainWindow || project === null) return;
    openDatabase(project);
    return closeDatabase;
  }, [project]);

  const { active } = useProfiles();
  const shownProfile = useRef(active);
  useEffect(() => {
    if (!isMainWindow || shownProfile.current === active) return;
    shownProfile.current = active;
    dispatch({ type: "resetLayout", layout: loadLayout() });
  }, [active, dispatch]);
}

/** Atajos globales de esta ventana. */
function useShortcuts(commands: ICommand[]) {
  // El listener se registra una vez y lee siempre los comandos actuales.
  const commandsRef = useRef(commands);
  useEffect(() => {
    commandsRef.current = commands;
  });

  useEffect(() => {
    let lastShift = 0;
    /** Primera mitad de un atajo de dos pasos. */
    let chord: { keys: string; time: number } | null = null;
    const find = (options: string[]) => {
      for (const keys of options) {
        const command = commandsRef.current.find(
          (item) => item.keys === keys || item.otherKeys?.includes(keys),
        );
        if (command) return command;
      }
    };
    const startsChord = (keys: string) =>
      keys.includes("+") &&
      commandsRef.current.some((item) =>
        [item.keys, ...(item.otherKeys ?? [])].some((other) => other?.startsWith(`${keys} `)),
      );
    const onKeyDown = (event: KeyboardEvent) => {
      // Un diálogo abierto taparía lo que hiciera el atajo.
      if (document.querySelector("dialog[open]")) return;
      if (/^(Control|Alt|AltGraph|Meta)$/.test(event.key)) {
        lastShift = 0;
        return;
      }
      let options = keysOfEvent(event);
      if (event.key === "Shift") {
        if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        const isDouble = event.timeStamp - lastShift < DOUBLE_SHIFT_MS;
        lastShift = isDouble ? 0 : event.timeStamp;
        if (!isDouble) return;
        options = ["Shift Shift"];
      } else {
        lastShift = 0;
      }
      if (chord && event.key !== "Shift") {
        const { keys, time } = chord;
        chord = null;
        if (event.timeStamp - time < CHORD_MS) {
          // La segunda pulsación nunca se escribe, coincida o no.
          event.preventDefault();
          event.stopPropagation();
          find(options.map((option) => `${keys} ${option}`))?.run?.();
          return;
        }
      }
      const command = find(options);
      if (!command && startsChord(options[0])) {
        chord = { keys: options[0], time: event.timeStamp };
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!command?.run) return;
      // En un campo de texto, deshacer o seleccionar es cosa del propio campo.
      const target = event.target as HTMLElement;
      const isField = target.matches?.("input, textarea");
      if (/^(Editar|Selección)$/.test(command.category) && isField) return;
      const ownKeys = target.closest?.<HTMLElement>("[data-own-keys]")?.dataset.ownKeys;
      if (options.some((keys) => keys === ownKeys)) return;
      if (command.id === "file.save" && target.closest?.("[data-own-save]")) return;
      event.preventDefault();
      event.stopPropagation();
      command.run();
    };
    // En captura: un atajo del IDE manda sobre los del editor de código.
    window.addEventListener("keydown", onKeyDown, true);
    // Al final, cuando ya no lo ha querido nadie: que no actúe la webview.
    const onUnused = (event: KeyboardEvent) => {
      if (keysOfEvent(event).some((keys) => WEBVIEW_KEYS.test(keys))) event.preventDefault();
    };
    window.addEventListener("keydown", onUnused);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keydown", onUnused);
    };
  }, []);
}

/** Estado del IDE: pestañas, paneles, ventanas, paleta, comandos y atajos. */
export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const { state: realState, dispatch, post, subscribe } = useSharedState();
  useDetachedWindows(realState?.detached, dispatch);
  useProjectState(dispatch);
  const { shown: state, previewPart, setPreview } = usePreview(realState);
  const realStateRef = useRef(realState);
  useEffect(() => {
    realStateRef.current = realState;
  });

  const [paletteQuery, setPaletteQuery] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogId | null>(null);
  const detachedWindow = state?.detached.find((item) => item.id === windowId);

  // Pestañas de esta ventana, sea la principal o una separada.
  const tabs: PartId[] = detachedWindow?.parts ?? state?.openPaths.map(filePart) ?? [];
  const activeTab =
    detachedWindow?.active ?? (state?.activePath ? filePart(state.activePath) : null);

  /** Trae delante la ventana separada que contiene una parte, si la hay. */
  const focusPart = (part: PartId) => {
    const owner = state && windowOf(state, part);
    if (owner) post({ type: "focus", window: owner.id });
    return Boolean(owner);
  };

  const openFile = (path: string, line?: number) => {
    dispatch({ type: "openFile", path, line });
    focusPart(filePart(path));
  };

  const newFile = async (path: string) => {
    if (await createFile(path)) openFile(path);
  };

  const { project, paths, technologies } = useWorkspace();
  const hidden = useMemo(() => hiddenTools(technologies), [technologies]);
  const profiles = useProfiles();
  const hasDatabase = useHasDatabase();

  const showAdvancedSettings = () => void openSettingsWindow().catch(console.error);

  const toggleTool = (id: ToolWindowId) => {
    // En el inicio no hay paneles.
    if (project === null) {
      if (id === "settings") showAdvancedSettings();
      return;
    }
    const part = toolPart(id);
    dispatch(focusPart(part) ? { type: "activatePart", part } : { type: "toggleTool", id });
  };

  /** Muestra un panel, esté donde esté, y se coloca en él. */
  const showTool = (id: ToolWindowId) => {
    const part = toolPart(id);
    dispatch({ type: "activatePart", part });
    focusPart(part);
  };

  const insertSnippet = useCallback(
    (body: string) => {
      if (insertInEditor(body)) return;
      if (isMainWindow) showNotice({ text: "Abre un archivo para insertar el snippet." });
      else post({ type: "insertSnippet", body });
    },
    [post],
  );
  useEffect(
    () =>
      subscribe((message) => {
        if (isMainWindow && message.type === "insertSnippet") insertSnippet(message.body);
      }),
    [subscribe, insertSnippet],
  );

  /** Abre el formulario de un snippet; con el código seleccionado, si se pide. */
  const startSnippet = (usesSelection: boolean) => {
    const code = usesSelection ? getSelectedCode() : null;
    const path = code?.path ?? state?.activePath;
    const previous = getSnippets().draft;
    // El código abierto taparía el formulario; solo se cierra si no se ha tocado.
    const { code: json, snippets } = getSnippets();
    if (json !== null && json !== snippetsToCode(snippets)) {
      showTool("snippets");
      showNotice({ text: "Guarda o cancela primero los snippets abiertos como código." });
      return;
    }
    setCode(null);
    setDraft(newSnippet(dedent(code?.text ?? ""), path ? languageOf(path)?.name : undefined));
    showTool("snippets");
    if (previous?.body.trim()) {
      showNotice({
        text: "Tenías otro snippet a medias.",
        actions: [{ label: "Volver a él", run: () => setDraft(previous) }],
      });
    }
  };

  const runInDatabase = () => {
    const text = getSelectedCode()?.text;
    if (!text?.trim()) {
      showNotice({ text: "Selecciona en el editor la consulta que quieres ejecutar." });
      return;
    }
    showTool("database");
    runFromEditor(text);
  };

  const dockAll = () =>
    state?.detached.forEach(({ id }) => dispatch({ type: "dockWindow", window: id }));

  /** Recarga sin perder nada: recoge las ventanas separadas y copia lo no guardado. */
  const reloadWindow = async () => {
    dockAll();
    await backUp().catch(console.error);
    // Deja que React pinte y guarde las pestañas recogidas.
    setTimeout(() => window.location.reload(), 50);
  };

  const { settings, updateSettings, customThemes } = useStyle();
  const files = useMemo<IWorkspaceFile[]>(
    () =>
      paths.map(
        (path) =>
          (project === SAMPLE_PATH && sampleFiles.find((file) => file.path === path)) || { path },
      ),
    [project, paths],
  );

  const builtCommands = buildCommands({
    newWindow: openIdeWindow,
    closeWindow: closeCurrentWindow,
    newProject: isMainWindow ? () => setDialog("newProject") : undefined,
    editTechnologies: isMainWindow ? () => setDialog("technologies") : undefined,
    manageProfiles: isMainWindow ? () => setDialog("profiles") : undefined,
    closeProject: isMainWindow
      ? () => {
          dockAll();
          void closeProject();
        }
      : undefined,
    openFolder: () => void chooseFolder(),
    save: () => {
      const part = activeTab && parsePart(activeTab);
      if (part?.kind === "file") void saveDocument(part.path);
    },
    saveAll: () => void saveAll(),
    newFile: () => {
      // Se propone la carpeta del archivo activo.
      const folder = state?.activePath?.replace(/[^/]*$/, "") ?? "";
      setPaletteQuery(NEW_FILE_PREFIX + folder);
    },
    zoom: (step) =>
      updateSettings({
        fontSize: step ? clampFontSize(settings.fontSize + step) : defaultSettings.fontSize,
      }),
    openAdvancedSettings: showAdvancedSettings,
    toggleTool,
    toggleSide: (side) => dispatch({ type: "toggleSide", side, hidden }),
    toggleFocus: () => dispatch({ type: "toggleFocus" }),
    resetLayout: () => dispatch({ type: "resetLayout" }),
    reload: isMainWindow ? () => void reloadWindow() : undefined,
    closeActiveTab: () => activeTab && dispatch({ type: "closePart", part: activeTab }),
    closeAllTabs: () =>
      dispatch(
        detachedWindow
          ? { type: "closeWindow", window: windowId }
          : { type: "closeAllFiles" },
      ),
    cycleTab: (step) => {
      if (!activeTab) return;
      const index = tabs.indexOf(activeTab) + step + tabs.length;
      dispatch({ type: "activatePart", part: tabs[index % tabs.length] });
    },
    reopenTab: state?.closedPaths.length
      ? () => dispatch({ type: "reopenFile" })
      : undefined,
    detachTab:
      activeTab && detachedWindow?.parts.length !== 1
        ? () =>
            dispatch({
              type: "detach",
              part: activeTab,
              window: `part-${crypto.randomUUID()}`,
            })
        : undefined,
    dockAll: state?.detached.length ? dockAll : undefined,
    runInDatabase: hasDatabase ? runInDatabase : undefined,
    createSnippet: () => startSnippet(true),
    newSnippet: () => startSnippet(false),
    importSnippets,
    editSnippetCode: () => {
      const { code, snippets } = getSnippets();
      if (code === null) setCode(snippetsToCode(snippets));
      showTool("snippets");
    },
    openPalette: setPaletteQuery,
  });
  const profileCommands: ICommand[] = profiles.list.map(({ id, name }) => ({
    id: `profile.${id}`,
    category: "Ventana",
    title: `Perfil: ${name}${id === profiles.active ? " (actual)" : ""}`,
    description: "Cambia a los ajustes, atajos, snippets y paneles de este perfil.",
    run: () => switchProfile(id),
  }));
  const hiddenCommands = hidden.map(toolCommandId);
  const commands = applyKeys(
    [
      ...builtCommands,
      ...profileCommands,
      ...settingCommands(settings, updateSettings, customThemes),
    ].map((command) =>
      hiddenCommands.includes(command.id) ||
      (project === null && !WITHOUT_PROJECT.test(command.id))
        ? { ...command, run: undefined }
        : command,
    ),
    settings.keys,
  );
  // En la de ajustes no: «cerrar pestaña» cerraría una de la principal.
  useShortcuts(isSettingsWindow ? NO_COMMANDS : commands);

  // Una ventana separada espera aquí a recibir el estado de la principal.
  if (!state || !(isMainWindow || isSettingsWindow || detachedWindow)) return null;

  return (
    <WorkbenchContext.Provider
      value={{
        state,
        getState: () => realStateRef.current!,
        setPreview,
        previewPart,
        post,
        subscribe,
        dispatch,
        detachedWindow,
        files,
        activePath: state.activePath,
        commands,
        paletteQuery,
        dialog,
        openDialog: setDialog,
        openProject: (path) => void openProject(path),
        showTool,
        hidden,
        openFile,
        toggleTool,
        newFile: (path) => void newFile(path),
        closePalette: () => setPaletteQuery(null),
        insertSnippet,
        runCommand: (id) => commands.find((command) => command.id === id)?.run?.(),
      }}
    >
      {children}
    </WorkbenchContext.Provider>
  );
}

export function useWorkbench() {
  const context = useContext(WorkbenchContext);
  if (!context) {
    throw new Error("useWorkbench must be used within a WorkbenchProvider");
  }
  return context;
}
