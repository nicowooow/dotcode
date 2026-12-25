import { sampleProblems } from "../../assets/data/sample-workspace";
import styles from "../../assets/css/workbench.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { languageOf } from "../../feature/workspace/languages";
import { useWorkspace } from "../../feature/workspace/workspace-store";
import UseSvg from "../ux/use-svg";

/** Barra de estado: rama y problemas a la izquierda, archivo a la derecha. */
export function StatusBar() {
  const { state, activePath, runCommand } = useWorkbench();
  const { root, docs } = useWorkspace();
  const document = activePath ? docs[activePath] : undefined;
  // Git y los problemas aún no salen de la carpeta abierta.
  const problems = root === null ? sampleProblems : [];
  const count = (severity: string) =>
    problems.filter((problem) => problem.severity === severity).length;

  return (
    <footer className={styles.statusBar}>
      {root === null && (
        <button type="button" onClick={() => runCommand("view.git")}>
          <UseSvg icon="branch" titleSvg="Rama" className="size-3.5" />
          main
        </button>
      )}
      <button type="button" onClick={() => runCommand("view.problems")}>
        <UseSvg icon="error" titleSvg="Errores" className="size-3.5" />
        {count("error")}
        <UseSvg icon="warning" titleSvg="Avisos" className="size-3.5" />
        {count("warning")}
      </button>
      {activePath && document && (
        <div className={styles.statusFile}>
          <span>Línea {state.cursorLines[activePath] ?? 1}</span>
          <span>{document.eol === "\n" ? "LF" : "CRLF"}</span>
          <span>UTF-8</span>
          <span>{languageOf(activePath)?.name ?? "Texto"}</span>
        </div>
      )}
    </footer>
  );
}
