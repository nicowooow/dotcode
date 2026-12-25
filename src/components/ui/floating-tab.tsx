import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import type { WebviewRect } from "./interfaces/generic-tab";

interface FloatingTabProps {
  title: string;
  /** Rectángulo lógico en la ventana (origen en la esquina de la ventana). */
  rect: WebviewRect;
  /** Alto reservado arriba (nav + tira); el marco cuelga del área principal. */
  topOffset: number;
  onRectChange: (rect: WebviewRect) => void;
  onReattach: () => void;
  onClose: () => void;
}

interface DragSession {
  mode: "move" | "resize";
  startX: number;
  startY: number;
  rect: WebviewRect;
}

/**
 * Marco visible de una pestaña flotante: cabecera para arrastrarla
 * y franja inferior para redimensionarla. El cuerpo lo cubre la
 * webview nativa, que GenericTab posiciona con el mismo rect
 * (debajo de la cabecera y sin la franja de redimension).
 */
export function FloatingTab({
  title,
  rect,
  topOffset,
  onRectChange,
  onReattach,
  onClose,
}: FloatingTabProps) {
  const session = useRef<DragSession | null>(null);

  const startDrag =
    (mode: DragSession["mode"]) =>
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // Los botones de la cabecera no inician arrastre.
      if ((event.target as HTMLElement).closest("button")) return;
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* sin captura el arrastre sigue con los handlers del elemento */
      }
      session.current = {
        mode,
        startX: event.clientX,
        startY: event.clientY,
        rect,
      };
    };

  const continueDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = session.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.mode === "move") {
      onRectChange({ ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy });
    } else {
      onRectChange({
        ...drag.rect,
        w: Math.max(280, drag.rect.w + dx),
        h: Math.max(200, drag.rect.h + dy),
      });
    }
  };

  const endDrag = () => {
    session.current = null;
  };

  return (
    <div
      className={tabBarStyles.floatingFrame}
      style={{
        left: rect.x,
        top: rect.y - topOffset,
        width: rect.w,
        height: rect.h,
      }}
    >
      <div
        className={tabBarStyles.floatHeader}
        onPointerDown={startDrag("move")}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className={tabBarStyles.floatTitle} title={title}>
          {title}
        </span>
        <button type="button" className={tabBarStyles.floatAction} onClick={onReattach}>
          Agrupar
        </button>
        <button type="button" className={tabBarStyles.floatAction} onClick={onClose}>
          ×
        </button>
      </div>
      <div
        className={tabBarStyles.floatGripZone}
        onPointerDown={startDrag("resize")}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className={tabBarStyles.floatGrip} />
      </div>
    </div>
  );
}
