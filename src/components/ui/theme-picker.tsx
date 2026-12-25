import styles from "../../assets/css/settings.module.css";
import { themes } from "../../feature/style/settings";
import { useStyle } from "../../feature/style/style-context";
import { ThemeImporter } from "./theme-importer";

/** Todos los temas, con una muestra de cada uno, y cómo importar más. */
export function ThemePicker() {
  const { settings, updateSettings, customThemes, removeTheme } = useStyle();
  return (
    <>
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
                <b>const</b> <i>ide</i> = <u>"Dot"</u>;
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
    </>
  );
}
