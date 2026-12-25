export type DbEngineId = "postgres" | "mysql" | "sqlite" | "sqlserver" | "mongodb" | "redis";

export interface IDbEngine {
  id: DbEngineId;
  label: string;
  /** Tecnología del proyecto (technologies.ts) que la ofrece. */
  technology: "sql" | "nosql";
  /** Falta en las que son un archivo. */
  port?: number;
  /** Cómo empiezan sus direcciones, para pegarlas enteras. */
  schemes: RegExp;
  /** Consulta de muestra en la consola vacía. */
  example: string;
  /** Lo que se antepone para ver cómo se haría una consulta, sin hacerla. */
  explain?: string;
  /** Su nombre en los lenguajes de CodeMirror. */
  language?: string;
}

export const databaseEngines: IDbEngine[] = [
  {
    id: "postgres",
    label: "PostgreSQL",
    technology: "sql",
    port: 5432,
    schemes: /^postgres(ql)?:/i,
    example: "SELECT * FROM usuarios;",
    explain: "EXPLAIN",
    language: "PostgreSQL",
  },
  {
    id: "mysql",
    label: "MySQL y MariaDB",
    technology: "sql",
    port: 3306,
    schemes: /^(mysql|mariadb):/i,
    example: "SELECT * FROM usuarios;",
    explain: "EXPLAIN",
    language: "MySQL",
  },
  {
    id: "sqlite",
    label: "SQLite",
    technology: "sql",
    schemes: /^(sqlite|file):/i,
    example: "SELECT * FROM usuarios;",
    explain: "EXPLAIN QUERY PLAN",
    language: "SQLite",
  },
  {
    id: "sqlserver",
    label: "SQL Server",
    technology: "sql",
    port: 1433,
    schemes: /^(sqlserver|mssql):/i,
    example: "SELECT TOP 10 * FROM usuarios;",
    language: "MS SQL",
  },
  {
    id: "mongodb",
    label: "MongoDB",
    technology: "nosql",
    port: 27017,
    schemes: /^mongodb(\+srv)?:/i,
    example: '{ "find": "usuarios", "filter": { "edad": { "$gt": 18 } } }',
    language: "JSON",
  },
  {
    id: "redis",
    label: "Redis",
    technology: "nosql",
    port: 6379,
    schemes: /^rediss?:/i,
    example: "GET clave",
  },
];
