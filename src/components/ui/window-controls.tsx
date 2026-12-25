import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import lateralNavStyles from "../../assets/css/lateral-nav.module.css";
import { useOs } from "../../feature/window/os-context";
import UseSvg from "../ux/use-svg";

type ControlKind = "minimize" | "maximize" | "close";

interface WindowControl {
  kind: ControlKind;
  action: () => void;
  label: string;
  glyph: string;
  /** Clase del semaforo en macOS. */
  macClassName: string;
  /** Clase de orden; en macOS el CSS reordena a cerrar/min/max. */
  orderClassName: string;
  /** Icono para Windows/Linux. */
  icon: string;
}

interface WindowControlsProps {
  /** Falso en un dialogo: no sale en la barra de tareas. */
  canMinimize?: boolean;
  closeLabel?: string;
  /** Sustituye al cierre normal de la ventana. */
  onClose?: () => void;
}

const run = (action: () => Promise<void>) => () => {
  try {
    action().catch(console.error);
  } catch (error) {
    console.error(error); // fuera de Tauri no hay ventana nativa
  }
};

/**
 * Botones de ventana segun el SO (ver OsProvider en feature/window/os-context):
 * - macOS: semaforos a la izquierda. El contenedor lleva .windowControlsMac,
 *   que por CSS va primero (order: -1) y reordena los botones a
 *   cerrar -> minimizar -> maximizar.
 * - Windows/Linux: botones rectangulares a la derecha, en fila
 *   minimizar -> maximizar -> cerrar (orden DOM, flex row).
 * Nota: row-reverse puro no serviria, porque el orden de Windows
 * no es el inverso del de macOS (inverso de cerrar/min/max seria
 * max/min/cerrar, y Windows es min/max/cerrar).
 */
export function WindowControls({
  canMinimize = true,
  closeLabel = "close window",
  onClose,
}: WindowControlsProps) {
  const isMac = useOs() === "macos";
  const [isFullSize, setIsFullSize] = useState<boolean>(false);

  useEffect(() => {
    const checkWindowState = () => {
      const margin = 15;
      const widthFull = window.outerWidth >= window.screen.availWidth - margin;
      const heightFull =
        window.outerHeight >= window.screen.availHeight - margin;
      setIsFullSize(widthFull && heightFull);
    };
    checkWindowState();
    window.addEventListener("resize", checkWindowState);
    return () => window.removeEventListener("resize", checkWindowState);
  }, []);

  const controls: WindowControl[] = [
    {
      kind: "minimize",
      action: run(() => getCurrentWindow().minimize()),
      label: "minimize",
      glyph: "–",
      macClassName: lateralNavStyles.macMinimize,
      orderClassName: lateralNavStyles.controlMinimize,
      icon: "minus",
    },
    {
      kind: "maximize",
      action: run(() => getCurrentWindow().toggleMaximize()),
      label: "maximize",
      glyph: "+",
      macClassName: lateralNavStyles.macMaximize,
      orderClassName: lateralNavStyles.controlMaximize,
      icon: isFullSize ? "minimize" : "maximize",
    },
    {
      kind: "close",
      action: onClose ?? run(() => getCurrentWindow().close()),
      label: closeLabel,
      glyph: "×",
      macClassName: lateralNavStyles.macClose,
      orderClassName: lateralNavStyles.controlClose,
      icon: "close",
    },
  ];

  return (
    <div
      className={
        lateralNavStyles.windowControls +
        (isMac
          ? ` ${lateralNavStyles.windowControlsMac} ${lateralNavStyles.macWindowControls}`
          : "")
      }
    >
      {controls.filter(({ kind }) => canMinimize || kind !== "minimize").map((control) => (
        <button
          key={control.kind}
          type="button"
          title={isMac ? control.label : undefined}
          aria-label={control.label}
          onClick={control.action}
          className={
            (isMac
              ? `${lateralNavStyles.macControlButton} ${control.macClassName}`
              : `${lateralNavStyles.windowControlButton} btn-svg ${
                  control.kind === "close" ? lateralNavStyles.windowControlClose : ""
                }`) + ` ${control.orderClassName}`
          }
        >
          {isMac ? (
            <span className={lateralNavStyles.macControlGlyph}>{control.glyph}</span>
          ) : (
            <UseSvg icon={control.icon} titleSvg={control.label} className="size-2" />
          )}
        </button>
      ))}
    </div>
  );
}
