import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";

const DECLARATION =
  /^\s*(?:export\s+)?(?:async\s+)?(function|class|interface|type|const)\s+([\w$]+)/;

/** Estructura del archivo activo: declaraciones con salto a su línea. */
export function OutlineView() {
  const { state, activeFile, openFile } = useWorkbench();
  const cursorLine = activeFile && state.cursorLines[activeFile.path];
  const symbols = (activeFile?.content.split("\n") ?? []).flatMap((text, index) => {
    const match = DECLARATION.exec(text);
    return match ? [{ kind: match[1], name: match[2], line: index + 1 }] : [];
  });

  if (!activeFile || symbols.length === 0) {
    return <p className={styles.emptyNote}>No hay declaraciones en este archivo.</p>;
  }
  return symbols.map((symbol) => (
    <button
      key={symbol.line}
      type="button"
      aria-current={symbol.line === cursorLine || undefined}
      className={styles.row}
      onClick={() => openFile(activeFile.path, symbol.line)}
    >
      <span className={styles.rowTitle}>{symbol.name}</span>
      <span className={styles.note}>{symbol.kind}</span>
    </button>
  ));
}
