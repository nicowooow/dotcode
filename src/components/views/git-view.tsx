import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useWorkspace } from "../../feature/workspace/workspace-store";
import { FileIcon } from "../ui/file-icon";

/** Cambios pendientes. El commit queda desactivado hasta tener backend. */
export function GitView() {
  const { files, openFile } = useWorkbench();
  const { root } = useWorkspace();
  const changes = files.filter((file) => file.status);

  if (root !== null) {
    return <p className={styles.emptyNote}>Git todavía no está conectado.</p>;
  }
  return (
    <div className={styles.padded}>
      <textarea
        rows={3}
        placeholder="Mensaje del commit"
        aria-label="Mensaje del commit"
        className={styles.input}
      />
      <button
        type="button"
        disabled
        title="Disponible cuando se conecte git"
        className={styles.primaryButton}
      >
        Hacer commit
      </button>
      <p className={styles.note}>Cambios ({changes.length})</p>
      {changes.map((file) => (
        <button
          key={file.path}
          type="button"
          data-status={file.status}
          className={styles.row}
          onClick={() => openFile(file.path)}
        >
          <FileIcon path={file.path} />
          <span className={styles.rowTitle}>{file.path}</span>
          <span className={styles.badge}>{file.status}</span>
        </button>
      ))}
    </div>
  );
}
