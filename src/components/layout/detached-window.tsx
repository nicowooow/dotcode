import styles from "../../assets/css/parts.module.css";
import { windowId } from "../../feature/window/native-window";
import { parsePart } from "../../feature/workbench/layout-reducer";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { CommandPalette } from "../ui/command-palette";
import { PartTabs } from "../ui/part-tabs";
import { WindowControls } from "../ui/window-controls";
import { FileView } from "./editor-area";
import { ToolView } from "./tool-window";

/**
 * Ventana sacada de la principal: pestañas en la barra de título, como un
 * navegador, y debajo la parte activa. Al cerrarla, sus partes vuelven.
 */
export function DetachedWindow() {
  const { detachedWindow, dispatch, paletteQuery } = useWorkbench();
  if (!detachedWindow) return null;
  const active = parsePart(detachedWindow.active);

  return (
    <div className={styles.detached}>
      <header data-tauri-drag-region data-drop-area className={styles.detachedHeader}>
        <PartTabs parts={detachedWindow.parts} active={detachedWindow.active} />
        <WindowControls
          closeLabel="Volver a la ventana principal"
          onClose={() => dispatch({ type: "dockWindow", window: windowId })}
        />
      </header>
      <main className={styles.detachedBody}>
        {active.kind === "file" ? (
          <FileView path={active.path} />
        ) : (
          <div className={styles.detachedTool}>
            <ToolView id={active.id} />
          </div>
        )}
      </main>
      {paletteQuery !== null && (
        <CommandPalette key={paletteQuery} initialQuery={paletteQuery} />
      )}
    </div>
  );
}
