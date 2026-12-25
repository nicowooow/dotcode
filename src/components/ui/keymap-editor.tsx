import { useEffect, useState } from "react";
import styles from "../../assets/css/settings-window.module.css";
import { useStyle } from "../../feature/style/style-context";
import { keysFromEvent } from "../../feature/workbench/commands";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import type { ICommand } from "../layout/interfaces/workbench";

/** Copiar, cortar y pegar son del sistema: un atajo del IDE los anularía. */
const RESERVED = ["Ctrl+C", "Ctrl+X", "Ctrl+V"];
const MODIFIERS = ["Shift", "Control", "Alt", "AltGraph", "Meta", "Dead", "CapsLock"];

/** Lista de comandos con su atajo: clic en él y se pulsan las teclas nuevas. */
export function KeymapEditor({ commands }: { commands: ICommand[] }) {
  const { settings, updateSettings } = useStyle();
  const { commands: allCommands } = useWorkbench();
  const [recording, setRecording] = useState<string | null>(null);
  /** Teclas que ya usa otro comando, a la espera de confirmar. */
  const [conflict, setConflict] = useState<{ id: string; keys: string } | null>(null);
  const [error, setError] = useState("");

  const ownerOf = (keys: string, id: string) =>
    allCommands.find((item) => item.id !== id && item.keys === keys);

  const assign = (id: string, keys: string | null) => {
    const owner = keys !== null && ownerOf(keys, id);
    updateSettings({
      keys: { ...settings.keys, ...(owner && { [owner.id]: null }), [id]: keys },
    });
    setConflict(null);
  };

  const restore = (id: string) => {
    const keys = { ...settings.keys };
    delete keys[id];
    updateSettings({ keys });
  };

  const record = (id: string) => {
    setError("");
    setConflict(null);
    setRecording(id);
  };

  useEffect(() => {
    if (recording === null && !conflict) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (recording === null) {
        // Escape cancela el cambio pendiente, sin cerrar la ventana.
        if (event.key !== "Escape") return;
        event.stopPropagation();
        setConflict(null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (MODIFIERS.includes(event.key)) return;
      if (event.key === "Escape") {
        setRecording(null);
        return;
      }
      const keys = keysFromEvent(event);
      const isFunction = /^F\d+$/.test(event.key);
      if (!isFunction && !event.ctrlKey && !event.altKey && !event.metaKey) {
        setError("Tiene que llevar Ctrl o Alt, o ser una tecla F1 a F12.");
        return;
      }
      if (RESERVED.includes(keys)) {
        setError(`${keys} es para copiar, cortar o pegar.`);
        return;
      }
      setError("");
      setRecording(null);
      if (ownerOf(keys, recording)) setConflict({ id: recording, keys });
      else assign(recording, keys);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  const categories = [...new Set(commands.map((command) => command.category))];
  return categories.map((category) => (
    <section key={category} className={styles.group}>
      <h3>{category}</h3>
      {commands
        .filter((command) => command.category === category)
        .map(({ id, title, keys, otherKeys }) => (
          <div key={id} className={styles.row}>
            <div className={styles.rowMain}>
              <span className={styles.rowText}>
                {title}
                {otherKeys?.length ? <small>También {otherKeys.join(", ")}</small> : null}
              </span>
              {id in settings.keys && (
                <button
                  type="button"
                  className={styles.link}
                  aria-label={`Restablecer el atajo de ${title}`}
                  onClick={() => restore(id)}
                >
                  Restablecer
                </button>
              )}
              {keys && (
                <button
                  type="button"
                  className={styles.link}
                  aria-label={`Quitar el atajo de ${title}`}
                  onClick={() => assign(id, null)}
                >
                  Quitar
                </button>
              )}
              <button
                type="button"
                className={styles.keys}
                aria-label={`Atajo de ${title}: ${keys ?? "ninguno"}. Cambiar`}
                data-recording={recording === id || undefined}
                onClick={() => record(id)}
                onBlur={() => setRecording(null)}
              >
                {recording === id ? "Pulsa las teclas…" : keys ? <kbd>{keys}</kbd> : "Poner atajo"}
              </button>
            </div>
            {recording === id && error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            {conflict?.id === id && (
              <p role="alert" className={styles.conflict}>
                {conflict.keys} ya es de «{ownerOf(conflict.keys, id)?.title}».
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => assign(id, conflict.keys)}
                >
                  Usarlo aquí
                </button>
                <button type="button" className={styles.link} onClick={() => setConflict(null)}>
                  Cancelar
                </button>
              </p>
            )}
          </div>
        ))}
    </section>
  ));
}
