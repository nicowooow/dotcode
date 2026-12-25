import { useRef } from "react";
import styles from "../../assets/css/workbench.module.css";
import type { ToolWindowSide } from "../layout/interfaces/workbench";

interface ResizeHandleProps {
  /** Lado del panel que se redimensiona. */
  side: ToolWindowSide;
  /** Cambia el alto de lo que tiene encima, en vez del ancho. */
  isRow?: boolean;
  size: number;
  min?: number;
  max?: number;
  onResize: (size: number) => void;
}

/** Separador arrastrable; con el foco puesto también responde a las flechas. */
export function ResizeHandle({
  side,
  isRow = side === "bottom",
  size,
  min = 160,
  max = 560,
  onResize,
}: ResizeHandleProps) {
  const drag = useRef<{ start: number; size: number } | null>(null);
  // A la derecha y abajo, el panel crece al mover hacia atrás.
  const direction = side === "left" ? 1 : -1;
  const resize = (value: number) =>
    onResize(Math.round(Math.min(max, Math.max(min, value))));

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Redimensionar panel"
      aria-orientation={isRow ? "horizontal" : "vertical"}
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      className={isRow ? styles.handleRow : styles.handleColumn}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { start: isRow ? event.clientY : event.clientX, size };
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        const position = isRow ? event.clientY : event.clientX;
        resize(drag.current.size + (position - drag.current.start) * direction);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(event) => {
        const [less, more] = isRow
          ? ["ArrowUp", "ArrowDown"]
          : ["ArrowLeft", "ArrowRight"];
        if (event.key !== less && event.key !== more) return;
        event.preventDefault();
        resize(size + (event.key === more ? 16 : -16) * direction);
      }}
    />
  );
}
