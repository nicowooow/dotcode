import type { DbEngineId } from "../../assets/data/database-engines";
import type { IDbColumn, IDbResult, IDbTable } from "./database";

/** Filas por página al ver una tabla. */
export const PAGE_SIZE = 100;

export const isSql = (engine: DbEngineId) => engine !== "mongodb" && engine !== "redis";

// --- Trocear lo que se escribe ---

/** Comentarios, textos y nombres entre comillas: ahí un «;» no separa nada. */
const QUOTED =
  /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:[^']|'')*(?:'|$)|"(?:[^"]|"")*(?:"|$)|`[^`]*(?:`|$)|\$(\w*)\$[\s\S]*?(?:\$\1\$|$)/g;
/** En MySQL, además, la barra protege la comilla siguiente. */
const QUOTED_MYSQL =
  /(?:--\s|#)[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:\\[\s\S]|''|[^'\\])*(?:'|$)|"(?:\\[\s\S]|""|[^"\\])*(?:"|$)|`[^`]*(?:`|$)/g;

/** Cambia por espacios lo que va entre comillas o comentado, sin mover nada. */
const mask = (engine: DbEngineId, text: string) =>
  text.replace(engine === "mysql" ? QUOTED_MYSQL : QUOTED, (part) => part.replace(/[^\n]/g, " "));

/** Consultas de un texto: por «;» en SQL, por línea en Redis y por bloque en MongoDB. */
export function splitStatements(engine: DbEngineId, text: string) {
  const separator = isSql(engine) ? /;/g : engine === "redis" ? /\n/g : /\n\s*\n/g;
  const source = isSql(engine) ? mask(engine, text) : text;
  const statements: { from: number; to: number; text: string }[] = [];
  let from = 0;
  const add = (to: number) => {
    // Un trozo con solo comentarios no es una consulta.
    if (source.slice(from, to).trim()) {
      statements.push({ from, to, text: text.slice(from, to).trim() });
    }
  };
  for (const { index, 0: found } of source.matchAll(separator)) {
    add(index);
    from = index + found.length;
  }
  add(text.length);
  return statements;
}

/** Consulta en la que está el cursor; entre dos, la anterior. */
export function statementAt(engine: DbEngineId, text: string, position: number): string {
  const statements = splitStatements(engine, text);
  const inside = statements.find((item) => {
    const start = item.from + text.slice(item.from, item.to).search(/\S/);
    return position >= start && position <= item.to + 1;
  });
  const before = statements.filter((item) => item.to < position).pop();
  return (inside ?? before ?? statements[0])?.text ?? "";
}

/** Si una consulta borra o cambia mucho de golpe: conviene preguntar antes. */
export function isRisky(engine: DbEngineId, text: string): boolean {
  if (engine === "redis") return /^\s*(flushall|flushdb|del|unlink)\b/im.test(text);
  if (engine === "mongodb") {
    return (
      /"(drop|dropDatabase|dropIndexes)"\s*:/.test(text) ||
      (/"(delete|update)"\s*:/.test(text) && /"q"\s*:\s*\{\s*\}/.test(text))
    );
  }
  return mask(engine, text)
    .split(";")
    .some(
      (item) =>
        /^\s*(drop|truncate)\b/i.test(item) ||
        (/\b(delete\s+from|update)\b/i.test(item) &&
          !/\bwhere\b/i.test(item) &&
          !/^\s*(create|alter|select|insert)\b/i.test(item)),
    );
}

// --- Escribir consultas ---

export function quoteName(engine: DbEngineId, name: string): string {
  const [open, close] =
    engine === "mysql" ? ["`", "`"] : engine === "sqlserver" ? ["[", "]"] : ['"', '"'];
  return `${open}${name.split(close).join(close + close)}${close}`;
}

const tableName = (engine: DbEngineId, { schema, name }: IDbTable) =>
  [schema, name].flatMap((part) => (part ? quoteName(engine, part) : [])).join(".");

/** Texto visible de una celda. */
export const cellText = (value: unknown): string =>
  value === null || value === undefined
    ? "NULL"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

/** Va siempre como texto: el motor lo convierte al tipo de la columna. */
function literal(engine: DbEngineId, value: string | null): string {
  if (value === null) return "NULL";
  const text = value.replace(/'/g, "''");
  if (engine === "mysql") return `'${text.replace(/\\/g, "\\\\")}'`;
  return engine === "sqlserver" ? `N'${text}'` : `'${text}'`;
}

export interface IDbView {
  /** Condición: lo que iría tras WHERE o, en MongoDB, el filtro en JSON. */
  where: string;
  order: { column: string; isDescending: boolean } | null;
  page: number;
}

/** Cómo se lee cada tipo de clave de Redis; `kind` es lo que responde TYPE. */
const REDIS_READ: Record<string, (key: string) => string> = {
  hash: (key) => `HGETALL ${key}`,
  list: (key) => `LRANGE ${key} 0 ${PAGE_SIZE}`,
  set: (key) => `SMEMBERS ${key}`,
  zset: (key) => `ZRANGE ${key} 0 ${PAGE_SIZE} WITHSCORES`,
  stream: (key) => `XRANGE ${key} - + COUNT ${PAGE_SIZE + 1}`,
};

/** Consulta de una página. Pide una fila de más, para saber si hay otra. */
export function pageQuery(engine: DbEngineId, table: IDbTable, view: IDbView): string {
  const { where, order, page } = view;
  const skip = page * PAGE_SIZE;
  if (engine === "redis") {
    const key = /^[\w:.-]+$/.test(table.name) ? table.name : JSON.stringify(table.name);
    return REDIS_READ[table.kind]?.(key) ?? `GET ${key}`;
  }
  if (engine === "mongodb") {
    return JSON.stringify({
      find: table.name,
      ...(where.trim() && { filter: JSON.parse(where) as unknown }),
      ...(order && { sort: { [order.column]: order.isDescending ? -1 : 1 } }),
      skip,
      limit: PAGE_SIZE + 1,
    });
  }
  // Sin un orden fijo, dos páginas podrían repetir filas.
  const columns = order
    ? [`${quoteName(engine, order.column)}${order.isDescending ? " DESC" : ""}`]
    : keysOf(table).map((column) => quoteName(engine, column.name));
  const parts = [`SELECT * FROM ${tableName(engine, table)}`];
  if (where.trim()) parts.push(`WHERE ${where.trim()}`);
  if (engine === "sqlserver") {
    parts.push(`ORDER BY ${columns.join(", ") || "(SELECT NULL)"}`);
    parts.push(`OFFSET ${skip} ROWS FETCH NEXT ${PAGE_SIZE + 1} ROWS ONLY`);
  } else {
    if (columns.length) parts.push(`ORDER BY ${columns.join(", ")}`);
    parts.push(`LIMIT ${PAGE_SIZE + 1} OFFSET ${skip}`);
  }
  return `${parts.join(" ")};`;
}

// --- Cambiar datos desde la rejilla ---

export const keysOf = (table: IDbTable): IDbColumn[] =>
  table.columns.filter((column) => column.isKey);

/** Cambio sin aplicar. `row` es la posición en el resultado. */
export type IDbEdit = { id: string; values: Record<string, string | null> } & (
  | { kind: "update" | "delete"; row: number }
  | { kind: "insert" }
);

/** Si se pueden cambiar sus filas: hace falta la clave para dar con cada una. */
export const canEdit = (engine: DbEngineId, table: IDbTable, result: IDbResult | null) =>
  isSql(engine) &&
  !/vista|view/i.test(table.kind) &&
  keysOf(table).length > 0 &&
  keysOf(table).every((key) => result?.columns.includes(key.name));

/** SQL de un cambio. Falla si no puede señalar la fila con seguridad. */
export function editStatement(
  engine: DbEngineId,
  table: IDbTable,
  result: IDbResult,
  edit: IDbEdit,
): string {
  const name = tableName(engine, table);
  const columns = Object.keys(edit.values);
  if (edit.kind === "insert") {
    if (!columns.length) {
      return `INSERT INTO ${name} ${engine === "mysql" ? "() VALUES ()" : "DEFAULT VALUES"};`;
    }
    const names = columns.map((column) => quoteName(engine, column)).join(", ");
    const values = columns.map((column) => literal(engine, edit.values[column])).join(", ");
    return `INSERT INTO ${name} (${names}) VALUES (${values});`;
  }
  const where = keysOf(table)
    .map((key) => {
      const value = result.rows[edit.row][result.columns.indexOf(key.name)];
      // JavaScript redondea los enteros enormes: podría ser otra fila.
      if (typeof value === "number" && Number.isInteger(value) && !Number.isSafeInteger(value)) {
        throw new Error(`La clave ${key.name} es demasiado grande para cambiar la fila aquí.`);
      }
      const column = quoteName(engine, key.name);
      return value === null ? `${column} IS NULL` : `${column} = ${literal(engine, cellText(value))}`;
    })
    .join(" AND ");
  if (edit.kind === "delete") return `DELETE FROM ${name} WHERE ${where};`;
  const changes = columns
    .map((column) => `${quoteName(engine, column)} = ${literal(engine, edit.values[column])}`)
    .join(", ");
  return `UPDATE ${name} SET ${changes} WHERE ${where};`;
}

// --- Copiar resultados ---

export const COPY_FORMATS = {
  csv: "CSV",
  tsv: "Hoja de cálculo",
  json: "JSON",
  markdown: "Markdown",
  insert: "INSERT",
};
export type CopyFormat = keyof typeof COPY_FORMATS;

export function formatResult(
  { columns, rows }: IDbResult,
  format: CopyFormat,
  engine: DbEngineId,
  table: IDbTable | null,
): string {
  const text = (value: unknown) => (value === null ? "" : cellText(value));
  const lines = (cell: (value: unknown) => string, separator: string) =>
    [columns, ...rows].map((row) => row.map(cell).join(separator));
  switch (format) {
    case "json":
      return JSON.stringify(
        rows.map((row) => Object.fromEntries(columns.map((column, i) => [column, row[i]]))),
        null,
        2,
      );
    case "tsv":
      return lines((value) => text(value).replace(/[\t\r\n]+/g, " "), "\t").join("\n");
    case "csv":
      return lines((value) => {
        const cell = text(value);
        return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
      }, ",").join("\n");
    case "markdown": {
      const cell = (value: unknown) => text(value).replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
      const [head, ...body] = lines(cell, " | ").map((line) => `| ${line} |`);
      return [head, `|${columns.map(() => " --- |").join("")}`, ...body].join("\n");
    }
    case "insert": {
      const name = table ? tableName(engine, table) : quoteName(engine, "tabla");
      const names = columns.map((column) => quoteName(engine, column)).join(", ");
      return rows
        .map((row) => {
          const values = row.map((value) =>
            literal(engine, value === null ? null : cellText(value)),
          );
          return `INSERT INTO ${name} (${names}) VALUES (${values.join(", ")});`;
        })
        .join("\n");
    }
  }
}
