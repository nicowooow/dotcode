import { useState } from "react";
import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";

/** Documentación de todos los comandos, generada desde su registro. */
export function DocsView() {
  const { commands } = useWorkbench();
  const [filter, setFilter] = useState("");
  const text = filter.trim().toLowerCase();

  const visible = commands.filter((command) =>
    `${command.title} ${command.description} ${command.keys ?? ""}`
      .toLowerCase()
      .includes(text),
  );
  const categories = [...new Set(visible.map((command) => command.category))];

  return (
    <div className={styles.padded}>
      <input
        value={filter}
        placeholder="Filtrar comandos"
        aria-label="Filtrar comandos"
        className={styles.input}
        onChange={(event) => setFilter(event.target.value)}
      />
      {visible.length === 0 && <p className={styles.note}>Ningún comando coincide.</p>}
      {categories.map((category) => (
        <section key={category}>
          <h3 className={styles.docsCategory}>{category}</h3>
          {visible
            .filter((command) => command.category === category)
            .map((command) => (
              <button
                key={command.id}
                type="button"
                disabled={!command.run}
                className={styles.docsCommand}
                onClick={command.run}
              >
                <span className={styles.docsTitle}>
                  <span>{command.title}</span>
                  {command.keys && <kbd>{command.keys}</kbd>}
                </span>
                <span className={styles.note}>
                  {command.description}
                  {!command.run && " Todavía no disponible."}
                </span>
              </button>
            ))}
        </section>
      ))}
    </div>
  );
}
