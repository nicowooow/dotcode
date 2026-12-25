import { sampleProblems } from "../../assets/data/sample-workspace";
import styles from "../../assets/css/workbench.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import UseSvg from "../ux/use-svg";

/** Barra de estado: rama y problemas a la izquierda, archivo a la derecha. */
export function StatusBar() {
  const { state, activeFile, runCommand } = useWorkbench();
  const count = (severity: string) =>
    sampleProblems.filter((problem) => problem.severity === severity).length;

  return (
    <footer className={styles.statusBar}>
      <button type="button" onClick={() => runCommand("view.git")}>
        <UseSvg icon="branch" titleSvg="Rama" className="size-3.5" />
        main
      </button>
      <button type="button" onClick={() => runCommand("view.problems")}>
        <UseSvg icon="error" titleSvg="Errores" className="size-3.5" />
        {count("error")}
        <UseSvg icon="warning" titleSvg="Avisos" className="size-3.5" />
        {count("warning")}
      </button>
      {activeFile && (
        <div className={styles.statusFile}>
          <span>Línea {state.cursorLines[activeFile.path] ?? 1}</span>
          <span>UTF-8</span>
          <span>{activeFile.language}</span>
        </div>
      )}
    </footer>
  );
}
