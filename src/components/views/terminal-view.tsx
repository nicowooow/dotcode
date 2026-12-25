import styles from "../../assets/css/views.module.css";
import { folderName, useWorkspace } from "../../feature/workspace/workspace-store";

/** Hueco de la terminal, hasta conectarla a una consola real desde Rust. */
export function TerminalView() {
  const { root } = useWorkspace();
  return (
    <div className={styles.terminal}>
      <p>
        <span className={styles.prompt}>{folderName(root)} ❯</span>{" "}
        <span className={styles.terminalCursor} />
      </p>
      <p className={styles.note}>La terminal aún no está conectada al sistema.</p>
    </div>
  );
}
