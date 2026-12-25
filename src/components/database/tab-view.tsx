import { useRef, useState } from "react";
import styles from "../../assets/css/database.module.css";
import viewStyles from "../../assets/css/views.module.css";
import {
  engineOf,
  type IDbConnection,
  type IDbTable,
} from "../../feature/database/database";
import {
  COPY_FORMATS,
  PAGE_SIZE,
  canEdit,
  editStatement,
  formatResult,
  isSql,
  splitStatements,
  type CopyFormat,
  type IDbEdit,
} from "../../feature/database/database-sql";
import {
  MAX_ROWS,
  applyEdits,
  cancelRun,
  loadPage,
  runInTab,
  setTab,
  type IDbTab,
} from "../../feature/database/database-store";
import { ResizeHandle } from "../ui/resize-handle";
import { ResultGrid } from "./result-grid";
import { SqlEditor } from "./sql-editor";

interface TabProps {
  tab: IDbTab;
  connection: IDbConnection;
  tables: IDbTable[];
  isConnected: boolean;
  /** En su propia ventana hay sitio para todas las herramientas. */
  isFull: boolean;
}

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

/** Consola: editor arriba y resultado debajo. */
export function ConsoleTab({ tab, connection, tables, isConnected, isFull }: TabProps) {
  const { engine } = connection;
  const { explain } = engineOf(engine);
  const { id, text, run, result, time } = tab;
  const targetRef = useRef(() => text);
  const [height, setHeight] = useState(isFull ? 260 : 96);
  const canRun = isConnected && !run && Boolean(text.trim());
  const start = (texts: string[]) => void runInTab(id, texts.filter(Boolean));

  return (
    <>
      <div className={styles.editor} style={{ height }}>
        <SqlEditor
          label={`Consulta de ${tab.title}`}
          engine={engine}
          text={text}
          tables={tables}
          onChange={(next) => setTab(id, { text: next, toConfirm: null })}
          onRun={(target) => start([target])}
          targetRef={targetRef}
        />
      </div>
      <ResizeHandle side="left" isRow size={height} min={60} max={700} onResize={setHeight} />
      <div className={styles.bar}>
        <button
          type="button"
          disabled={!canRun}
          title="Lo seleccionado o la consulta del cursor (Ctrl+Enter)"
          className={viewStyles.primaryButton}
          onClick={() => start([targetRef.current()])}
        >
          {run ? "Ejecutando…" : "Ejecutar"}
        </button>
        {run && (
          <button type="button" className={styles.small} onClick={() => cancelRun(tab)}>
            Cancelar
          </button>
        )}
        {isFull && (
          <button
            type="button"
            disabled={!canRun}
            title="Todas las consultas de la consola, hasta que falle alguna"
            className={styles.small}
            onClick={() => start(splitStatements(engine, text).map((item) => item.text))}
          >
            Ejecutar todo
          </button>
        )}
        {isFull && explain && (
          <button
            type="button"
            disabled={!canRun}
            title="Cómo la haría la base de datos, sin hacerla"
            className={styles.small}
            onClick={() => start([`${explain} ${targetRef.current()}`])}
          >
            Explicar
          </button>
        )}
        {result && !run && (
          <span role="status" className={viewStyles.note}>
            {result.affected === null
              ? count(result.rows.length, "fila", "filas")
              : count(result.affected, "fila cambiada", "filas cambiadas")}
            {` · ${Math.round(time)} ms`}
            {result.isTruncated && ` · solo las ${MAX_ROWS} primeras`}
          </span>
        )}
        {isFull && <CopyMenu tab={tab} connection={connection} />}
      </div>
      <Messages tab={tab} />
      {result && result.columns.length > 0 && (
        <ResultGrid key={JSON.stringify(result.columns)} result={result} showsValue={isFull} />
      )}
    </>
  );
}

