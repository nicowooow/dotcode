import { useState } from "react";
import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";

/** Búsqueda de texto en todos los archivos abiertos en el proyecto. */
export function SearchView() {
  const { files, openFile } = useWorkbench();
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();

  const matches = text
    ? files.flatMap((file) =>
        file.content.split("\n").flatMap((content, index) =>
          content.toLowerCase().includes(text)
            ? [{ path: file.path, line: index + 1, content: content.trim() }]
            : [],
        ),
      )
    : [];

  return (
    <div className={styles.padded}>
      <input
        autoFocus
        value={query}
        placeholder="Texto a buscar"
        aria-label="Texto a buscar en el proyecto"
        className={styles.input}
        onChange={(event) => setQuery(event.target.value)}
      />
      {text && (
        <p className={styles.note}>
          {matches.length === 1 ? "1 resultado" : `${matches.length} resultados`}
        </p>
      )}
      {matches.map((match) => (
        <button
          key={`${match.path}:${match.line}`}
          type="button"
          className={styles.stackedRow}
          onClick={() => openFile(match.path, match.line)}
        >
          <code>{match.content}</code>
          <span className={styles.note}>
            {match.path}:{match.line}
          </span>
        </button>
      ))}
    </div>
  );
}
