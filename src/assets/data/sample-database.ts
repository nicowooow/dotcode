import type { IDbConnection, IDbResult, IDbTable } from "../../feature/database/database";

/** Base inventada del proyecto de ejemplo: enseña el panel sin backend. */
export const sampleConnection: IDbConnection = {
  id: "ejemplo",
  name: "tienda (datos de ejemplo)",
  engine: "sqlite",
  host: "",
  port: null,
  database: "tienda.db",
  user: "",
  tls: false,
};

const ROWS: Record<string, unknown[][]> = {
  usuarios: [
    [1, "Ada", "ada@ejemplo.com", "2026-01-12"],
    [2, "Linus", null, "2026-02-03"],
    [3, "Grace", "grace@ejemplo.com", "2026-02-20"],
  ],
  pedidos: [
    [1, 1, 24.9, "enviado"],
    [2, 1, 120, "pendiente"],
    [3, 3, 8.5, "enviado"],
  ],
};

export const sampleTables: IDbTable[] = [
  {
    name: "usuarios",
    kind: "tabla",
    columns: [
      { name: "id", type: "INTEGER", isKey: true },
      { name: "nombre", type: "TEXT" },
      { name: "correo", type: "TEXT" },
      { name: "alta", type: "DATE" },
    ],
  },
  {
    name: "pedidos",
    kind: "tabla",
    columns: [
      { name: "id", type: "INTEGER", isKey: true },
      { name: "usuario_id", type: "INTEGER", references: "usuarios.id" },
      { name: "total", type: "REAL" },
      { name: "estado", type: "TEXT" },
    ],
  },
];

/** Lee tablas enteras, ordenadas o no: no hay ninguna base detrás. */
export function sampleQuery(text: string): IDbResult {
  const [, name, column, desc] =
    /^\s*select\s+\*\s+from\s+"?(\w+)"?(?:\s+order\s+by\s+"?(\w+)"?(\s+desc)?)?(?:\s+limit\s+\d+)?(?:\s+offset\s+\d+)?\s*;?\s*$/i.exec(
      text,
    ) ?? [];
  const table = sampleTables.find((item) => item.name === name);
  if (!table) {
    throw new Error("La base de ejemplo solo entiende SELECT * FROM usuarios o pedidos.");
  }
  const columns = table.columns.map((item) => item.name);
  const index = columns.indexOf(column);
  const rows = [...ROWS[table.name]];
  if (index >= 0) {
    rows.sort((a, b) => String(a[index]).localeCompare(String(b[index]), "es", { numeric: true }));
  }
  if (desc) rows.reverse();
  return { columns, rows, affected: null, isTruncated: false };
}
