import styles from "../../assets/css/workbench.module.css";
import { toolCommandId } from "../../feature/workbench/commands";
import { toolPart, windowOf } from "../../feature/workbench/layout-reducer";
import { usePartDrag } from "../../feature/workbench/part-drag";
import { toolWindows } from "../../feature/workbench/tool-windows";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useFlip } from "../ui/utils/use-flip";
import UseSvg from "../ux/use-svg";
import type { ToolWindowId, ToolWindowSide } from "./interfaces/workbench";

/**
 * Franja de iconos: la barra de actividad de VSCode con el reparto de
 * JetBrains. La izquierda lleva sus paneles arriba y los inferiores abajo.
 * Cada icono se arrastra por separado a cualquier otro sitio; el de ajustes
 * va siempre abajo del todo de su franja.
 */
export function ToolStripe({ side }: { side: "left" | "right" }) {
  const { state, commands, toggleTool, hidden } = useWorkbench();
  const { partProps } = usePartDrag();
  const stripeRef = useFlip<HTMLElement>();

  const renderGroup = (group: ToolWindowSide, ids: ToolWindowId[]) => (
    <div data-drop={group}>
      {ids.filter((id) => !hidden.includes(id)).map((id) => {
        const tool = toolWindows.find((item) => item.id === id)!;
        const keys = commands.find((item) => item.id === toolCommandId(id))?.keys;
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
              titleSvg={keys ? `${tool.title} (${keys})` : tool.title}
              className="size-5"
            />
          </button>
        );
      })}
    </div>
  );

  const ids = state.toolSides[side];
  return (
    <nav
      ref={stripeRef}
      aria-label={side === "left" ? "Paneles izquierdos e inferiores" : "Paneles derechos"}
      className={styles.stripe}
    >
      {renderGroup(side, ids.filter((id) => id !== "settings"))}
      {side === "left" && renderGroup("bottom", state.toolSides.bottom)}
      {ids.includes("settings") && renderGroup(side, ["settings"])}
    </nav>
  );
}
