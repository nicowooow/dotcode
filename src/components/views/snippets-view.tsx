import { useRef, useState } from "react";
import styles from "../../assets/css/snippets.module.css";
import viewStyles from "../../assets/css/views.module.css";
import { codeToSnippets, snippetsToCode } from "../../feature/snippets/snippet-code";
import { importSnippets } from "../../feature/snippets/snippet-import";
import {
  isForLanguage,
  newSnippet,
  saveSnippet,
  setCode,
  setDraft,
  setSnippets,
  useSnippets,
  type ISnippet,
} from "../../feature/snippets/snippet-store";
import { projectSnippets } from "../../feature/project/technologies";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { languageNames, languageOf } from "../../feature/workspace/languages";
import { showNotice, useWorkspace } from "../../feature/workspace/workspace-store";
import { SnippetCodeEditor } from "../ui/snippet-code-editor";

/** Snippets: la lista, el formulario de uno o todos como código. */
export function SnippetsView() {
  const { draft, code } = useSnippets();
  if (code !== null) return <SnippetCode code={code} />;
  return draft ? <SnippetForm key={draft.id} draft={draft} /> : <SnippetList />;
}

function SnippetList() {
  const { snippets } = useSnippets();
  const { activePath, insertSnippet, commands } = useWorkbench();
  const { technologies } = useWorkspace();
  const [filter, setFilter] = useState("");
  const [showsAll, setShowsAll] = useState(false);
  const language = activePath ? languageOf(activePath)?.name : undefined;
  const createKeys = commands.find((command) => command.id === "snippets.create")?.keys;

  const text = filter.trim().toLowerCase();
  const visible = snippets.filter(
    (item) =>
      (showsAll || !activePath || isForLanguage(item, language)) &&
      `${item.prefix} ${item.name}`.toLowerCase().includes(text),
  );
  const hidden = snippets.length - visible.length;

  const provided = projectSnippets(technologies).filter(
    (item) => !activePath || isForLanguage(item, language),
  );

  const remove = (snippet: ISnippet) => {
    const before = snippets;
    setSnippets(snippets.filter((item) => item !== snippet));
    showNotice({
      text: `«${snippet.prefix}» borrado.`,
      actions: [{ label: "Deshacer", run: () => setSnippets(before) }],
    });
  };

  return (
    <div className={viewStyles.padded}>
      <div className={styles.actions}>
        <button
          type="button"
          className={viewStyles.primaryButton}
          onClick={() => setDraft(newSnippet("", language))}
        >
          Nuevo
        </button>
        <button type="button" className={viewStyles.primaryButton} onClick={importSnippets}>
          Importar…
        </button>
        <button
          type="button"
          className={viewStyles.primaryButton}
          onClick={() => setCode(snippetsToCode(snippets))}
        >
          Editar como código
        </button>
      </div>
      {snippets.length === 0 ? (
        <p className={viewStyles.note}>
          Selecciona código en el editor y pulsa {createKeys ?? "«Crear de la selección»"}: solo
          tendrás que ponerle una abreviatura. También puedes importar los de VSCode (.json,
          .code-snippets, .vsix) o JetBrains (.xml).
        </p>
      ) : (
        <>
          <input
            value={filter}
            placeholder="Filtrar snippets"
            aria-label="Filtrar snippets"
            className={viewStyles.input}
            onChange={(event) => setFilter(event.target.value)}
          />
          {activePath && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={showsAll}
                onChange={(event) => setShowsAll(event.target.checked)}
              />
              Los de todos los lenguajes
            </label>
          )}
          <ul>
            {visible.map((snippet) => (
              <li key={snippet.id} className={styles.item}>
                <button
                  type="button"
                  title={snippet.body}
                  aria-label={`Insertar ${snippet.prefix}`}
                  className={viewStyles.stackedRow}
                  onClick={() => insertSnippet(snippet.body)}
                >
                  <code>{snippet.prefix}</code>
                  <span className={viewStyles.note}>
                    {snippet.name && snippet.name !== snippet.prefix && `${snippet.name} · `}
                    {snippet.languages.join(", ") || "Todos los lenguajes"}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Editar ${snippet.prefix}`}
                  className={styles.small}
                  onClick={() => setDraft(snippet)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  aria-label={`Borrar ${snippet.prefix}`}
                  className={styles.small}
                  onClick={() => remove(snippet)}
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
          {hidden > 0 && <p className={viewStyles.note}>{hidden} ocultos por el filtro.</p>}
        </>
      )}
      {provided.length > 0 && (
        <details open className={styles.provided}>
          <summary>De las tecnologías del proyecto</summary>
          {provided.map((snippet) => (
            <button
              key={snippet.id}
              type="button"
              title={snippet.body}
              aria-label={`Insertar ${snippet.prefix}`}
              className={viewStyles.stackedRow}
              onClick={() => insertSnippet(snippet.body)}
            >
              <code>{snippet.prefix}</code>
              <span className={viewStyles.note}>
                {snippet.name} · {snippet.languages.join(", ")}
              </span>
            </button>
          ))}
        </details>
      )}
    </div>
  );
}

/** Todos los snippets en un JSON como el de VSCode. */
function SnippetCode({ code }: { code: string }) {
  const { snippets } = useSnippets();
  const [error, setError] = useState("");

  const save = () => {
    try {
      const next = codeToSnippets(code);
      const before = snippets;
      setSnippets(next);
      setCode(null);
      showNotice({
        text: next.length === 1 ? "1 snippet guardado." : `${next.length} snippets guardados.`,
        actions: [{ label: "Deshacer", run: () => setSnippets(before) }],
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <div className={styles.codePanel}>
      <SnippetCodeEditor initialText={code} onChange={setCode} onSave={save} />
      {error && (
        <p role="alert" className={viewStyles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className={viewStyles.primaryButton} onClick={save}>
          Guardar
        </button>
        <button type="button" className={styles.small} onClick={() => setCode(null)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function SnippetForm({ draft }: { draft: ISnippet }) {
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState("");
  const change = (changes: Partial<ISnippet>) => setDraft({ ...draft, ...changes });

  /** Rodea lo seleccionado con «»; sin selección, pone el texto dado. */
  const addHole = (fallback: string, usesSelection: boolean) => {
    const area = bodyRef.current!;
    const { selectionStart: start, selectionEnd: end } = area;
    const selected = usesSelection ? draft.body.slice(start, end) : "";
    if (selected.includes("\n")) {
      setError("Un hueco no puede ocupar varias líneas.");
      return;
    }
    setError("");
    const name = selected || fallback;
    const from = usesSelection ? start : end;
    change({ body: `${draft.body.slice(0, from)}«${name}»${draft.body.slice(end)}` });
    // Tras pintar: el nombre queda seleccionado, para cambiarlo.
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(from + 1, from + 1 + name.length);
    });
  };

  const save = () => {
    const prefix = draft.prefix.trim();
    if (!prefix || /\s/.test(prefix)) {
      setError("Pon una abreviatura sin espacios: es lo que escribirás para insertarlo.");
      return;
    }
    if (!draft.body.trim()) {
      setError("Falta el código.");
      return;
    }
    try {
      saveSnippet({ ...draft, prefix, name: draft.name.trim() });
      setDraft(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  // Uno importado puede tener varios lenguajes: se conservan si no se cambia.
  const language = draft.languages.join(", ");
  return (
    <form
      className={viewStyles.padded}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <label className={styles.field}>
        Abreviatura
        <input
          autoFocus
          value={draft.prefix}
          placeholder="p. ej. comp"
          className={viewStyles.input}
          onChange={(event) => change({ prefix: event.target.value })}
        />
      </label>
      <label className={styles.field}>
        Nombre (opcional)
        <input
          value={draft.name}
          className={viewStyles.input}
          onChange={(event) => change({ name: event.target.value })}
        />
      </label>
      <label className={styles.field}>
        Lenguaje
        <select
          value={language}
          className={viewStyles.input}
          onChange={(event) =>
            change({ languages: event.target.value ? [event.target.value] : [] })
          }
        >
          <option value="">Todos</option>
          {language && !languageNames.includes(language) && <option>{language}</option>}
          {languageNames.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Código
        <textarea
          ref={bodyRef}
          rows={10}
          spellCheck={false}
          value={draft.body}
          className={`${viewStyles.input} ${styles.body}`}
          onChange={(event) => change({ body: event.target.value })}
        />
      </label>
      <div className={styles.actions}>
        <button type="button" className={styles.small} onClick={() => addHole("nombre", true)}>
          Convertir en hueco
        </button>
        <button type="button" className={styles.small} onClick={() => addHole("", false)}>
          Cursor al terminar
        </button>
      </div>
      <p className={viewStyles.note}>
        Un hueco es lo que rellenas al insertarlo, saltando con Tab. Selecciona una palabra y
        conviértela; si repites el mismo nombre, se escriben a la vez.
      </p>
      {error && (
        <p role="alert" className={viewStyles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={viewStyles.primaryButton}>
          Guardar
        </button>
        <button type="button" className={styles.small} onClick={() => setDraft(null)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
