import { useEffect, useRef } from "react";
import menuStyles from "../../assets/css/lateral-nav.module.css";
import styles from "../../assets/css/parts.module.css";
import { isMainWindow } from "../../feature/window/native-window";
import {
  parsePart,
  partTitle,
  toolSide,
} from "../../feature/workbench/layout-reducer";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import type { PartId } from "../layout/interfaces/layout";
import type { ToolWindowSide } from "../layout/interfaces/workbench";
import { moveMenuFocus } from "./menu-dropdown";

interface PartMenuProps {
  part: PartId;
  x: number;
  y: number;
  onDetach: () => void;
  onClose: () => void;
}

const SIDE_LABELS: [side: ToolWindowSide, label: string][] = [
  ["left", "Mover a la izquierda"],
  ["right", "Mover a la derecha"],
  ["bottom", "Mover abajo"],
];

/** Menú de un panel o pestaña: lo mismo que arrastrar, sin el ratón. */
export function PartMenu({ part, x, y, onDetach, onClose }: PartMenuProps) {
  const { state, dispatch, detachedWindow } = useWorkbench();
  const menuRef = useRef<HTMLDivElement>(null);
  const parsed = parsePart(part);

  useEffect(() => {
    const menu = menuRef.current!;
    // Que no se salga por la derecha ni por abajo.
    menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4))}px`;
    menu.querySelector<HTMLButtonElement>("button:enabled")?.focus();

    const onPointerDown = (event: PointerEvent) => {
      if (!menu.contains(event.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onClose);
    };
    // Se monta de nuevo en cada apertura (ver su key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderItem = (label: string, action: () => void, disabled = false) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      disabled={disabled}
      className={menuStyles.dropdownItem}
      onClick={() => {
        onClose();
        action();
      }}
    >
      {label}
    </button>
  );

  const isAlone = detachedWindow?.parts.length === 1;
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={partTitle(part)}
      className={`${menuStyles.dropdown} ${styles.partMenu}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
        else moveMenuFocus(event);
      }}
    >
      {parsed.kind === "tool"
        ? SIDE_LABELS.map(([side, label]) =>
            renderItem(
              label,
              () => dispatch({ type: "moveTool", id: parsed.id, side }),
              isMainWindow && toolSide(state, parsed.id) === side,
            ),
          )
        : !isMainWindow &&
          renderItem("Volver a la ventana principal", () =>
            dispatch({ type: "moveFile", path: parsed.path }),
          )}
      {renderItem("Abrir en otra ventana", onDetach, isAlone)}
      {parsed.kind === "file" &&
        renderItem("Cerrar", () => dispatch({ type: "closePart", part }))}
    </div>
  );
}
