import { sampleProblems } from "../../assets/data/sample-workspace";
import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useWorkspace } from "../../feature/workspace/workspace-store";
import UseSvg from "../ux/use-svg";

/** Errores y avisos del proyecto, con salto a su línea. */
export function ProblemsView() {
  const { openFile } = useWorkbench();
  const { root } = useWorkspace();
  if (root !== null) {
    return <p className={styles.emptyNote}>Todavía no se analiza el código.</p>;
  }
  return sampleProblems.map((problem) => (
    <button
      key={`${problem.path}:${problem.line}`}
      type="button"
      className={styles.row}
      onClick={() => openFile(problem.path, problem.line)}
    >
      <UseSvg
        icon={problem.severity}
        titleSvg={problem.severity === "error" ? "Error" : "Aviso"}
        className={"size-4 " + styles[problem.severity]}
      />
      <span className={styles.rowTitle}>{problem.message}</span>
      <span className={styles.note}>
        {problem.path}:{problem.line}
      </span>
    </button>
  ));
}
