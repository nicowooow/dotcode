import { isTauri } from "@tauri-apps/api/core";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { PartId, WorkbenchAction } from "../../components/layout/interfaces/layout";
import { DragLabel } from "../../components/ui/drag-label";
import { PartMenu } from "../../components/ui/part-menu";
import {
  FloatingWindow,
  areaAt,
  otherWindowAreas,
  ownPosition,
  screenCursor,
  type ScreenPoint,
  type WindowArea,
} from "../window/floating-window";
import { focusCurrentWindow, isMainWindow, windowId } from "../window/native-window";
import { dropActionAt } from "./drop-target";
import { partTitle } from "./layout-reducer";
import { useWorkbench } from "./workbench-context";

interface IPartDragContext {
  /** Props que hacen arrastrable un elemento y le dan menú contextual. */
  partProps: (part: PartId) => {
    "data-part": PartId;
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
  };
  openMenu: (event: ReactMouseEvent<HTMLElement>, part: PartId) => void;
}

const PartDragContext = createContext<IPartDragContext | undefined>(undefined);

/** Píxeles que hay que mover el ratón para que un clic sea un arrastre. */
const DRAG_THRESHOLD = 6;
/** Separación entre el cursor y la esquina de la ventana recién sacada. */
const GRAB_OFFSET: ScreenPoint = { x: 70, y: 16 };
/** Espera antes de sacar una ventana, para no crearla al pasar de largo. */
const DETACH_DELAY_MS = { inside: 300, outside: 80 };

const isInViewport = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;

const minus = (a: ScreenPoint, b: ScreenPoint) => ({ x: a.x - b.x, y: a.y - b.y });

/** Id de una ventana nueva; el prefijo da los permisos en capabilities. */
const newWindowId = () => `part-${crypto.randomUUID()}`;

/**
 * Arrastre de paneles y pestañas. Mientras dura, cada ventana enseña cómo
 * quedaría (setPreview), y una parte sacada va en una ventana real que
 * sigue al ratón. Nada es definitivo hasta soltar; Escape lo deshace.
 */
