import type {
  ILayout,
  IWorkbenchState,
  PartId,
  WorkbenchAction,
} from "../../components/layout/interfaces/layout";
import type {
  ToolWindowId,
  ToolWindowSide,
} from "../../components/layout/interfaces/workbench";
import { saveTabs } from "../project/projects";
import { toolWindows } from "./tool-windows";

const SIDES: ToolWindowSide[] = ["left", "right", "bottom"];
export const LAYOUT_KEY = "dotcode.layout";
/** Pestañas cerradas que se recuerdan. */
const MAX_CLOSED = 30;

export const toolPart = (id: ToolWindowId): PartId => `tool:${id}`;
export const filePart = (path: string): PartId => `file:${path}`;

/** Separa un PartId en su tipo y su valor. */
export function parsePart(
  part: PartId,
): { kind: "tool"; id: ToolWindowId } | { kind: "file"; path: string } {
  return part.startsWith("tool:")
    ? { kind: "tool", id: part.slice(5) as ToolWindowId }
    : { kind: "file", path: part.slice(5) };
}

/** Nombre visible de una parte. */
export function partTitle(part: PartId): string {
  const parsed = parsePart(part);
  return parsed.kind === "tool"
    ? toolWindows.find((tool) => tool.id === parsed.id)!.title
    : parsed.path.split("/").pop()!;
}

export function toolSide(state: IWorkbenchState, id: ToolWindowId): ToolWindowSide {
  return SIDES.find((side) => state.toolSides[side].includes(id))!;
}

/** Ventana separada que contiene una parte, si la hay. */
export function windowOf(state: IWorkbenchState, part: PartId) {
  return state.detached.find((item) => item.parts.includes(part));
}

function defaultLayout(): ILayout {
  const toolSides = { left: [], right: [], bottom: [] } as IWorkbenchState["toolSides"];
  for (const tool of toolWindows) toolSides[tool.side].push(tool.id);
  return {
    toolSides,
    openTools: { left: null, right: "explorer", bottom: "terminal" },
    lastTools: { left: "docs", right: "explorer", bottom: "terminal" },
    toolsBeforeFocus: { left: null, right: "explorer", bottom: "terminal" },
    sizes: { left: 280, right: 260, bottom: 180 },
  };
}

/** Disposición guardada en la sesión anterior o la de serie. */
export function loadLayout(): ILayout {
  const layout = defaultLayout();
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "null") as ILayout | null;
    if (!saved) return layout;
    // Un panel nuevo en esta versión se añade en su lado; el resto se respeta.
    const placed: ToolWindowId[] = SIDES.flatMap((side) => saved.toolSides[side]);
    for (const { id, side } of toolWindows) {
      if (!placed.includes(id)) saved.toolSides[side].push(id);
    }
    if (new Set(placed).size !== placed.length) return layout;
    if (placed.some((id) => !toolWindows.some((tool) => tool.id === id))) return layout;
    return { ...layout, ...pickLayout(saved) };
  } catch {
    return layout;
  }
}

const pickLayout = (source: ILayout): ILayout => {
  const { toolSides, openTools, lastTools, toolsBeforeFocus, sizes } = source;
  return { toolSides, openTools, lastTools, toolsBeforeFocus, sizes };
};

/** Estado inicial. Las pestañas llegan después, con su proyecto. */
export const loadState = (): IWorkbenchState => ({
  project: null,
  openPaths: [],
  activePath: null,
  closedPaths: [],
  cursorLines: {},
  jump: null,
  detached: [],
  ...loadLayout(),
});

/** Guarda la disposición de los paneles y las pestañas del proyecto. */
export function saveState(state: IWorkbenchState) {
  localStorage.setItem(LAYOUT_KEY, JSON.stringify(pickLayout(state)));
  const { project, openPaths, activePath, closedPaths } = state;
  if (project !== null) saveTabs(project, { openPaths, activePath, closedPaths });
}

/** Inserta un elemento delante de otro; al final si ese otro no está. */
function insertBefore<T>(list: T[], item: T, before: T | null): T[] {
  const rest = list.filter((other) => other !== item);
  const index = before === null ? -1 : rest.indexOf(before);
  return index < 0 ? [...rest, item] : [...rest.slice(0, index), item, ...rest.slice(index)];
}

