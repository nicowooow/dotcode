import { useRef, useState } from "react";
import styles from "../../assets/css/settings.module.css";
import { useStyle } from "../../feature/style/style-context";
import { findThemes, type IThemeOffer } from "../../feature/style/theme-import";
import { IncompleteThemeError, readThemeFiles } from "../../feature/style/theme-package";

/** Importa temas de VSCode o IntelliJ; si un paquete trae varios, da a elegir. */
export function ThemeImporter() {
  const { importTheme } = useStyle();
  const inputRef = useRef<HTMLInputElement>(null);
  const [offers, setOffers] = useState<IThemeOffer[]>([]);
  const [error, setError] = useState("");
  /** Tema al que le falta algo, por si se quiere crear de todos modos. */
  const [incomplete, setIncomplete] = useState<IThemeOffer | null>(null);

  const attempt = async (action: () => Promise<void>) => {
    setError("");
    setIncomplete(null);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const choose = async (offer: IThemeOffer) => {
    try {
      await importTheme(offer);
    } catch (reason) {
      if (reason instanceof IncompleteThemeError) setIncomplete(offer);
      throw reason;
    }
  };

  const open = (selected: File[]) =>
    attempt(async () => {
      setOffers([]);
      const found = await findThemes(await readThemeFiles(selected));
      if (found.length === 0) throw new Error("No hay ningún tema en esos archivos.");
      if (found.length === 1) await choose(found[0]);
      else setOffers(found.sort((a, b) => a.label.localeCompare(b.label)));
    });

  return (
    <div className={styles.importer}>
      <button type="button" className={styles.reset} onClick={() => inputRef.current?.click()}>
        Importar tema…
      </button>
      <span className={styles.hint}>
        De VSCode (.json, .vsix) o IntelliJ (.icls, .theme.json, .jar, .zip)
      </span>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept=".json,.jsonc,.txt,.vsix,.icls,.xml,.jar,.zip"
        onChange={(event) => {
          const selected = [...(event.target.files ?? [])];
          // Vaciarlo permite volver a elegir el mismo archivo.
          event.target.value = "";
          if (selected.length) void open(selected);
        }}
      />
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {incomplete && (
        <>
          <button
            type="button"
            className={styles.reset}
            onClick={() => void attempt(() => importTheme(incomplete, true))}
          >
            Crear con lo que hay
          </button>
          <span className={styles.hint}>
            Lo que falta se rellena con los colores de Claro u Oscuro.
          </span>
        </>
      )}
      {offers.length > 0 && (
        <div role="group" aria-label="Temas del paquete" className={styles.offers}>
          {offers.map((offer, index) => (
            <button
              key={index}
              type="button"
              onClick={() => void attempt(() => choose(offer))}
            >
              {offer.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