export function PartDragProvider({ children }: { children: ReactNode }) {
  const { getState, dispatch, setPreview, detachedWindow, post, subscribe } =
    useWorkbench();
  const [label, setLabel] = useState<{ part: PartId; x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<{ part: PartId; x: number; y: number } | null>(null);
  const cancelDrag = useRef<(() => void) | null>(null);
  /** Respuesta de la ventana sobre la que se arrastra desde esta. */
  const onAccept = useRef<((window: string, accepted: boolean) => void) | null>(null);
  useEffect(() => () => cancelDrag.current?.(), []);

  // Esta ventana como destino de un arrastre que viene de otra.
  useEffect(() => {
    let action: WorkbenchAction | null = null;
    return subscribe((message) => {
      if (message.type === "dragAccept" && message.to === windowId) {
        onAccept.current?.(message.from, message.accepted);
      }
      if (!("window" in message) || message.window !== windowId) return;
      if (message.type === "dragOver") {
        const { part, fx, fy, from } = message;
        action = dropActionAt(part, fx * window.innerWidth, fy * window.innerHeight);
        setPreview(action, part);
        post({ type: "dragAccept", to: from, from: windowId, accepted: action !== null });
      } else if (message.type === "dragLeave" || message.type === "drop") {
        if (message.type === "drop" && action) {
          dispatch(action);
          focusCurrentWindow();
        }
        action = null;
        setPreview(null);
      }
    });
  }, [subscribe, post, dispatch, setPreview]);

  const startDrag = (down: ReactPointerEvent<HTMLElement>, part: PartId) => {
    if (down.button !== 0) return;
    if ((down.target as HTMLElement).closest("[data-no-drag]")) return;

    const { pointerId, clientX: startX, clientY: startY } = down;
    const root = document.documentElement;
    const listeners = new AbortController();
    const before = getState();
    // Como en un navegador, arrastrar la única pestaña mueve su ventana.
    const movesSelf = isTauri() && !isMainWindow && detachedWindow?.parts.length === 1;

    let isDragging = false;
    let floating: FloatingWindow | null = movesSelf ? new FloatingWindow(windowId) : null;
    let offset = GRAB_OFFSET;
    let origin: ScreenPoint | null = null;
    let areas: WindowArea[] | null = null;
    let cursor: ScreenPoint | null = null;
    /** Dónde caería ahora: aquí, en otra ventana o suelta. */
    let target: { kind: "here"; action: WorkbenchAction } | { kind: "other"; window: string } | { kind: "loose" } | null = null;
    let hovered: string | null = null;
    let accepted: string | null = null;
    let canDetach = false;
    let detachTimer: ReturnType<typeof setTimeout> | undefined;

    const detach = () => {
      canDetach = true;
      if (floating || !isTauri() || !cursor) return;
      const id = newWindowId();
      const position = minus(cursor, offset);
      dispatch({ type: "detach", part, window: id, ...position, dragging: true });
      floating = new FloatingWindow(id);
      void floating.moveTo(position);
      setLabel(null);
    };

    const leaveOther = () => {
      if (hovered) post({ type: "dragLeave", window: hovered });
      hovered = null;
      accepted = null;
    };

    const stopWaiting = () => {
      clearTimeout(detachTimer);
      detachTimer = undefined;
    };

    /** Recalcula el destino y su vista previa. */
    const step = async (event: PointerEvent) => {
      const { clientX: x, clientY: y } = event;
      const isInside = !movesSelf && isInViewport(x, y);
      const action = isInside ? dropActionAt(part, x, y) : null;
      if (action) {
        leaveOther();
        stopWaiting();
        target = { kind: "here", action };
        setPreview(action, part);
        // La pestaña ya se ve moverse; un panel necesita la etiqueta.
        setLabel(part.startsWith("tool:") ? { part, x, y } : null);
        void floating?.park();
        return;
      }

      if (!areas) {
        const [start, own, others] = await Promise.all([
          screenCursor(event),
          ownPosition(),
          otherWindowAreas(),
        ]);
        areas = others;
        origin = own;
        if (movesSelf) offset = minus(start, own);
      }
      cursor = await screenCursor(event);
      const other = isInside
        ? null
        : areaAt(areas.filter((area) => area.id !== floating?.id), cursor);
      if (other) {
        if (hovered !== other.id) leaveOther();
        hovered = other.id;
        post({
          type: "dragOver",
          window: other.id,
          from: windowId,
          part,
          fx: other.fx,
          fy: other.fy,
        });
      } else {
        leaveOther();
      }
      if (!movesSelf) setPreview({ type: "closePart", part }, part);

      if (other && accepted === other.id) {
        stopWaiting();
        target = { kind: "other", window: other.id };
        setLabel(null);
        void floating?.park();
        return;
      }
      target = { kind: "loose" };
      if (floating) {
        setLabel(null);
        void floating.moveTo(minus(cursor, offset));
      } else {
        setLabel({ part, x, y });
        detachTimer ??= setTimeout(
          detach,
          isInside ? DETACH_DELAY_MS.inside : DETACH_DELAY_MS.outside,
        );
      }
    };

    // Los pasos van de uno en uno y siempre con el último evento.
    let latest: PointerEvent | null = null;
    let running: Promise<void> | null = null;
    const update = (event: PointerEvent) => {
      latest = event;
      running ??= (async () => {
        while (latest) {
          const next = latest;
          latest = null;
          await step(next);
        }
      })()
        .catch(console.error)
        .finally(() => (running = null));
      return running;
    };

    const stopListening = () => {
      listeners.abort();
      cancelDrag.current = null;
      if (!isDragging) return;
      delete root.dataset.dragging;
      // Soltar genera un clic que activaría lo que haya debajo.
      const stopClick = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", stopClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", stopClick, true), 0);
    };
    const clean = () => {
      stopWaiting();
      onAccept.current = null;
      setLabel(null);
      setPreview(null);
    };

    const cancel = async () => {
      stopListening();
      latest = null;
      await running;
      leaveOther();
      clean();
      if (movesSelf) {
        if (origin) await floating?.settle(origin);
      } else if (floating) {
        dispatch({ type: "restore", state: before });
      }
    };

    const drop = async (event: PointerEvent) => {
      stopListening();
      await update(event);
      if (target?.kind === "here") {
        dispatch(target.action);
      } else if (target?.kind === "other") {
        post({ type: "drop", window: target.window });
      } else {
        leaveOther();
        if (!cursor) return clean();
        const position = minus(cursor, offset);
        if (floating) {
          clean();
          await floating.settle(position);
          return;
        }
        // Soltar deprisa fuera también saca; en el centro no hace nada.
        if (canDetach || !isInViewport(event.clientX, event.clientY)) {
          dispatch({ type: "detach", part, window: newWindowId(), ...position });
        }
      }
      clean();
    };

    cancelDrag.current = () => void cancel().catch(console.error);
    const { signal } = listeners;
    window.addEventListener(
      "pointermove",
      (move) => {
        if (!isDragging) {
          const distance = Math.hypot(move.clientX - startX, move.clientY - startY);
          if (distance < DRAG_THRESHOLD) return;
          isDragging = true;
          root.dataset.dragging = "";
          // Captura en la raíz: la vista previa puede quitar el elemento
          // arrastrado, y sin captura no llegan eventos de fuera.
          root.setPointerCapture(pointerId);
          onAccept.current = (from, isAccepted) => {
            const wasAccepted = accepted === from;
            accepted = isAccepted && from === hovered ? from : null;
            if (wasAccepted !== isAccepted) void update(move);
          };
        }
        void update(move);
      },
      { signal },
    );
    window.addEventListener(
      "pointerup",
      (up) => {
        if (isDragging) drop(up).catch(console.error);
        else stopListening();
      },
      { signal },
    );
    window.addEventListener(
      "pointercancel",
      (event) => {
        // Si el sistema corta el arrastre, la ventana se queda donde estaba.
        if (isDragging && target?.kind === "loose" && floating) {
          drop(event).catch(console.error);
        } else {
          cancelDrag.current?.();
        }
      },
      { signal },
    );
    window.addEventListener(
      "keydown",
      (key) => {
        if (key.key === "Escape") cancelDrag.current?.();
      },
      { signal },
    );
  };

  const openMenu = (event: ReactMouseEvent<HTMLElement>, part: PartId) => {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ part, x: event.clientX, y: event.clientY });
  };

  return (
    <PartDragContext.Provider
      value={{
        openMenu,
        partProps: (part) => ({
          "data-part": part,
          onPointerDown: (event) => startDrag(event, part),
          onContextMenu: (event) => openMenu(event, part),
        }),
      }}
    >
      {children}
      {label && <DragLabel title={partTitle(label.part)} x={label.x} y={label.y} />}
      {menu && (
        <PartMenu
          key={`${menu.part}-${menu.x}-${menu.y}`}
          {...menu}
          onDetach={() =>
            dispatch({ type: "detach", part: menu.part, window: newWindowId() })
          }
          onClose={() => setMenu(null)}
        />
      )}
    </PartDragContext.Provider>
  );
}

export function usePartDrag() {
  const context = useContext(PartDragContext);
  if (!context) {
    throw new Error("usePartDrag must be used within a PartDragProvider");
  }
  return context;
}
