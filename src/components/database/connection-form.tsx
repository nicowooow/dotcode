import { useState, type FormEvent } from "react";
import styles from "../../assets/css/database.module.css";
import viewStyles from "../../assets/css/views.module.css";
import type { DbEngineId } from "../../assets/data/database-engines";
import {
  connectionProblem,
  connectionTitle,
  engineOf,
  enginesFor,
  parseAddress,
  type IDbConnection,
} from "../../feature/database/database";
import { connect, needsPassword, saveConnection } from "../../feature/database/database-store";
import { backend } from "../../feature/workspace/backend";
import { useWorkspace } from "../../feature/workspace/workspace-store";

/** Formulario de una conexión nueva o guardada. */
export function ConnectionForm({
  connection: initial,
  onClose,
}: {
  connection: IDbConnection;
  onClose: () => void;
}) {
  const { technologies } = useWorkspace();
  const [connection, setConnection] = useState(initial);
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const change = (changes: Partial<IDbConnection>) =>
    setConnection((prev) => ({ ...prev, ...changes }));
  // La que se edita puede ser de una tecnología que ya se ha quitado.
  const engines = enginesFor(technologies);
  if (!engines.some((item) => item.id === connection.engine)) {
    engines.push(engineOf(connection.engine));
  }
  const engine = engineOf(connection.engine);
  const isFile = engine.port === undefined;

  const readAddress = (text: string) => {
    setAddress(text);
    setError("");
    const parsed = parseAddress(text);
    if (parsed) {
      change(parsed.connection);
      setPassword(parsed.password);
      // La dirección lleva la contraseña a la vista: ya está en los campos.
      setAddress("");
    } else if (text.includes("://")) {
      setError("No se entiende esa dirección: rellena los campos de abajo.");
    }
  };

  const chooseFile = async () => {
    setError("");
    try {
      const file = await backend.pickFile("Elegir la base de datos");
      if (file) change({ database: file });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const problem = connectionProblem(connection);
    if (problem) {
      setError(problem);
      return;
    }
    const next = { ...connection, name: connection.name.trim(), host: connection.host.trim() };
    await saveConnection(next, password);
    onClose();
    if (!needsPassword(next)) void connect(next);
  };

  return (
    <form className={viewStyles.padded} onSubmit={(event) => void save(event)}>
      <label className={styles.field}>
        Pegar la dirección entera (opcional)
        <input
          autoFocus
          value={address}
          autoComplete="off"
          placeholder="postgres://usuario:clave@servidor:5432/base"
          className={viewStyles.input}
          onChange={(event) => readAddress(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        Motor
        <select
          value={connection.engine}
          className={viewStyles.input}
          onChange={(event) => {
            const id = event.target.value as DbEngineId;
            change({ engine: id, port: engineOf(id).port ?? null });
          }}
        >
          {engines.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {isFile ? (
        <label className={styles.field}>
          Archivo
          <span className={styles.inline}>
            <input
              value={connection.database}
              placeholder="datos.db"
              className={viewStyles.input}
              onChange={(event) => change({ database: event.target.value })}
            />
            <button
              type="button"
              className={viewStyles.primaryButton}
              onClick={() => void chooseFile()}
            >
              Elegir…
            </button>
          </span>
        </label>
      ) : (
        <>
          <div className={styles.server}>
            <label className={styles.field}>
              Servidor
              <input
                value={connection.host}
                className={viewStyles.input}
                onChange={(event) => change({ host: event.target.value })}
              />
            </label>
            <label className={styles.field}>
              Puerto
              <input
                inputMode="numeric"
                value={connection.port ?? ""}
                placeholder="auto"
                disabled={connection.port === null}
                className={viewStyles.input}
                onChange={(event) =>
                  change({ port: Number(event.target.value.replace(/\D/g, "")) })
                }
              />
            </label>
          </div>
          <label className={styles.field}>
            {connection.engine === "redis" ? "Base (número, opcional)" : "Base de datos"}
            <input
              value={connection.database}
              className={viewStyles.input}
              onChange={(event) => change({ database: event.target.value })}
            />
          </label>
          <label className={styles.field}>
            Usuario
            <input
              value={connection.user}
              autoComplete="off"
              className={viewStyles.input}
              onChange={(event) => change({ user: event.target.value })}
            />
          </label>
          <label className={styles.field}>
            Contraseña
            <input
              type="password"
              value={password}
              autoComplete="off"
              className={viewStyles.input}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className={styles.inline}>
            <input
              type="checkbox"
              checked={connection.tls}
              onChange={(event) => change({ tls: event.target.checked })}
            />
            Conexión cifrada (TLS)
          </label>
        </>
      )}
      <label className={styles.field}>
        Nombre (opcional)
        <input
          value={connection.name}
          placeholder={connectionTitle({ ...connection, name: "" })}
          className={viewStyles.input}
          onChange={(event) => change({ name: event.target.value })}
        />
      </label>
      {!isFile && (
        <p className={viewStyles.note}>
          La contraseña no se guarda: se pide otra vez cuando vuelvas a abrir el proyecto.
        </p>
      )}
      {error && (
        <p role="alert" className={viewStyles.error}>
          {error}
        </p>
      )}
      <div className={styles.inline}>
        <button type="submit" className={viewStyles.primaryButton}>
          Guardar y conectar
        </button>
        <button type="button" className={styles.small} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
