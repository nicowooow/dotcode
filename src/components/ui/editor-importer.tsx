import { useRef, useState } from "react";
import styles from "../../assets/css/settings.module.css";
import { readEditorConfig, type IEditorImport } from "../../feature/import/editor-import";
import { useStyle } from "../../feature/style/style-context";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { BackgroundPicker } from "./background-picker";

/** Trae atajos, letra, fondo y demás ajustes de VSCode o JetBrains. */
export function EditorImporter() {
  const { settings, updateSettings } = useStyle();
  const { commands } = useWorkbench();
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<IEditorImport | null>(null);
  const [error, setError] = useState("");
  const changedKeys = Object.keys(settings.keys).length;

  const open = async (files: File[]) => {
    setError("");
    setResult(null);
    try {
      const imported = await readEditorConfig(files, commands, settings.keys);
      updateSettings(imported.changes);
      setResult(imported);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <div className={styles.importer}>
      <button type="button" className={styles.reset} onClick={() => inputRef.current?.click()}>
        Importar ajustes y atajos…
      </button>
      {changedKeys > 0 && (
        <button type="button" className={styles.reset} onClick={() => updateSettings({ keys: {} })}>
          Volver a los atajos de DotCode ({changedKeys})
        </button>
      )}
      <p className={styles.hint}>
        VSCode, Cursor o Windsurf: elige a la vez settings.json y keybindings.json, en
        %APPDATA%\Code\User (o la carpeta de ese editor). JetBrains: los .xml de keymaps y
        options\editor-font.xml, en %APPDATA%\JetBrains.
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept=".json,.jsonc,.xml"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Vaciarlo permite volver a elegir el mismo archivo.
          event.target.value = "";
          if (files.length) void open(files);
        }}
      />
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {result && (
        <div role="status" className={styles.report}>
          <p>{result.applied.length ? "Importado:" : "No había nada que cambiar."}</p>
          <ul>
            {result.applied.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
          {result.skipped.length > 0 && (
            <>
              <p>No se ha importado:</p>
              <ul>
                {result.skipped.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </>
          )}
          {result.backgroundImage && (
            <>
              <p>Falta la imagen de fondo: elige {result.backgroundImage}.</p>
              <BackgroundPicker />
            </>
          )}
        </div>
      )}
    </div>
  );
}
