import styles from "../../assets/css/lateral-nav.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import UseSvg from "../ux/use-svg";

/**
 * Herramientas de la cabecera: el buscador central de VSCode y los
 * botones de ejecución de JetBrains.
 */
export function HeaderTools() {
  const { commands, runCommand } = useWorkbench();
  return (
    <>
      <button
        type="button"
        className={styles.commandCenter}
        onClick={() => runCommand("nav.searchEverywhere")}
      >
        <UseSvg icon="search" titleSvg="Buscar en todas partes" className="size-3.5" />
        <span>Buscar en ejemplo</span>
      </button>
      <div className={styles.runTools}>
        {(["run.start", "run.debug"] as const).map((id) => {
          const command = commands.find((item) => item.id === id)!;
          return (
            <button
              key={id}
              type="button"
              disabled={!command.run}
              aria-label={command.title}
              className={styles.runButton}
            >
              <UseSvg
                icon={id === "run.start" ? "play" : "bug"}
                titleSvg={`${command.title}: todavía no disponible`}
                className="size-4"
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
