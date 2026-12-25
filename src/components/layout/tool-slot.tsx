import { useEffect, useState } from "react";
import styles from "../../assets/css/workbench.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { ResizeHandle } from "../ui/resize-handle";
import type { ToolWindowSide } from "./interfaces/workbench";
import { ToolWindow } from "./tool-window";

/** Algo más que la transición de .slot, para no cortarla. */
const CLOSE_MS = 200;

/**
 * Hueco de un lado. Está siempre montado y crece o encoge al abrir y
 * cerrar, así el editor se desplaza de forma continua.
 */
export function ToolSlot({ side }: { side: ToolWindowSide }) {
  const { state, dispatch, hidden } = useWorkbench();
  const open = state.openTools[side];
  const id = open && !hidden.includes(open) ? open : null;
  const size = state.sizes[side];

  // Al cerrar, el último panel sigue visible hasta que el hueco desaparece.
  const [shown, setShown] = useState(id);
  if (id && id !== shown) setShown(id);
  useEffect(() => {
    if (id) return;
    const timer = setTimeout(() => setShown(null), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [id]);

  const visible = id ?? shown;
  return (
    <div
      inert={!id}
      data-side={side}
      className={styles.slot}
      style={{ flexBasis: id ? size : 0 }}
    >
      {visible && (
        <>
          <div className={styles.slotPanel}>
            <ToolWindow id={visible} />
          </div>
          <ResizeHandle
            side={side}
            size={size}
            min={side === "bottom" ? 90 : undefined}
            onResize={(value) => dispatch({ type: "resize", side, size: value })}
          />
        </>
      )}
    </div>
  );
}
