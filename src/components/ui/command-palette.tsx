import { useEffect, useRef, useState } from "react";
import styles from "../../assets/css/command-palette.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import UseSvg from "../ux/use-svg";
import { FileIcon } from "./file-icon";

/**
 * Buscador central: archivos y comandos juntos («Search Everywhere» de
 * JetBrains) o, si el texto empieza por «>», solo comandos (VSCode).
 */
export function CommandPalette({ initialQuery }: { initialQuery: string }) {
  const { files, commands, openFile, closePalette } = useWorkbench();
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const onlyCommands = query.startsWith(">");
  const text = query.replace(/^>/, "").trim().toLowerCase();

  const results = [
    ...(onlyCommands ? [] : files)
      .filter((file) => file.path.toLowerCase().includes(text))
      .map((file) => ({
        id: file.path,
        icon: <FileIcon path={file.path} />,
        title: file.path.split("/").pop()!,
        detail: file.path,
        keys: undefined as string | undefined,
        run: () => openFile(file.path),
      })),
    ...commands
      .filter((command) => command.run && !command.id.startsWith("nav.search"))
      .filter((command) =>
        `${command.category} ${command.title}`.toLowerCase().includes(text),
      )
      .map((command) => ({
        id: command.id,
        icon: <UseSvg icon="command" titleSvg="Comando" className="size-4" />,
        title: command.title,
        detail: command.category,
        keys: command.keys,
        run: command.run!,
      })),
  ];

  useEffect(() => {
    listRef.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  // Cerrar antes de ejecutar: el comando puede volver a abrir la paleta.
  const execute = (index: number) => {
    const result = results[index];
    if (!result) return;
    closePalette();
    result.run();
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => event.target === event.currentTarget && closePalette()}
    >
      <div role="dialog" aria-label="Buscar en todas partes" className={styles.palette}>
        <input
          autoFocus
          value={query}
          placeholder="Busca archivos y comandos. Escribe > para ver solo comandos"
          aria-label="Buscar archivos y comandos"
          className={styles.input}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") closePalette();
            else if (event.key === "Enter") execute(selected);
            else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              const total = results.length;
              if (total) setSelected((selected + step + total) % total);
            }
          }}
        />
        <div ref={listRef} role="listbox" aria-label="Resultados" className={styles.list}>
          {results.map((result, index) => (
            <div
              key={result.id}
              role="option"
              aria-selected={index === selected}
              className={styles.option}
              onMouseMove={() => index !== selected && setSelected(index)}
              onClick={() => execute(index)}
            >
              {result.icon}
              <span>{result.title}</span>
              <span className={styles.detail}>{result.detail}</span>
              {result.keys && <kbd>{result.keys}</kbd>}
            </div>
          ))}
          {results.length === 0 && (
            <p className={styles.empty}>Nada coincide con «{text}».</p>
          )}
        </div>
      </div>
    </div>
  );
}
