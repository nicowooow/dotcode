import { useEffect, useRef, useState, type CSSProperties, type WheelEvent } from "react";
import styles from "../../assets/css/lateral-nav.module.css";
import { useStyle } from "../../feature/style/style-context";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { folderName, useWorkspace } from "../../feature/workspace/workspace-store";
import UseSvg from "../ux/use-svg";

/** Cuánto hay que girar la rueda sobre el buscador para recargar, en px. */
const PULL_DISTANCE = 600;
/** Si se para antes, el gesto se anula a los tantos ms. */
const PULL_TIMEOUT_MS = 500;

/** Gesto de recarga: rueda hacia arriba, seguida, sobre un elemento. */
function usePullToReload(onReload: () => void) {
  const [progress, setProgress] = useState(0);
  const pulled = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (distance: number) => {
    pulled.current = distance;
    setProgress(Math.min(1, distance / PULL_DISTANCE));
  };
  const onWheel = (event: WheelEvent) => {
    // Ya completo: la inercia no debe recargar dos veces.
    if (pulled.current >= PULL_DISTANCE) return;
    clearTimeout(timer.current);
    update(Math.max(0, pulled.current - event.deltaY));
    if (pulled.current >= PULL_DISTANCE) onReload();
    else timer.current = setTimeout(() => update(0), PULL_TIMEOUT_MS);
  };
  return { progress, onWheel };
}

/**
 * Herramientas de la cabecera: el buscador central de VSCode y los
 * botones de ejecución de JetBrains.
 */
export function HeaderTools() {
  const { commands, runCommand } = useWorkbench();
  const { root } = useWorkspace();
  const { settings } = useStyle();
  const { progress, onWheel } = usePullToReload(() => runCommand("view.reload"));
  return (
    <>
      <button
        type="button"
        className={styles.commandCenter}
        style={{ "--pull": progress } as CSSProperties}
        onWheel={settings.wheelReload ? onWheel : undefined}
        onClick={() => runCommand("nav.searchEverywhere")}
      >
        <UseSvg icon="search" titleSvg="Buscar en todas partes" className="size-3.5" />
        <span>
          {progress > 0 ? "Sigue girando para recargar" : `Buscar en ${folderName(root)}`}
        </span>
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
              className={`${styles.runButton} btn-svg`}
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
