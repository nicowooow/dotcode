/** Datos de un proyecto nuevo, para rellenar sus archivos. */
export interface IStarter {
  /** Nombre en minúsculas y con guiones, apto para package.json y similares. */
  slug: string;
  has: (id: string) => boolean;
}

export interface ITechnology {
  id: string;
  label: string;
  group: "Lenguajes" | "Web" | "Bases de datos" | "Herramientas";
  /** Archivo cuyo icono la representa. */
  icon: string;
  /** Si algún archivo de una carpeta cumple esto, el proyecto la usa. */
  detect: RegExp;
  /** Lenguajes de sus snippets, con los nombres de languages.ts. */
  languages: string[];
  /** Archivos con los que empieza un proyecto nuevo. */
  files?: (starter: IStarter) => Record<string, string>;
  /** Líneas para .gitignore. */
  ignore?: string[];
  /** [abreviatura, nombre, cuerpo]; los huecos van como en snippet-body.ts. */
  snippets?: [prefix: string, name: string, body: string][];
}

/** Proyectos con su propio punto de entrada en el navegador. */
const hasFramework = ({ has }: IStarter) => has("react") || has("vue");

const indexHtml = (title: string, body: string, head = "") => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>${head}
  </head>
  <body>
    ${body}
  </body>
</html>
`;

/**
 * Tecnologías que se pueden elegir en un proyecto. Cada una trae sus archivos
 * de inicio y sus snippets; Git, además, el panel Control de código, y SQL y
 * NoSQL, el de Base de datos.
 */
export const technologies: ITechnology[] = [
  {
    id: "typescript",
    label: "TypeScript",
    group: "Lenguajes",
    icon: "a.ts",
    detect: /(^|\/)tsconfig[^/]*\.json$|\.tsx?$/,
    languages: ["TypeScript", "TSX"],
    ignore: ["node_modules/", "dist/"],
    files: (starter) => ({
      "tsconfig.json": `${JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "bundler",
            strict: true,
            skipLibCheck: true,
            ...(starter.has("react") && { jsx: "react-jsx" }),
            ...(hasFramework(starter) ? { noEmit: true } : { outDir: "dist" }),
          },
          include: ["src"],
        },
        null,
        2,
      )}\n`,
      ...(!hasFramework(starter) && { "src/index.ts": 'console.log("Hola");\n' }),
    }),
    snippets: [
      ["int", "Interfaz", "interface «Nombre» {\n  «»\n}"],
      ["tipo", "Tipo", "type «Nombre» = «»;"],
      ["afn", "Función asíncrona", "async function «nombre»(«») {\n  \n}"],
      ["imp", "Importar", 'import { «» } from "«modulo»";'],
    ],
  },
  {
    id: "javascript",
    label: "JavaScript",
    group: "Lenguajes",
    icon: "a.js",
    detect: /\.[cm]?jsx?$/,
    languages: ["JavaScript", "JSX"],
    ignore: ["node_modules/", "dist/"],
    files: (starter): Record<string, string> =>
      starter.has("typescript") || hasFramework(starter)
        ? {}
        : { "src/index.js": 'console.log("Hola");\n' },
    snippets: [
      ["fn", "Función", "function «nombre»(«») {\n  \n}"],
      ["fl", "Función flecha", "const «nombre» = («») => {\n  \n};"],
      ["try", "Intentar", "try {\n  «»\n} catch (error) {\n  console.error(error);\n}"],
      ["imp", "Importar", 'import { «» } from "«modulo»";'],
    ],
  },
  {
    id: "python",
    label: "Python",
    group: "Lenguajes",
    icon: "a.py",
    detect: /\.py$/,
    languages: ["Python"],
    ignore: ["__pycache__/", ".venv/"],
    files: () => ({
      "main.py": 'def main():\n    print("Hola")\n\n\nif __name__ == "__main__":\n    main()\n',
      "requirements.txt": "",
    }),
    snippets: [
      ["def", "Función", "def «nombre»(«argumentos»):\n    «»"],
      ["clase", "Clase", "class «Nombre»:\n    def __init__(self):\n        «»"],
      ["main", "Punto de entrada", 'if __name__ == "__main__":\n    «»'],
    ],
  },
  {
    id: "rust",
    label: "Rust",
    group: "Lenguajes",
    icon: "a.rs",
    detect: /(^|\/)Cargo\.toml$|\.rs$/,
    languages: ["Rust"],
    ignore: ["target/"],
    files: ({ slug }) => ({
      "Cargo.toml": `[package]\nname = "${slug}"\nversion = "0.1.0"\nedition = "2024"\n\n[dependencies]\n`,
      "src/main.rs": 'fn main() {\n    println!("Hola");\n}\n',
    }),
    snippets: [
      ["fn", "Función", "fn «nombre»(«») {\n    \n}"],
      ["st", "Estructura", "#[derive(Debug)]\nstruct «Nombre» {\n    «»\n}"],
      ["test", "Prueba", "#[test]\nfn «nombre»() {\n    «»\n}"],
    ],
  },
  {
    id: "go",
    label: "Go",
    group: "Lenguajes",
    icon: "a.go",
    detect: /(^|\/)go\.mod$|\.go$/,
    languages: ["Go"],
    files: ({ slug }) => ({
      "go.mod": `module ${slug}\n\ngo 1.25\n`,
      "main.go": 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hola")\n}\n',
    }),
    snippets: [
      ["fn", "Función", "func «nombre»(«») {\n\t\n}"],
      ["ife", "Comprobar el error", "if err != nil {\n\treturn «err»\n}"],
    ],
  },
  {
    id: "java",
    label: "Java",
    group: "Lenguajes",
    icon: "a.java",
    detect: /\.java$/,
    languages: ["Java"],
    ignore: ["*.class", "out/"],
    files: () => ({
      "src/Main.java":
        'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hola");\n    }\n}\n',
    }),
    snippets: [
      ["sout", "Imprimir", "System.out.println(«»);"],
      ["psvm", "Método main", "public static void main(String[] args) {\n    «»\n}"],
    ],
  },
  {
    id: "csharp",
    label: "C#",
    group: "Lenguajes",
    icon: "a.cs",
    detect: /\.(cs|csproj|sln)$/,
    languages: ["C#"],
    ignore: ["bin/", "obj/"],
    files: ({ slug }) => ({
      [`${slug}.csproj`]:
        '<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net10.0</TargetFramework>\n    <Nullable>enable</Nullable>\n    <ImplicitUsings>enable</ImplicitUsings>\n  </PropertyGroup>\n</Project>\n',
      "Program.cs": 'Console.WriteLine("Hola");\n',
    }),
    snippets: [
      ["cw", "Imprimir", "Console.WriteLine(«»);"],
      ["prop", "Propiedad", "public «string» «Nombre» { get; set; }"],
    ],
  },
  {
    id: "cpp",
    label: "C y C++",
    group: "Lenguajes",
    icon: "a.cpp",
    detect: /\.(c|cc|cpp|h|hpp)$/,
    languages: ["C", "C++"],
    ignore: ["build/"],
    files: ({ slug }) => ({
      "CMakeLists.txt": `cmake_minimum_required(VERSION 3.20)\nproject(${slug} CXX)\n\nset(CMAKE_CXX_STANDARD 20)\nadd_executable(${slug} src/main.cpp)\n`,
      "src/main.cpp":
        '#include <iostream>\n\nint main() {\n    std::cout << "Hola" << std::endl;\n    return 0;\n}\n',
    }),
    snippets: [
      ["inc", "Incluir", "#include <«iostream»>"],
      ["fori", "Bucle for", "for (int «i» = 0; «i» < «n»; «i»++) {\n    «»\n}"],
    ],
  },
  {
    id: "php",
    label: "PHP",
    group: "Lenguajes",
    icon: "a.php",
    detect: /\.php$/,
    languages: ["PHP"],
    ignore: ["vendor/"],
    files: () => ({ "index.php": '<?php\n\necho "Hola";\n' }),
    snippets: [
      ["fn", "Función", "function «nombre»(«»)\n{\n    \n}"],
      ["fore", "Recorrer", "foreach ($«lista» as $«item») {\n    «»\n}"],
    ],
  },
  {
    id: "html",
    label: "HTML y CSS",
    group: "Web",
    icon: "a.html",
    detect: /\.(html?|css|scss)$/,
    languages: ["HTML", "CSS", "SCSS"],
    files: (starter): Record<string, string> =>
      hasFramework(starter)
        ? {}
        : {
            "index.html": indexHtml(
              starter.slug,
              "<h1>Hola</h1>",
              '\n    <link rel="stylesheet" href="style.css" />',
            ),
            "style.css": "body {\n  font-family: system-ui, sans-serif;\n}\n",
          },
  },
  {
    id: "react",
    label: "React",
    group: "Web",
    icon: "a.tsx",
    detect: /\.[jt]sx$/,
    languages: ["TSX", "JSX"],
    ignore: ["node_modules/", "dist/"],
    files: (starter) => {
      const ext = starter.has("typescript") ? "ts" : "js";
      return {
        "index.html": indexHtml(
          starter.slug,
          `<div id="root"></div>\n    <script type="module" src="/src/main.${ext}x"></script>`,
        ),
        [`vite.config.${ext}`]:
          'import react from "@vitejs/plugin-react";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [react()] });\n',
        [`src/main.${ext}x`]: `import { createRoot } from "react-dom/client";\nimport { App } from "./app";\n\ncreateRoot(document.getElementById("root")${
          ext === "ts" ? "!" : ""
        }).render(<App />);\n`,
        [`src/app.${ext}x`]: "export function App() {\n  return <h1>Hola</h1>;\n}\n",
      };
    },
    snippets: [
      ["comp", "Componente", "export function «Nombre»() {\n  return <div>«»</div>;\n}"],
      ["ust", "Estado", "const [«valor», «setValor»] = useState(«»);"],
      ["uef", "Efecto", "useEffect(() => {\n  «»\n}, [«dependencias»]);"],
    ],
  },
  {
    id: "vue",
    label: "Vue",
    group: "Web",
    icon: "a.vue",
    detect: /\.vue$/,
    languages: ["Vue"],
    ignore: ["node_modules/", "dist/"],
    files: (starter): Record<string, string> => {
      // Con los dos marcados, la entrada es la de React.
      if (starter.has("react")) return {};
      const isTyped = starter.has("typescript");
      const ext = isTyped ? "ts" : "js";
      return {
        "index.html": indexHtml(
          starter.slug,
          `<div id="app"></div>\n    <script type="module" src="/src/main.${ext}"></script>`,
        ),
        [`vite.config.${ext}`]:
          'import vue from "@vitejs/plugin-vue";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [vue()] });\n',
        [`src/main.${ext}`]:
          'import { createApp } from "vue";\nimport App from "./app.vue";\n\ncreateApp(App).mount("#app");\n',
        "src/app.vue": `<script setup${isTyped ? ' lang="ts"' : ""}>\n</script>\n\n<template>\n  <h1>Hola</h1>\n</template>\n`,
      };
    },
    snippets: [
      ["sfc", "Componente", "<script setup>\n«»\n</script>\n\n<template>\n  <div></div>\n</template>"],
    ],
  },
  {
    id: "sql",
    label: "SQL",
    group: "Bases de datos",
    icon: "a.sql",
    detect: /\.(sql|sqlite3?|db)$/,
    languages: ["SQL"],
    files: () => ({
      "schema.sql": "CREATE TABLE usuarios (\n  id INTEGER PRIMARY KEY,\n  nombre TEXT NOT NULL\n);\n",
    }),
    snippets: [
      ["sel", "Consulta", "SELECT «*»\nFROM «tabla»\nWHERE «»;"],
      ["tabla", "Crear tabla", "CREATE TABLE «nombre» (\n  id INTEGER PRIMARY KEY,\n  «»\n);"],
    ],
  },
  {
    id: "nosql",
    label: "NoSQL",
    group: "Bases de datos",
    icon: "a.db",
    detect: /\.(mongodb(\.js)?|redis)$/,
    languages: ["JavaScript", "TypeScript"],
    snippets: [
      ["mfind", "Buscar en MongoDB", 'await db.collection("«usuarios»").find({ «» }).toArray();'],
      ["minsert", "Insertar en MongoDB", 'await db.collection("«usuarios»").insertOne({ «» });'],
    ],
  },
  {
    id: "git",
    label: "Git",
    group: "Herramientas",
    icon: ".gitignore",
    detect: /(^|\/)\.git(ignore|attributes)$/,
    languages: [],
  },
  {
    id: "docker",
    label: "Docker",
    group: "Herramientas",
    icon: "dockerfile",
    detect: /(^|\/)(Dockerfile|(docker-)?compose\.ya?ml)$/i,
    languages: ["Dockerfile"],
    files: () => ({
      Dockerfile:
        "# Cambia la imagen por la de tu lenguaje.\nFROM alpine:3\nWORKDIR /app\nCOPY . .\n",
      ".dockerignore": ".git\nnode_modules\ntarget\n",
    }),
    snippets: [["from", "Imagen base", "FROM «imagen»:«version»\nWORKDIR /app\n«»"]],
  },
];