/** Quita un elemento; si era el activo, activa a su vecino. */
function removeFrom<T>(list: T[], item: T, active: T | null) {
  const index = list.indexOf(item);
  const rest = list.filter((other) => other !== item);
  return {
    list: rest,
    active: active === item ? (rest[Math.min(index, rest.length - 1)] ?? null) : active,
  };
}

/** Quita una parte de donde se vea. Un panel conserva su icono y su lado. */
function removePart(state: IWorkbenchState, part: PartId): IWorkbenchState {
  const parsed = parsePart(part);
  const detached = state.detached.flatMap((item) => {
    if (!item.parts.includes(part)) return [item];
    const { list, active } = removeFrom(item.parts, part, item.active);
    return active ? [{ ...item, parts: list, active }] : [];
  });
  if (parsed.kind === "file") {
    const { list, active } = removeFrom(state.openPaths, parsed.path, state.activePath);
    return { ...state, detached, openPaths: list, activePath: active };
  }
  const openTools = { ...state.openTools };
  for (const side of SIDES) {
    if (openTools[side] === parsed.id) openTools[side] = null;
  }
  return { ...state, detached, openTools };
}

/** Apunta los archivos que se cierran, para poder reabrirlos. */
function rememberClosed(state: IWorkbenchState, parts: PartId[]): IWorkbenchState {
  const paths = parts.map(parsePart).flatMap((part) => (part.kind === "file" ? part.path : []));
  const others = state.closedPaths.filter((path) => !paths.includes(path));
  return { ...state, closedPaths: [...others, ...paths].slice(-MAX_CLOSED) };
}

function showTool(
  state: IWorkbenchState,
  id: ToolWindowId,
  side: ToolWindowSide,
): IWorkbenchState {
  return {
    ...state,
    openTools: { ...state.openTools, [side]: id },
    lastTools: { ...state.lastTools, [side]: id },
  };
}

