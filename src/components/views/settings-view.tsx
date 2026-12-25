import styles from "../../assets/css/settings.module.css";
import {
  FONT_SIZE,
  TAB_SIZES,
  clampFontSize,
  type ISettings,
} from "../../feature/style/settings";
import {
  BACKGROUND_SIZES,
  toggleTitle,
  type ToggleKey,
} from "../../feature/style/settings-schema";
import { useStyle } from "../../feature/style/style-context";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { BackgroundPicker } from "../ui/background-picker";
import { EditorImporter } from "../ui/editor-importer";
import { ThemePicker } from "../ui/theme-picker";

const EDITOR_TOGGLES: ToggleKey[] = [
  "lineNumbers",
  "wordWrap",
  "fontLigatures",
];

/** Ajustes básicos. Cada cambio se aplica y se guarda al momento. */
export function SettingsView() {
  const { settings, updateSettings, resetSettings } = useStyle();
  const { runCommand } = useWorkbench();

  const renderToggle = (key: ToggleKey) => (
    <label key={key} className={styles.option}>
      <span>{toggleTitle(key)}</span>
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
    <div className={styles.content}>
      <button
        type="button"
        className={styles.reset}
        onClick={() => runCommand("file.advancedSettings")}
      >
        Ajustes avanzados…
      </button>
      <fieldset className={styles.section}>
        <legend>Tema</legend>
        <ThemePicker />
      </fieldset>

      <fieldset className={styles.section}>
        <legend>Editor</legend>
        <div className={styles.option}>
          <span id="font-size-label">Tamaño de letra</span>
          <div
            role="group"
            aria-labelledby="font-size-label"
            className={styles.stepper}
          >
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
        <label className={styles.option}>
          <span>Letra</span>
          <input
            value={settings.fontFamily}
            placeholder="La de DotCode"
            onChange={(event) =>
              updateSettings({ fontFamily: event.target.value })
            }
          />
        </label>
        <label className={styles.option}>
          <span>Tabulación</span>
          <select
            value={settings.tabSize}
            onChange={(event) =>
              updateSettings({ tabSize: Number(event.target.value) })
            }
          >
            {TAB_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} espacios
              </option>
            ))}
          </select>
        </label>
        {EDITOR_TOGGLES.map(renderToggle)}
      </fieldset>

      <fieldset className={styles.section}>
        <legend>Imagen de fondo</legend>
        {settings.backgroundImage && (
          <>
            {renderToggle("background")}
            <label className={styles.option}>
              <span>Intensidad</span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={settings.backgroundOpacity}
                onChange={(event) =>
                  updateSettings({
                    backgroundOpacity: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className={styles.option}>
              <span>Tamaño</span>
              <select
                value={settings.backgroundSize}
                onChange={(event) =>
                  updateSettings({ backgroundSize: event.target.value })
                }
              >
                {BACKGROUND_SIZES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
                {/* Uno importado puede no ser de la lista. */}
                {!BACKGROUND_SIZES.some(
                  ([value]) => value === settings.backgroundSize,
                ) && <option>{settings.backgroundSize}</option>}
              </select>
            </label>
          </>
        )}
        <BackgroundPicker />
      </fieldset>

      <fieldset className={styles.section}>
        <legend>Traer de otro editor</legend>
        <EditorImporter />
      </fieldset>

      <fieldset className={styles.section}>
        <legend>Interfaz</legend>
        {renderToggle("animations")}
      </fieldset>

      <button type="button" className={styles.reset} onClick={resetSettings}>
        Restablecer ajustes
      </button>
    </div>
  );
}
