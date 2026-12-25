import type {
  IProblem,
  IWorkspaceFile,
} from "../../components/layout/interfaces/workbench";

/**
 * Datos de ejemplo para maquetar la interfaz. Cuando exista el backend,
 * los archivos vendrán del disco y los problemas del servidor de lenguaje.
 */
export const sampleFiles: IWorkspaceFile[] = [
  {
    path: "src/main.ts",
    language: "TypeScript",
    status: "M",
    content: `import { createServer } from "./server";
import { loadConfig } from "./config";

/**
 * Punto de entrada de la aplicación.
 * Carga la configuración y arranca el servidor.
 */
async function main() {
  const config = await loadConfig("app.json");
  const server = createServer(config);

  // El puerto 0 deja que el sistema elija uno libre.
  const port = await server.listen(config.port ?? 0);
  console.log(\`Escuchando en http://localhost:\${port}\`);
}

main().catch((error) => {
  console.error("No se pudo arrancar", error);
});
`,
  },
  {
    path: "src/server.ts",
    language: "TypeScript",
    content: `import type { Config } from "./config";

export interface Route {
  method: "GET" | "POST";
  path: string;
  handler: () => string;
}

export class Server {
  private routes: Route[] = [];

  constructor(readonly config: Config) {}

  add(route: Route) {
    this.routes.push(route);
    return this;
  }

  async listen(port: number) {
    const unused = 42;
    return port === 0 ? 3000 : port;
  }
}

export function createServer(config: Config) {
  return new Server(config).add({
    method: "GET",
    path: "/",
    handler: () => "Hola desde DotCode",
  });
}
`,
  },
  {
    path: "src/config.ts",
    language: "TypeScript",
    status: "U",
    content: `export interface Config {
  name: string;
  port?: number;
}

/** Lee la configuración desde un archivo JSON. */
export async function loadConfig(path: string): Promise<Config> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Falta " + path);
  return response.json();
}
`,
  },
  {
    path: "src/styles/app.css",
    language: "CSS",
    content: `/* Estilos base */
:root {
  --accent: #6cb3b5;
}

.button {
  padding: 8px 12px;
  border-radius: 6px;
  color: var(--accent);
}
`,
  },
  {
    path: "app.json",
    language: "JSON",
    content: `{
  "name": "ejemplo",
  "port": 8080,
  "debug": true
}
`,
  },
  {
    path: "README.md",
    language: "Markdown",
    content: `# Proyecto de ejemplo

Estos archivos solo sirven para maquetar la interfaz.
`,
  },
];

export const sampleProblems: IProblem[] = [
  {
    path: "src/server.ts",
    line: 20,
    severity: "warning",
    message: "«unused» se declara pero no se usa nunca.",
  },
  {
    path: "src/config.ts",
    line: 10,
    severity: "error",
    message: "La respuesta no se valida antes de devolverla como Config.",
  },
];