export function layoutReducer(
  state: IWorkbenchState,
  action: WorkbenchAction,
): IWorkbenchState {
  switch (action.type) {
    case "openFile": {
      const { path, line } = action;
      const closedPaths = state.closedPaths.filter((item) => item !== path);
      const next: IWorkbenchState = line
        ? {
            ...state,
            closedPaths,
            cursorLines: { ...state.cursorLines, [path]: line },
            jump: { id: (state.jump?.id ?? 0) + 1, path, line },
          }
        : { ...state, closedPaths };
      if (windowOf(state, filePart(path))) {
        return layoutReducer(next, { type: "activatePart", part: filePart(path) });
      }
      return {
        ...next,
        openPaths: next.openPaths.includes(path)
          ? next.openPaths
          : [...next.openPaths, path],
        activePath: path,
      };
    }
    case "setCursor":
      return {
        ...state,
        cursorLines: { ...state.cursorLines, [action.path]: action.line },
      };
    case "openProject": {
      const files = [
        ...state.openPaths.map(filePart),
        ...state.detached.flatMap((item) => item.parts),
      ].filter((part) => parsePart(part).kind === "file");
      return {
        ...files.reduce(removePart, state),
        project: action.project,
        ...action.tabs,
        cursorLines: {},
        jump: null,
      };
    }
    case "activatePart": {
      const { part } = action;
      const parsed = parsePart(part);
      if (windowOf(state, part)) {
        return {
          ...state,
          detached: state.detached.map((item) =>
            item.parts.includes(part) ? { ...item, active: part } : item,
          ),
        };
      }
      return parsed.kind === "file"
        ? layoutReducer(state, { type: "openFile", path: parsed.path })
        : showTool(state, parsed.id, toolSide(state, parsed.id));
    }
    case "closePart":
      return rememberClosed(removePart(state, action.part), [action.part]);
    case "closeAllFiles":
      return {
        ...rememberClosed(state, state.openPaths.map(filePart)),
        openPaths: [],
        activePath: null,
      };
    case "reopenFile": {
      const path = state.closedPaths[state.closedPaths.length - 1];
      return path ? layoutReducer(state, { type: "openFile", path }) : state;
    }
    case "toggleTool": {
      const part = toolPart(action.id);
      const isOpen = Object.values(state.openTools).includes(action.id);
      return isOpen
        ? removePart(state, part)
        : layoutReducer(state, { type: "activatePart", part });
    }
    case "toggleSide": {
      const { side, hidden = [] } = action;
      const open = state.openTools[side];
      if (open && !hidden.includes(open)) {
        return { ...state, openTools: { ...state.openTools, [side]: null } };
      }
      const docked = state.toolSides[side].filter(
        (id) => !hidden.includes(id) && !windowOf(state, toolPart(id)),
      );
      const last = state.lastTools[side];
      const id = last && docked.includes(last) ? last : docked[0];
      return id ? showTool(state, id, side) : state;
    }
    case "toggleFocus": {
      if (Object.values(state.openTools).some(Boolean)) {
        return {
          ...state,
          toolsBeforeFocus: state.openTools,
          openTools: { left: null, right: null, bottom: null },
        };
      }
      // Entre medias un panel pudo cambiar de lado o salir a otra ventana.
      const openTools = { ...state.toolsBeforeFocus };
      for (const side of SIDES) {
        const id = openTools[side];
        if (id && (toolSide(state, id) !== side || windowOf(state, toolPart(id)))) {
          openTools[side] = null;
        }
      }
      return { ...state, openTools };
    }
    case "resize":
      return { ...state, sizes: { ...state.sizes, [action.side]: action.size } };
    case "resetLayout": {
      const docked = state.detached.reduce(
        (next, item) => layoutReducer(next, { type: "dockWindow", window: item.id }),
        state,
      );
      return { ...docked, ...(action.layout ?? defaultLayout()) };
    }
    case "moveTool": {
      const { id, side, before = null } = action;
      const anchor = before ? parsePart(before) : null;
      const next = removePart(state, toolPart(id));
      const toolSides = { ...next.toolSides };
      for (const other of SIDES) {
        toolSides[other] = toolSides[other].filter((item) => item !== id);
      }
      toolSides[side] = insertBefore(
        toolSides[side],
        id,
        anchor?.kind === "tool" ? anchor.id : null,
      );
      return showTool({ ...next, toolSides }, id, side);
    }
    case "moveFile": {
      const { path, before = null } = action;
      const anchor = before ? parsePart(before) : null;
      const next = removePart(state, filePart(path));
      return {
        ...next,
        openPaths: insertBefore(
          next.openPaths,
          path,
          anchor?.kind === "file" ? anchor.path : null,
        ),
        activePath: path,
      };
    }
    case "moveToWindow": {
      const { part, window, before = null } = action;
      const target = state.detached.find((item) => item.id === window);
      if (!target) return state;
      // Con una sola parte, quitarla cerraría la ventana de destino.
      if (target.parts.length === 1 && target.parts[0] === part) return state;
      const next = removePart(state, part);
      return {
        ...next,
        detached: next.detached.map((item) =>
          item.id === window
            ? { ...item, parts: insertBefore(item.parts, part, before), active: part }
            : item,
        ),
      };
    }
    case "detach": {
      const { part, window: id, x, y, dragging } = action;
      const next = removePart(state, part);
      return {
        ...next,
        detached: [...next.detached, { id, parts: [part], active: part, x, y, dragging }],
      };
    }
    case "restore":
      return action.state;
    case "dockWindow": {
      const parts = state.detached.find((item) => item.id === action.window)?.parts;
      return (parts ?? []).reduce((next, part) => {
        const parsed = parsePart(part);
        const removed = removePart(next, part);
        return layoutReducer(
          removed,
          parsed.kind === "file"
            ? { type: "openFile", path: parsed.path }
            : { type: "activatePart", part },
        );
      }, state);
    }
    case "closeWindow":
      return {
        ...rememberClosed(
          state,
          state.detached.find((item) => item.id === action.window)?.parts ?? [],
        ),
        detached: state.detached.filter((item) => item.id !== action.window),
      };
  }
}
