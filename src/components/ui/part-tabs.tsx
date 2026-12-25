import styles from "../../assets/css/parts.module.css";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import { parsePart, partTitle } from "../../feature/workbench/layout-reducer";
import { usePartDrag } from "../../feature/workbench/part-drag";
import { toolWindows } from "../../feature/workbench/tool-windows";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { isDirty, useWorkspace } from "../../feature/workspace/workspace-store";
import type { PartId } from "../layout/interfaces/layout";
import UseSvg from "../ux/use-svg";
import { FileIcon } from "./file-icon";
import { useFlip } from "./utils/use-flip";

/** Icono de una parte: el del archivo o el del panel. */
function PartIcon({ part }: { part: PartId }) {
  const parsed = parsePart(part);
  if (parsed.kind === "file") return <FileIcon path={parsed.path} />;
  const tool = toolWindows.find((item) => item.id === parsed.id)!;
  return <UseSvg icon={tool.icon} titleSvg={tool.title} className="size-4" />;
}

/**
 * Pestañas de una ventana. Se reordenan al arrastrarlas, y se sueltan
 * fuera para abrirlas en otra ventana o encima de otra para juntarlas.
 */
export function PartTabs({
  parts,
  active,
}: {
  parts: PartId[];
  active: PartId | null;
}) {
  const { dispatch, previewPart } = useWorkbench();
  const { partProps } = usePartDrag();
  const { docs } = useWorkspace();
  const listRef = useFlip<HTMLDivElement>();
  const close = (part: PartId) => dispatch({ type: "closePart", part });

  return (
    <div ref={listRef} role="tablist" data-drop="tabs" className={styles.tabs}>
      {parts.map((part) => {
        const isActive = part === active;
        const title = partTitle(part);
        const parsed = parsePart(part);
        const isUnsaved = parsed.kind === "file" && isDirty(docs[parsed.path]);
        return (
          <div
            key={part}
            {...partProps(part)}
            role="tab"
            tabIndex={0}
            title={part.slice(5)}
            aria-label={isUnsaved ? `${title}, sin guardar` : title}
            aria-selected={isActive}
            data-unsaved={isUnsaved || undefined}
            data-preview={previewPart === part || undefined}
            className={`${tabBarStyles.tab} ${isActive ? tabBarStyles.tabActive : ""}`}
            onClick={() => dispatch({ type: "activatePart", part })}
            onKeyDown={(event) => {
              if (event.target === event.currentTarget && event.key === "Enter") {
                dispatch({ type: "activatePart", part });
              }
            }}
            // Clic central para cerrar, como en ambos IDE.
            onAuxClick={(event) => event.button === 1 && close(part)}
          >
            <PartIcon part={part} />
            <span className={tabBarStyles.tabTitle}>{title}</span>
            <button
              type="button"
              data-no-drag
              aria-label={`Cerrar ${title}`}
              className={tabBarStyles.tabAction}
              onClick={(event) => {
                event.stopPropagation();
                close(part);
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
