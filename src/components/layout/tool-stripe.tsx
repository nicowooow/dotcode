import styles from "../../assets/css/workbench.module.css";
import { toolPart, windowOf } from "../../feature/workbench/layout-reducer";
import { usePartDrag } from "../../feature/workbench/part-drag";
import { toolWindows } from "../../feature/workbench/tool-windows";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useFlip } from "../ui/utils/use-flip";
import UseSvg from "../ux/use-svg";
import type { ToolWindowSide } from "./interfaces/workbench";

/**
 * Franja de iconos: la barra de actividad de VSCode con el reparto de
 * JetBrains. La izquierda lleva sus paneles arriba y los inferiores abajo.
 * Cada icono se arrastra por separado a cualquier otro sitio; el de ajustes,
 * abajo del todo, es fijo.
 */
export function ToolStripe({ side }: { side: "left" | "right" }) {
  const { state, toggleTool, runCommand } = useWorkbench();
  const { partProps } = usePartDrag();
  const stripeRef = useFlip<HTMLElement>();

  const renderGroup = (group: ToolWindowSide) => (
    <div data-drop={group}>
      {state.toolSides[group].map((id) => {
        const tool = toolWindows.find((item) => item.id === id)!;
        const isDetached = Boolean(windowOf(state, toolPart(id)));
        return (
          <button
            key={id}
            {...partProps(toolPart(id))}
            type="button"
            aria-pressed={state.openTools[group] === id}
            aria-label={isDetached ? `${tool.title} (en otra ventana)` : tool.title}
            data-detached={isDetached || undefined}
            className={styles.stripeButton}
            onClick={() => toggleTool(id)}
          >
            <UseSvg
              icon={tool.icon}
              titleSvg={`${tool.title} (${tool.keys})`}
              className="size-5"
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <nav
      ref={stripeRef}
      aria-label={side === "left" ? "Paneles izquierdos e inferiores" : "Paneles derechos"}
      className={styles.stripe}
    >
      {renderGroup(side)}
      {side === "left" && (
        <>
          {renderGroup("bottom")}
          <button
            type="button"
            aria-label="Ajustes"
            aria-haspopup="dialog"
            className={`${styles.stripeButton} ${styles.settingsButton}`}
            onClick={() => runCommand("file.settings")}
          >
            <UseSvg icon="settings" titleSvg="Ajustes (Ctrl+,)" className="size-5" />
          </button>
        </>
      )}
    </nav>
  );
}
