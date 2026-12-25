import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useWorkspace } from "../../feature/workspace/workspace-store";

const DECLARATION =
  /^\s*(?:export\s+)?(?:async\s+)?(function|class|interface|type|const)\s+([\w$]+)/;

/** Estructura del archivo activo: declaraciones con salto a su línea. */
export function OutlineView() {
  const { state, activePath, openFile } = useWorkbench();
  const { docs } = useWorkspace();
  const cursorLine = activePath && state.cursorLines[activePath];
  const text = activePath ? docs[activePath]?.text : undefined;
  const symbols = (text?.split("\n") ?? []).flatMap((line, index) => {
    const match = DECLARATION.exec(line);
    return match ? [{ kind: match[1], name: match[2], line: index + 1 }] : [];
  });

  if (!activePath || symbols.length === 0) {
    return <p className={styles.emptyNote}>No hay declaraciones en este archivo.</p>;
  }
  return symbols.map((symbol) => (
    <button
      key={symbol.line}
      type="button"
      aria-current={symbol.line === cursorLine || undefined}
      className={styles.row}
      onClick={() => openFile(activePath, symbol.line)}
    >
      <span className={styles.rowTitle}>{symbol.name}</span>
      <span className={styles.note}>{symbol.kind}</span>
    </button>
  ));
}
