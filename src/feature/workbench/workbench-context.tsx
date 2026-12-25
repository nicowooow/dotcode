import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  closeCurrentWindow,
  focusCurrentWindow,
  isMainWindow,
  openDetachedWindow,
  sessionId,
  windowId,
} from "../window/native-window";
import { buildCommands, keysFromEvent } from "./commands";
import {
  filePart,
  layoutReducer,
  loadState,
  saveLayout,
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
  /** Archivo activo de la ventana principal. */
  activeFile: IWorkspaceFile | undefined;
  commands: ICommand[];
  /** Texto inicial de la paleta de esta ventana; null si está cerrada. */
  paletteQuery: string | null;
  openFile: (path: string, line?: number) => void;
  /** Muestra u oculta un panel; si está en otra ventana, la trae delante. */
  toggleTool: (id: ToolWindowId) => void;
  closePalette: () => void;
  /** Si los ajustes están abiertos en esta ventana. */
  isSettingsOpen: boolean;
  closeSettings: () => void;
  runCommand: (id: string) => void;
}

const WorkbenchContext = createContext<IWorkbenchContext | undefined>(undefined);

const NO_COMMANDS: ICommand[] = [];

/** Tiempo máximo entre las dos pulsaciones de Shift, en ms. */
const DOUBLE_SHIFT_MS = 350;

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
    saveLayout(ownState);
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
    if (!isMainWindow && isGone) closeCurrentWindow();
  }, [isGone]);

  // Si la cierra el sistema (Alt+F4), sus partes vuelven a la principal.
  useEffect(() => {
    if (isMainWindow) return;
    const dock = () => dispatch({ type: "dockWindow", window: windowId });
    window.addEventListener("pagehide", dock);
    return () => window.removeEventListener("pagehide", dock);
  }, [dispatch]);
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
    const onKeyDown = (event: KeyboardEvent) => {
      let keys = keysFromEvent(event);
      if (event.key === "Shift") {
        if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
        const isDouble = event.timeStamp - lastShift < DOUBLE_SHIFT_MS;
        lastShift = isDouble ? 0 : event.timeStamp;
        if (!isDouble) return;
        keys = "Shift Shift";
      } else {
        lastShift = 0;
      }
      const command = commandsRef.current.find((item) => item.keys === keys);
      if (!command?.run) return;
      event.preventDefault();
      command.run();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** Estado del IDE: pestañas, paneles, ventanas, paleta, comandos y atajos. */
export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const { state: realState, dispatch, post, subscribe } = useSharedState();
  useDetachedWindows(realState?.detached, dispatch);
  const { shown: state, previewPart, setPreview } = usePreview(realState);
  const realStateRef = useRef(realState);
  useEffect(() => {
    realStateRef.current = realState;
  });

  const [paletteQuery, setPaletteQuery] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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

  const toggleTool = (id: ToolWindowId) => {
    const part = toolPart(id);
    dispatch(focusPart(part) ? { type: "activatePart", part } : { type: "toggleTool", id });
  };

  const commands = buildCommands({
    toggleTool,
    toggleSide: (side) => dispatch({ type: "toggleSide", side }),
    toggleFocus: () => dispatch({ type: "toggleFocus" }),
    resetLayout: () => dispatch({ type: "resetLayout" }),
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
    openPalette: setPaletteQuery,
    openSettings: () => setIsSettingsOpen(true),
  });
  // Con los ajustes abiertos, los atajos no deben cambiar lo de detrás.
  useShortcuts(isSettingsOpen ? NO_COMMANDS : commands);

  const activePath = state?.activePath;
  const activeFile = useMemo(
    () => sampleFiles.find((file) => file.path === activePath),
    [activePath],
  );

  // Una ventana separada espera aquí a recibir el estado de la principal.
  if (!state || (!isMainWindow && !detachedWindow)) return null;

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
        files: sampleFiles,
        activeFile,
        commands,
        paletteQuery,
        openFile,
        toggleTool,
        closePalette: () => setPaletteQuery(null),
        isSettingsOpen,
        closeSettings: () => setIsSettingsOpen(false),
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
