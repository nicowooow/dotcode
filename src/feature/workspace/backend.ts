import { invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { IDbConnection, IDbResult, IDbTable } from "../database/database";

/** Lo que recibe db_connect: la única vez que la contraseña sale del formulario. */
type DbConfig = Omit<IDbConnection, "id" | "name"> & { password: string };

/**
 * Contrato con el backend: lo único del front que habla con Rust.
 *
 *   list_files(root: String) -> Result<Vec<String>, String>
 *     Archivos de la carpeta y sus subcarpetas, con ruta relativa a `root`
 *     y separados por "/". Sin .git, node_modules ni target.
 *   read_file(root: String, path: String) -> Result<String, String>
 *     Texto del archivo; error si no es UTF-8.
 *   write_file(root: String, path: String, text: String) -> Result<(), String>
 *     Sustituye el contenido del archivo; si no existe, lo crea con sus carpetas.
 *     En un proyecto nuevo tampoco existe `root`: también se crea.
 *
 * Bases de datos. El front pone el `id`; Rust guarda la conexión abierta con él:
 *
 *   db_connect(id: String, config: DbConfig) -> Result<(), String>
 *     Abre la conexión. `config` trae engine ("postgres", "mysql", "sqlite",
 *     "sqlserver", "mongodb" o "redis"), host, port, database, user, password y
 *     tls. Si ya hay una con ese id, la sustituye. En SQLite solo cuenta `database`, la ruta. `port` null: mongodb+srv.
 *   db_tables(id: String) -> Result<Vec<IDbTable>, String>
 *   db_query(id: String, text: String, limit: u32) -> Result<IDbResult, String>
 *     MongoDB recibe un comando en JSON; Redis, una línea como en redis-cli.
 *     Una sola consulta. Los enteros que no caben en un número de JavaScript
 *     (más de 2^53) van como texto: si no, se redondean.
 *   db_cancel(id: String) -> Result<(), String>
 *     Corta la consulta en marcha de esa conexión.
 *   db_disconnect(id: String) -> Result<(), String>
 *
 * Las formas de IDbTable e IDbResult están en feature/database/database.ts. Que
 * los errores no lleven la contraseña: se enseñan tal cual.
 *
 * `path` llega siempre relativa a `root`; conviene rechazar las que tengan
 * "..". Para elegir carpeta hace falta además tauri-plugin-dialog y el permiso
 * "dialog:allow-open" en capabilities/default.json.
 */
export const backend = {
  /** Pide una carpeta al usuario; null si cancela. */
  pickFolder: (title = "Abrir carpeta") =>
    explain("tauri-plugin-dialog", () => open({ directory: true, title })),
  /** Pide un archivo al usuario; null si cancela. */
  pickFile: (title: string) => explain("tauri-plugin-dialog", () => open({ title })),
  dbConnect: (id: string, config: DbConfig) => call<void>("db_connect", { id, config }),
  dbTables: (id: string) => call<IDbTable[]>("db_tables", { id }),
  dbQuery: (id: string, text: string, limit: number) =>
    call<IDbResult>("db_query", { id, text, limit }),
  dbCancel: (id: string) => call<void>("db_cancel", { id }),
  dbDisconnect: (id: string) => call<void>("db_disconnect", { id }),
  listFiles: (root: string) => call<string[]>("list_files", { root }),
  readFile: (root: string, path: string) => call<string>("read_file", { root, path }),
  writeFile: (root: string, path: string, text: string) =>
    call<void>("write_file", { root, path, text }),
};

const call = <T>(command: string, args: Record<string, unknown>) =>
  explain(command, () => invoke<T>(command, args));

/** Convierte los fallos de Tauri en mensajes que digan qué falta. */
async function explain<T>(name: string, action: () => Promise<T>): Promise<T> {
  if (!isTauri()) {
    throw new Error("Esto solo funciona en la app de escritorio.");
  }
  try {
    return await action();
  } catch (reason) {
    const text = reason instanceof Error ? reason.message : String(reason);
    // Así responde Tauri si el comando o el plugin no están registrados.
    const isMissing =
      /^(Command|plugin) \S+ not found$/i.test(text) || /not allowed/.test(text);
    throw new Error(isMissing ? `Falta «${name}» en el backend (${text}).` : text);
  }
}
