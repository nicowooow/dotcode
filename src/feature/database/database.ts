import { databaseEngines, type DbEngineId } from "../../assets/data/database-engines";

/** Conexión guardada. La contraseña no está: se pide al conectar. */
export interface IDbConnection {
  id: string;
  name: string;
  engine: DbEngineId;
  host: string;
  /** null si la dirección es mongodb+srv, que lo averigua por DNS. */
  port: number | null;
  /** Nombre de la base; en SQLite, la ruta del archivo. */
  database: string;
  user: string;
  /** Conexión cifrada. */
  tls: boolean;
}

export interface IDbColumn {
  name: string;
  type: string;
  /** Forma parte de la clave primaria. */
  isKey?: boolean;
  /** Admite NULL. */
  isNullable?: boolean;
  /** Valor por defecto, tal como lo escribe el motor. */
  defaultValue?: string | null;
  /** A dónde apunta si es una clave ajena: "tabla.columna". */
  references?: string | null;
}

/** Tabla, vista, colección o clave, según el motor. */
export interface IDbTable {
  schema?: string;
  name: string;
  /** Lo que es, tal como se enseña: "tabla", "vista"… En Redis, su TYPE. */
  kind: string;
  columns: IDbColumn[];
}

export interface IDbResult {
  columns: string[];
  rows: unknown[][];
  /** Filas cambiadas; null si la consulta solo lee. */
  affected: number | null;
  /** Había más filas de las que se han traído. */
  isTruncated: boolean;
}

export const engineOf = (id: DbEngineId) => databaseEngines.find((item) => item.id === id)!;

/** Motores que ofrece un proyecto según sus tecnologías. */
export const enginesFor = (technologies: string[]) =>
  databaseEngines.filter((item) => technologies.includes(item.technology));

export const newConnection = (engine: DbEngineId): IDbConnection => ({
  id: crypto.randomUUID(),
  name: "",
  engine,
  host: "localhost",
  port: engineOf(engine).port ?? null,
  database: "",
  user: "",
  tls: false,
});

/** Nombre visible: el que se le puso o, si no, a dónde apunta. */
export const connectionTitle = ({ name, engine, host, database }: IDbConnection) => {
  if (name) return name;
  if (engineOf(engine).port === undefined) return database.split(/[\\/]/).pop()!;
  return database ? `${database} en ${host}` : host;
};

/**
 * Lee una dirección completa (postgres://usuario:clave@host:5432/base), como
 * las que dan los servicios de alojamiento. null si no se entiende.
 */
export function parseAddress(
  text: string,
): { connection: Omit<IDbConnection, "id" | "name">; password: string } | null {
  const engine = databaseEngines.find((item) => item.schemes.test(text.trim()));
  if (!engine) return null;
  if (engine.port === undefined) {
    const database = text.trim().replace(/^\w+:(\/\/(?:\/(?=[a-z]:))?)?/i, "");
    const file = { engine: engine.id, host: "", port: null, database, user: "", tls: false };
    return { connection: file, password: "" };
  }
  try {
    const port = /^[^:]+:\/\/[^/?#]*:(\d+)(?=[/?#]|$)/.exec(text.trim())?.[1];
    // Con http, todas las webviews separan las partes igual.
    const url = new URL(text.trim().replace(/^[\w+]+:/, "http:"));
    const isSrv = /^mongodb\+srv:/i.test(text.trim());
    const mode = url.searchParams.get("sslmode") ?? url.searchParams.get("ssl-mode") ?? "";
    const flag = url.searchParams.get("tls") ?? url.searchParams.get("ssl") ?? "";
    return {
      connection: {
        engine: engine.id,
        host: decodeURIComponent(url.hostname),
        port: isSrv ? null : Number(port ?? engine.port),
        database: decodeURIComponent(url.pathname.slice(1)),
        user: decodeURIComponent(url.username),
        tls:
          isSrv ||
          /^rediss:/i.test(text.trim()) ||
          /^(require|required|verify)/i.test(mode) ||
          flag === "true",
      },
      password: decodeURIComponent(url.password),
    };
  } catch {
    return null;
  }
}

/** Qué falta para poder conectar; null si nada. */
export function connectionProblem({ engine, host, port, database }: IDbConnection) {
  if (engineOf(engine).port === undefined) {
    return database.trim() ? null : "Elige el archivo de la base de datos.";
  }
  if (!host.trim()) return "Falta el servidor.";
  if (port !== null && !(port >= 1 && port <= 65535)) return "El puerto va de 1 a 65535.";
  return null;
}
