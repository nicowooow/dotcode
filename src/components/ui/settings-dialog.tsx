import { useEffect, useRef } from "react";
import styles from "../../assets/css/settings.module.css";
import {
  FONT_SIZE,
  clampFontSize,
  themes,
  type ISettings,
} from "../../feature/style/settings";
import { useStyle } from "../../feature/style/style-context";
import UseSvg from "../ux/use-svg";
import { ThemeImporter } from "./theme-importer";

type ToggleKey = "lineNumbers" | "wordWrap" | "animations";

const EDITOR_TOGGLES: [key: ToggleKey, label: string][] = [
  ["lineNumbers", "Mostrar números de línea"],
  ["wordWrap", "Partir las líneas largas"],
];

/** Ajustes básicos. Cada cambio se aplica y se guarda al momento. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, resetSettings, customThemes, removeTheme } = useStyle();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // showModal da el foco atrapado, el cierre con Escape y el fondo.
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const renderToggle = (key: ToggleKey, label: string) => (
    <label key={key} className={styles.option}>
      <span>{label}</span>
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(event) =>
          updateSettings({ [key]: event.target.checked } as Partial<ISettings>)
        }
      />
    </label>
  );

  const changeFontSize = (step: number) =>
    updateSettings({ fontSize: clampFontSize(settings.fontSize + step) });

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-title"
      className={styles.dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // El diálogo no tiene relleno propio: un clic directo en él es el fondo.
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className={styles.content}>
        <header className={styles.header}>
          <h2 id="settings-title">Ajustes</h2>
          <button
            type="button"
            aria-label="Cerrar ajustes"
            className={styles.close}
            onClick={onClose}
          >
            <UseSvg icon="close" titleSvg="Cerrar" className="size-3" />
          </button>
        </header>

        <fieldset className={styles.section}>
          <legend>Tema</legend>
          <div className={styles.themes}>
            {[...themes, ...customThemes].map((theme) => (
              <label key={theme.id} className={styles.theme}>
                <input
                  type="radio"
                  name="theme"
                  value={theme.id}
                  checked={settings.theme === theme.id}
                  onChange={() => updateSettings({ theme: theme.id })}
                />
                {/* data-theme pinta la muestra con los colores de ese tema. */}
                <span aria-hidden data-theme={theme.id} className={styles.sample}>
                  <span className={styles.sampleBar} />
                  <code>
                    <b>const</b> <i>hola</i> = <u>"Dot"</u>;
                  </code>
                </span>
                <span>{theme.label}</span>
              </label>
            ))}
          </div>
          {customThemes.some((theme) => theme.id === settings.theme) && (
            <button
              type="button"
              className={styles.remove}
              onClick={() => removeTheme(settings.theme)}
            >
              Quitar este tema importado
            </button>
          )}
          <ThemeImporter />
        </fieldset>

        <fieldset className={styles.section}>
          <legend>Editor</legend>
          <div className={styles.option}>
            <span id="font-size-label">Tamaño de letra</span>
            <div role="group" aria-labelledby="font-size-label" className={styles.stepper}>
              <button
                type="button"
                aria-label="Reducir letra"
                disabled={settings.fontSize <= FONT_SIZE.min}
                onClick={() => changeFontSize(-1)}
              >
                −
              </button>
              <output>{settings.fontSize} px</output>
              <button
                type="button"
                aria-label="Aumentar letra"
                disabled={settings.fontSize >= FONT_SIZE.max}
                onClick={() => changeFontSize(1)}
              >
                +
              </button>
            </div>
          </div>
          {EDITOR_TOGGLES.map(([key, label]) => renderToggle(key, label))}
        </fieldset>

        <fieldset className={styles.section}>
          <legend>Interfaz</legend>
          {renderToggle("animations", "Animar paneles y pestañas")}
        </fieldset>

        <button type="button" className={styles.reset} onClick={resetSettings}>
          Restablecer ajustes
        </button>
      </div>
    </dialog>
  );
}
