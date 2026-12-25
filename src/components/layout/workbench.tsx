import styles from "../../assets/css/workbench.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { CommandPalette } from "../ui/command-palette";
import { EditorArea } from "./editor-area";
import { StatusBar } from "./status-bar";
import { ToolSlot } from "./tool-slot";
import { ToolStripe } from "./tool-stripe";

/**
 * Distribución del IDE bajo la cabecera. Qué panel va en cada lado lo
 * decide el estado (toolSides y openTools).
 *
 *   franja | izquierda | editor | derecha | franja
 *   franja |        panel inferior        | franja
 *   ---------------- barra de estado ---------------
 */
export function Workbench() {
  const { paletteQuery } = useWorkbench();

  return (
    <main className={styles.workbench}>
      <div className={styles.body}>
        <ToolStripe side="left" />
        <div className={styles.center}>
          <div className={styles.columns}>
            <ToolSlot side="left" />
            <EditorArea />
            <ToolSlot side="right" />
          </div>
          <ToolSlot side="bottom" />
        </div>
        <ToolStripe side="right" />
      </div>
      <StatusBar />
      {paletteQuery !== null && (
        <CommandPalette key={paletteQuery} initialQuery={paletteQuery} />
      )}
    </main>
  );
}