/** Datos de una tabla: páginas, filtro, orden y cambios. */
export function TableTab({ tab, connection, isConnected, isFull }: TabProps) {
  const [showsStructure, setShowsStructure] = useState(false);
  const [filter, setFilter] = useState(tab.view.where);
  const { engine } = connection;
  const { id, view, result, edits, run, hasMore, time } = tab;
  const table = tab.table!;
  const isRedis = engine === "redis";
  const isEditable = connection.id !== "ejemplo" && canEdit(engine, table, result);
  // Otra página no enseñaría los cambios pendientes: primero, aplicarlos o quitarlos.
  const isLocked = !isConnected || run !== null || edits.length > 0;
  const load = (changes: Partial<IDbTab["view"]>) => void loadPage(id, changes);
  const setEdits = (next: IDbEdit[]) => setTab(id, { edits: next, error: null });
  const first = view.page * PAGE_SIZE;

  return (
    <>
      <div className={styles.bar}>
        {!isRedis && !showsStructure && (
          <form
            className={styles.filter}
            onSubmit={(event) => {
              event.preventDefault();
              load({ where: filter, page: 0 });
            }}
          >
            <input
              value={filter}
              disabled={isLocked}
              placeholder={isSql(engine) ? "WHERE… p. ej. id > 10" : 'Filtro… p. ej. { "edad": 18 }'}
              aria-label="Filtrar filas"
              className={viewStyles.input}
              onChange={(event) => setFilter(event.target.value)}
            />
          </form>
        )}
        <button
          type="button"
          disabled={isLocked}
          className={styles.small}
          onClick={() => load({})}
        >
          Actualizar
        </button>
        {run && (
          <button type="button" className={styles.small} onClick={() => cancelRun(tab)}>
            Cancelar
          </button>
        )}
        {isEditable && (
          <button
            type="button"
            disabled={run !== null}
            className={styles.small}
            onClick={() =>
              setEdits([...edits, { id: crypto.randomUUID(), kind: "insert", values: {} }])
            }
          >
            Añadir fila
          </button>
        )}
        {table.columns.length > 0 && (
          <button
            type="button"
            aria-pressed={showsStructure}
            className={styles.small}
            onClick={() => setShowsStructure(!showsStructure)}
          >
            Estructura
          </button>
        )}
        {isFull && <CopyMenu tab={tab} connection={connection} />}
      </div>
      <Messages tab={tab} />
      {edits.length > 0 && result && <Pending tab={tab} connection={connection} />}
      {showsStructure ? (
        <Structure table={table} />
      ) : (
        result && (
          <ResultGrid
            key={`${view.page} ${JSON.stringify(result.columns)}`}
            result={result}
            columns={table.columns}
            order={view.order}
            onSort={isRedis || isLocked ? undefined : (order) => load({ order, page: 0 })}
            edits={edits}
            onEdit={isEditable && !run ? setEdits : undefined}
            showsValue={isFull}
          />
        )
      )}
      {result && !showsStructure && (
        <div className={styles.bar}>
          {!isRedis && (
            <button
              type="button"
              disabled={isLocked || view.page === 0}
              className={styles.small}
              onClick={() => load({ page: view.page - 1 })}
            >
              Anterior
            </button>
          )}
          <span role="status" className={viewStyles.note}>
            {result.rows.length
              ? `Filas ${first + 1} a ${first + result.rows.length} · ${Math.round(time)} ms`
              : `Sin filas · ${Math.round(time)} ms`}
          </span>
          {!isRedis && (
            <button
              type="button"
              disabled={isLocked || !hasMore}
              className={styles.small}
              onClick={() => load({ page: view.page + 1 })}
            >
              Siguiente
            </button>
          )}
          {isSql(engine) && !isEditable && connection.id !== "ejemplo" && (
            <span className={viewStyles.note}>Sin clave primaria no se puede cambiar.</span>
          )}
        </div>
      )}
    </>
  );
}

/** Cambios sin aplicar, con el SQL exacto que se enviará. */
function Pending({ tab, connection }: { tab: IDbTab; connection: IDbConnection }) {
  const { edits, result, table, run, id } = tab;
  let statements: string[] = [];
  let problem = "";
  try {
    statements = edits.map((edit) => editStatement(connection.engine, table!, result!, edit));
  } catch (reason) {
    problem = reason instanceof Error ? reason.message : String(reason);
  }
  return (
    <div className={styles.confirm}>
      <details>
        <summary>{count(edits.length, "cambio sin aplicar", "cambios sin aplicar")}: ver SQL</summary>
        <pre>{statements.join("\n")}</pre>
      </details>
      {problem && <p className={viewStyles.error}>{problem}</p>}
      <button
        type="button"
        disabled={run !== null || Boolean(problem)}
        className={viewStyles.primaryButton}
        onClick={() => void applyEdits(id)}
      >
        {run ? "Aplicando…" : "Aplicar"}
      </button>
      <button
        type="button"
        disabled={run !== null}
        className={styles.small}
        onClick={() => setTab(id, { edits: [], error: null })}
      >
        Descartar
      </button>
    </div>
  );
}

function Structure({ table }: { table: IDbTable }) {
  return (
    <div className={styles.result}>
      <table>
        <thead>
          <tr>
            {["Columna", "Tipo", "Clave", "Admite NULL", "Por defecto", "Apunta a"].map((name) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.columns.map((column) => (
            <tr key={column.name}>
              <td>{column.name}</td>
              <td>{column.type}</td>
              <td>{column.isKey ? "Primaria" : ""}</td>
              <td>{column.isNullable === undefined ? "" : column.isNullable ? "Sí" : "No"}</td>
              <td>{column.defaultValue}</td>
              <td>{column.references}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Confirmación de una consulta peligrosa y el último error. */
function Messages({ tab }: { tab: IDbTab }) {
  const { id, toConfirm, error } = tab;
  return (
    <>
      {toConfirm && (
        <div role="alert" className={styles.confirm}>
          <p>Esto borra o cambia datos de golpe y puede que no se pueda deshacer.</p>
          <button
            type="button"
            className={viewStyles.primaryButton}
            onClick={() => void runInTab(id, toConfirm, true)}
          >
            Ejecutar igualmente
          </button>
          <button
            type="button"
            className={styles.small}
            onClick={() => setTab(id, { toConfirm: null })}
          >
            Cancelar
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={`${viewStyles.error} ${styles.error}`}>
          {error}
        </p>
      )}
    </>
  );
}

/** Copia las filas cargadas al portapapeles. */
function CopyMenu({ tab, connection }: { tab: IDbTab; connection: IDbConnection }) {
  const { result, table } = tab;
  const [message, setMessage] = useState("Copiar como…");
  if (!result?.columns.length) return null;
  const formats = (Object.keys(COPY_FORMATS) as CopyFormat[]).filter(
    (format) => format !== "insert" || isSql(connection.engine),
  );
  const copy = async (format: CopyFormat) => {
    try {
      await navigator.clipboard.writeText(formatResult(result, format, connection.engine, table));
      setMessage("Copiado");
    } catch {
      setMessage("No se pudo copiar");
    }
    setTimeout(() => setMessage("Copiar como…"), 1500);
  };
  return (
    <select
      value=""
      aria-label="Copiar las filas cargadas"
      className={styles.copy}
      onChange={(event) => void copy(event.target.value as CopyFormat)}
    >
      <option value="">{message}</option>
      {formats.map((format) => (
        <option key={format} value={format}>
          {COPY_FORMATS[format]}
        </option>
      ))}
    </select>
  );
}
