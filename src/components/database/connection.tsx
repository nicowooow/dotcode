import { useState } from "react";
import styles from "../../assets/css/database.module.css";
import viewStyles from "../../assets/css/views.module.css";
import {
  connectionTitle,
  engineOf,
  type IDbConnection,
  type IDbTable,
} from "../../feature/database/database";
import {
  connect,
  disconnect,
  needsPassword,
  newConsole,
  openTable,
  refreshTables,
  removeConnection,
  showConsole,
  useDatabase,
} from "../../feature/database/database-store";
import UseSvg from "../ux/use-svg";

const STATUS = { connecting: "Conectando…", connected: "Conectada", failed: "Ha fallado" };

/** Una conexión y, si está abierta, sus tablas. */
export function Connection({ connection, onEdit }: { connection: IDbConnection; onEdit?: () => void }) {
  const { sessions, tabs, activeTab } = useDatabase();
  const [asksPassword, setAsksPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [isRemoving, setIsRemoving] = useState(false);
  const [filter, setFilter] = useState("");
  const { id, engine } = connection;
  const session = sessions[id];
  const title = connectionTitle(connection);
  const isActive = tabs.find((tab) => tab.id === activeTab)?.connection === id;
  const isConnected = session?.status === "connected";

  const open = () => {
    if (isConnected) showConsole(id);
    else if (needsPassword(connection)) setAsksPassword(true);
    else void connect(connection);
  };
  const tables = session?.tables ?? [];
  const visible = tables.filter(({ schema, name }) =>
    `${schema ?? ""}.${name}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <li>
      <div className={styles.connection} data-active={isActive || undefined}>
        <button
          type="button"
          disabled={session?.status === "connecting"}
          title={isConnected ? "Ver su consola" : "Conectar"}
          className={styles.connectionName}
          onClick={open}
        >
          <span aria-hidden data-status={session?.status} className={styles.dot} />
          <span className={styles.ellipsis}>
            {title}
            <small>
              {engineOf(engine).label} · {session ? STATUS[session.status] : "Sin conectar"}
            </small>
          </span>
        </button>
        {isConnected && (
          <>
            <button type="button" className={styles.small} onClick={() => newConsole(id)}>
              Consola
            </button>
            <button
              type="button"
              className={styles.small}
              onClick={() => void refreshTables(id)}
            >
              Actualizar
            </button>
          </>
        )}
        {session && session.status !== "failed" ? (
          <button type="button" className={styles.small} onClick={() => void disconnect(id)}>
            {isConnected ? "Desconectar" : "Cancelar"}
          </button>
        ) : (
          onEdit && (
            <>
              <button type="button" className={styles.small} onClick={onEdit}>
                Editar
              </button>
              <button
                type="button"
                aria-label={`Borrar la conexión ${title}`}
                className={styles.small}
                onBlur={() => setIsRemoving(false)}
                onClick={() => (isRemoving ? void removeConnection(id) : setIsRemoving(true))}
              >
                {isRemoving ? "¿Seguro?" : "Borrar"}
              </button>
            </>
          )
        )}
      </div>
      {asksPassword && !isConnected && (
        <form
          className={styles.password}
          onSubmit={(event) => {
            event.preventDefault();
            setAsksPassword(false);
            setPassword("");
            void connect(connection, password);
          }}
        >
          <input
            autoFocus
            type="password"
            autoComplete="off"
            value={password}
            placeholder={`Contraseña de ${connection.user}`}
            aria-label={`Contraseña de ${connection.user}`}
            className={viewStyles.input}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button type="submit" className={viewStyles.primaryButton}>
            Conectar
          </button>
        </form>
      )}
      {session?.error && (
        <p role="alert" className={viewStyles.error}>
          {session.error}
        </p>
      )}
      {isConnected && (
        <div className={styles.tables}>
          {tables.length > 10 && (
            <input
              value={filter}
              placeholder="Filtrar"
              aria-label={`Filtrar ${title}`}
              className={viewStyles.input}
              onChange={(event) => setFilter(event.target.value)}
            />
          )}
          {tables.length === 0 && <p className={viewStyles.note}>Está vacía.</p>}
          <ul>
            {visible.map((table) => (
              <Table
                key={`${table.schema ?? ""}.${table.name}`}
                table={table}
                onOpen={() => openTable(id, table)}
              />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

function Table({ table, onOpen }: { table: IDbTable; onOpen: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const { schema, name, kind, columns } = table;
  return (
    <li>
      <div className={styles.table}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`Columnas de ${name}`}
          disabled={columns.length === 0}
          className={styles.chevron}
          onClick={() => setIsOpen(!isOpen)}
        >
          <UseSvg icon="chevron" titleSvg="Columnas" className="size-3" />
        </button>
        <button type="button" title="Ver sus datos" className={viewStyles.row} onClick={onOpen}>
          <span className={viewStyles.rowTitle}>{schema ? `${schema}.${name}` : name}</span>
          <span className={viewStyles.note}>{kind}</span>
        </button>
      </div>
      {isOpen && (
        <ul className={styles.columns}>
          {columns.map((column) => (
            <li key={column.name}>
              {column.name}
              {column.isKey && <b title="Clave primaria">clave</b>}
              {column.references && <i title="Clave ajena">→ {column.references}</i>}
              <span className={viewStyles.note}>{column.type}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
