import styles from "../../assets/css/views.module.css";

/** Hueco de la terminal, hasta conectarla a una consola real desde Rust. */
export function TerminalView() {
  return (
    <div className={styles.terminal}>
      <p>
        <span className={styles.prompt}>ejemplo ❯</span>{" "}
        <span className={styles.terminalCursor} />
      </p>
      <p className={styles.note}>La terminal aún no está conectada al sistema.</p>
    </div>
  );
}
