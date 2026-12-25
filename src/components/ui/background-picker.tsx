import { useRef, useState } from "react";
import styles from "../../assets/css/settings.module.css";
import { saveBackgroundImage } from "../../feature/style/background";
import { useStyle } from "../../feature/style/style-context";

/** Botón para elegir la imagen de fondo; la copia dentro de DotCode. */
export function BackgroundPicker() {
  const { settings, updateSettings } = useStyle();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  const choose = async (file: File) => {
    setError("");
    try {
      const backgroundImage = await saveBackgroundImage(file, settings.backgroundImage);
      updateSettings({ background: true, backgroundImage });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <>
      <button type="button" className={styles.reset} onClick={() => inputRef.current?.click()}>
        {settings.backgroundImage ? "Cambiar imagen…" : "Elegir imagen…"}
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void choose(file);
        }}
      />
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
