import type {
  IWorkbenchState,
  PartId,
  WorkbenchAction,
} from "../../components/layout/interfaces/layout";
import type {
  ToolWindowId,
  ToolWindowSide,
} from "../../components/layout/interfaces/workbench";
import { toolWindows } from "./tool-windows";

const SIDES: ToolWindowSide[] = ["left", "right", "bottom"];
const STORAGE_KEY = "dotcode.layout";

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

function defaultLayout() {
  const toolSides = { left: [], right: [], bottom: [] } as IWorkbenchState["toolSides"];
  for (const tool of toolWindows) toolSides[tool.side].push(tool.id);
  return {
    toolSides,
    openTools: { left: null, right: "explorer", bottom: "terminal" },
    lastTools: { left: "docs", right: "explorer", bottom: "terminal" },
    toolsBeforeFocus: { left: null, right: "explorer", bottom: "terminal" },
    sizes: { left: 280, right: 260, bottom: 180 },
  } satisfies Partial<IWorkbenchState>;
}

/** Estado inicial, con la disposición guardada en la sesión anterior. */
export function loadState(): IWorkbenchState {
  const state: IWorkbenchState = {
    openPaths: ["src/main.ts", "src/server.ts"],
    activePath: "src/main.ts",
    cursorLines: {},
    detached: [],
    ...defaultLayout(),
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!saved) return state;
    // Solo vale si coloca cada panel exactamente una vez: así no se pierde
    // ninguno cuando cambia el registro entre versiones.
    const placed = SIDES.flatMap((side) => saved.toolSides[side]).sort();
    const known = toolWindows.map((tool) => tool.id).sort();
    if (placed.join() !== known.join()) return state;
    return { ...state, ...saved };
  } catch {
    return state;
  }
}

/** Guarda la disposición de los paneles (no los archivos abiertos). */
export function saveLayout(state: IWorkbenchState) {
  const { toolSides, openTools, lastTools, toolsBeforeFocus, sizes } = state;
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ toolSides, openTools, lastTools, toolsBeforeFocus, sizes }),
  );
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
      const next = line
        ? { ...state, cursorLines: { ...state.cursorLines, [path]: line } }
        : state;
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
      return removePart(state, action.part);
    case "closeAllFiles":
      return { ...state, openPaths: [], activePath: null };
    case "toggleTool": {
      const part = toolPart(action.id);
      const isOpen = Object.values(state.openTools).includes(action.id);
      return isOpen
        ? removePart(state, part)
        : layoutReducer(state, { type: "activatePart", part });
    }
    case "toggleSide": {
      const { side } = action;
      if (state.openTools[side]) {
        return { ...state, openTools: { ...state.openTools, [side]: null } };
      }
      const docked = state.toolSides[side].filter(
        (id) => !windowOf(state, toolPart(id)),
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
      return { ...docked, ...defaultLayout() };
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
        ...state,
        detached: state.detached.filter((item) => item.id !== action.window),
      };
  }
}
