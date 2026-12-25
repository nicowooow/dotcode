import type { ComponentType } from "react";
import styles from "../../assets/css/workbench.module.css";
import { toolPart } from "../../feature/workbench/layout-reducer";
import { usePartDrag } from "../../feature/workbench/part-drag";
import { toolWindows } from "../../feature/workbench/tool-windows";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import UseSvg from "../ux/use-svg";
import { DatabaseView } from "../views/database-view";
import { DocsView } from "../views/docs-view";
import { ExplorerView } from "../views/explorer-view";
import { GitView } from "../views/git-view";
import { OutlineView } from "../views/outline-view";
import { ProblemsView } from "../views/problems-view";
import { SearchView } from "../views/search-view";
import { SettingsView } from "../views/settings-view";
import { SnippetsView } from "../views/snippets-view";
import { TerminalView } from "../views/terminal-view";
import type { ToolWindowId } from "./interfaces/workbench";

/** Contenido de cada ventana de herramientas. */
const TOOL_VIEWS: Record<ToolWindowId, ComponentType> = {
  explorer: ExplorerView,
  search: SearchView,
  git: GitView,
  outline: OutlineView,
  database: DatabaseView,
  docs: DocsView,
  terminal: TerminalView,
  problems: ProblemsView,
  settings: SettingsView,
  snippets: SnippetsView,
};

/** Contenido de un panel, sin marco. Sirve para cualquier ventana. */
export function ToolView({ id }: { id: ToolWindowId }) {
  const View = TOOL_VIEWS[id];
  return <View />;
}

/**
 * Marco de los paneles acoplados. La cabecera se arrastra para mover el
 * panel de lado o sacarlo a otra ventana.
 */
export function ToolWindow({ id }: { id: ToolWindowId }) {
  const { toggleTool, previewPart } = useWorkbench();
  const { title } = toolWindows.find((tool) => tool.id === id)!;
  const { partProps, openMenu } = usePartDrag();
  const part = toolPart(id);

  return (
    <section
      aria-label={title}
      data-preview={previewPart === part || undefined}
      className={styles.toolWindow}
    >
      <header {...partProps(part)} className={styles.toolHeader}>
        <h2>{title}</h2>
        <button
          type="button"
          data-no-drag
          aria-label={`Mover ${title}`}
          aria-haspopup="menu"
          className={styles.iconButton}
          onClick={(event) => openMenu(event, part)}
        >
          <UseSvg icon="more" titleSvg="Mover o sacar a otra ventana" className="size-4" />
        </button>
        <button
          type="button"
          data-no-drag
          aria-label={`Ocultar ${title}`}
          className={styles.iconButton}
          onClick={() => toggleTool(id)}
        >
          <UseSvg icon="minus" titleSvg="Ocultar" className="size-3" />
        </button>
      </header>
      <div className={styles.toolBody}>
        <ToolView id={id} />
      </div>
    </section>
  );
}
