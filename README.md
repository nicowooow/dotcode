# DotCode

Un IDE / editor de código propio, estilo VSCode, para escritorio. Se construye con Tauri (ventana nativa sin decoraciones) + React, y replica la interfaz y el tema de VSCode: barra superior tipo *titlebar/menubar*, controles de ventana propios y colores definidos como variables CSS con los mismos nombres que el tema de VSCode.

> **Estado: en construcción.** La interfaz y el editor ya funcionan; falta el backend en Rust (archivos, git, terminal y ejecución). Mientras tanto se trabaja sobre un proyecto de ejemplo.

## Qué hay hoy

- **Interfaz del IDE, mezcla de JetBrains y VSCode** (`src/components/layout/workbench.tsx`):
  - Franjas de iconos a ambos lados y paneles redondeados, que se ocultan y se redimensionan: Proyecto, Buscar, Control de código, Terminal, Problemas, Estructura y Documentación.
  - Editor [CodeMirror 6](https://codemirror.net/) con pestañas, colores por lenguaje, deshacer, plegado, autocompletado básico y buscar/reemplazar (`Ctrl+F`).
  - Buscador central (`Shift Shift`), paleta de comandos y ajustes (`F1` o `Ctrl+Shift+P`) y barra de estado.
  - Recargar la ventana: `Ctrl+R` o girar la rueda hacia arriba, seguida, sobre el buscador.
- **Inicio y proyectos** (`src/components/layout/welcome.tsx`, `src/feature/project/`): al arrancar se abre el último proyecto por la ruta guardada; si no hay, sale el inicio con los recientes, *Nuevo proyecto*, *Abrir* y un proyecto **de ejemplo** (`src/assets/data/sample-workspace.ts`). Cada proyecto recuerda sus pestañas y solo puede estar abierto en una ventana.
- **Tecnologías por proyecto** (`src/assets/data/technologies.ts`): al crearlo se marcan las que usará y cada una trae sus archivos de inicio y sus snippets; sin Git no sale su panel. Se guardan en `.dotcode/project.json`; en una carpeta sin ese archivo se deducen de sus archivos. Para añadir una basta su entrada en esa lista. No se instala nada ni se ejecuta `git init`: eso necesita el backend.
- **Base de datos** (`Alt+2`, solo si el proyecto usa SQL o NoSQL): conexiones a PostgreSQL, MySQL, SQLite, SQL Server, MongoDB y Redis, que se rellenan pegando la dirección entera; árbol de tablas con sus columnas y consola (`Ctrl+Enter`). `Ctrl+Alt+Enter` ejecuta lo seleccionado en el editor. Antes de un `DROP`, o de un `DELETE` o `UPDATE` sin `WHERE`, pregunta. La contraseña no se guarda. Acoplado es un panel compacto; **sacado a su ventana es un cliente completo**: pestañas de consola y de tabla, editor con colores y sugerencias de tablas y columnas, ejecutar todo, explicar, páginas, filtro y orden, copiar como CSV, JSON, Markdown o INSERT, estructura e historial de la sesión. En las tablas SQL con clave primaria se cambian, añaden y borran filas: los cambios esperan, con su SQL a la vista, hasta darle a «Aplicar», y se envían uno a uno, sin transacción. Lo escrito en las consolas se guarda con el proyecto en `localStorage`, así que no escribas claves ahí. Los motores están en `src/assets/data/database-engines.ts` y el estado en `src/feature/database/`. **Necesita los comandos `db_*` de Rust**; el proyecto de ejemplo trae una base inventada.
- **Menú del logo**: nueva ventana, proyecto, perfiles, ajustes y cerrar.
- **Perfiles** (`src/feature/profile/profiles.ts`): cada uno tiene sus ajustes, atajos, snippets y disposición de paneles. Los proyectos y los temas importados son comunes.
- **Archivos** (`src/feature/workspace/workspace-store.ts`): abrir carpeta (`Ctrl+O`), editar y guardar (`Ctrl+S`), con el texto compartido entre ventanas. Un `●` marca lo que no está guardado; eso se copia en IndexedDB y sobrevive a un cierre. Si el archivo cambió fuera, pregunta antes de pisarlo. **Necesita los comandos de Rust** de [Backend](#backend-lo-que-espera-el-front).
- **Paneles y pestañas movibles** (`src/feature/workbench/part-drag.tsx`):
  - Cada panel se arrastra por separado, desde su icono o su cabecera, a la izquierda, a la derecha o abajo. También con clic derecho o el botón «···».
  - Las pestañas se reordenan arrastrándolas.
  - Mientras se arrastra, cada ventana enseña cómo quedaría (`setPreview`); nada cambia hasta soltar y `Escape` lo deshace.
  - Un panel llevado al centro del editor o fuera, o una pestaña alejada de su barra, sale a otra ventana del sistema que sigue al ratón. Sobre otra ventana de DotCode, se une a ella. Al cerrar una ventana separada, su contenido vuelve a la principal.
  - La disposición de los paneles se guarda en `localStorage`; `Ver > Restablecer disposición` la devuelve al inicio.
  - Solo la ventana principal cambia el estado (`layout-reducer.ts`); las separadas le envían acciones por `BroadcastChannel`. Sus permisos están en `capabilities/default.json` (`part-*`).
- **Ajustes** (rueda dentada de abajo o `Ctrl+,`), un panel más que se mueve o se saca a otra ventana: tema, tamaño de letra, números de línea, líneas largas y animaciones. Se aplican al momento en todas las ventanas y se guardan en `localStorage`. La lista de temas y los valores por defecto están en `src/feature/style/settings.ts`; los colores de cada tema, en `App.css`.
- **Ajustes avanzados** (botón al principio de Ajustes o `Ctrl+Alt+S`): ventana aparte con todos los ajustes, buscador, *Solo los cambiados* y cambio de atajos (clic en uno y se pulsan las teclas). La lista está en `src/feature/style/settings-schema.ts`: para añadir un ajuste basta su valor en `settings.ts` y su línea ahí.
- **Importar temas de VSCode e IntelliJ** (Ajustes → *Importar tema…*): admite `.json` y `.vsix` de VSCode, y `.icls`, `.theme.json`, `.jar` y `.zip` de IntelliJ. Todo se traduce a las claves de VSCode que usa `App.css`; lo que el tema no define sale de `claro` u `oscuro`. El código está en `src/feature/style/theme-*.ts`. Si falta un archivo del que depende el tema, se avisa y se puede *Crear con lo que hay*. De la sintaxis se importan los colores, no las cursivas ni negritas.
- **Imagen de fondo** (Ajustes → *Imagen de fondo*): como la extensión *background* de VSCode, pero integrada. La imagen se copia dentro de DotCode (`src/feature/style/background.ts`) y se ve en todas las ventanas.
- **Importar ajustes y atajos** (Ajustes → *Traer de otro editor*): `settings.json` y `keybindings.json` de VSCode, Cursor o Windsurf, y los `.xml` de atajos y letra de JetBrains. Trae los atajos, la letra, las ligaduras, la tabulación y el fondo, y enseña lo que no ha podido traer. Las equivalencias entre comandos están en `src/feature/import/editor-import.ts`.
- **Snippets** (`Alt+8` o su icono en la franja lateral): se selecciona código y `Ctrl+Alt+J` lo convierte en snippet; solo falta la abreviatura. Los huecos se marcan con un botón y se ven como `«nombre»`, sin escapar nada. *Editar como código* los abre todos en un JSON como el de VSCode. Se insertan escribiendo la abreviatura, con `Ctrl+Alt+I` o con un clic. Importa los de VSCode (`.json`, `.code-snippets`, `.vsix`) y JetBrains (`.xml`, `.zip`). El código está en `src/feature/snippets/`.
- **Iconos de VSCode**: los de archivos y carpetas son del tema [Icons](https://marketplace.visualstudio.com/items?itemName=tal7aouy.icons) (MIT, en `public/file-icons/`); los de los paneles, [Codicons](https://github.com/microsoft/vscode-codicons) de Microsoft (CC BY 4.0, en el sprite).
- **Atajos de VSCode y JetBrains**: `Ctrl++`, `Ctrl+-` y `Ctrl+0` (letra del código), `Ctrl+.` (acciones), `Ctrl+N`, `Ctrl+G`, `Ctrl+Tab`, `F3`… y los de dos pasos (`Ctrl+K Ctrl+T`). La lista completa está en *Ajustes avanzados → Atajos de teclado*. Un comando puede tener varios (`otherKeys`). Los símbolos valen con o sin `Shift`, para que funcionen en el teclado español.
- **Comandos en un solo registro** (`src/feature/workbench/commands.ts`): de ahí salen los menús, la paleta, los atajos y el panel Documentación. Un comando sin `run` aparece desactivado.
- **Ventana frameless** (`decorations: false` en `src-tauri/tauri.conf.json`): la app dibuja su propia barra superior, como VSCode.
- **Barra superior estilo VSCode** — todo junto en `WindowHeader` (`src/components/ui/window-header.tsx`):
  - Logo y enlaces de menú alimentados desde JSON (`src/assets/data/right-options.json` y `left-options.json`).
  - Estado de menú "abierto": clic para abrir/marcar, saltar de menú al pasar el ratón con uno abierto, cerrar con clic fuera o `Escape`. Los `items` de cada menú son ids de comandos (`-` es un separador).
  - Botones minimizar / maximizar-restaurar / cerrar con la API de ventana de Tauri; el icono de maximizar cambia según el estado de la ventana.
  - El arrastre de la ventana funciona **solo desde el hueco vacío** central (`.navDragSpace`): el logo, los menús y los botones no arrastran, su clic es limpio. Doble clic en esa zona maximiza/restaura (comportamiento nativo de Tauri).
  - Efecto de escala en los iconos al pasar el ratón (`.btn-svg` en `src/App.css`): el icono va fijo a 16px y el botón ocupa todo el alto de la barra por `stretch`.
- **Pestañas estilo navegador, fase 1 (dentro de la ventana):** todo el sistema vive en `GenericTab` (`src/components/ui/generic-tab.tsx`), repartido por uso como el resto del proyecto: tipos en `interfaces/`, utilidades de Tauri en `utils/`, tira en `tab-bar.tsx` y marco flotante en `floating-tab.tsx`; **ahora mismo no está montado**: sus webviews nativas ocupan toda la ventana y taparían los paneles; falta ajustarlas a la zona del editor. Cada pestaña es una webview hija creada con la primitiva `createTabWebview` (en `utils/`). Se abren desde el campo de URL de la tira (o con la prop `initialTabs` para el contenido que se quiera poner), se cambia entre ellas, se cierran con ×, y con ⧉ se "suelen" dentro de la ventana principal en un marco flotante que se mueve por su cabecera y se redimensiona por la esquina inferior; "Agrupar" la devuelve a la tira. Las ventanas del sistema separadas (fase 2, con `reparent`) están pendientes.
- **Botones de ventana según el OS:** `OsProvider` (`src/components/ux/os-context.tsx`) detecta el sistema desde el userAgent/platform de la webview y lo expone con `useOs()`. En `WindowControls` (`src/components/ui/window-controls.tsx`), `useOs()` lee el OS y el CSS coloca sus botones: en macOS va primero a la izquierda (`order: -1`) con los semáforos de Apple (rojo/amarillo/verde, ×/–/+ al pasar el ratón) reordenados por CSS a cerrar→minimizar→maximizar; en Windows/Linux `margin-left: auto` lo empuja a la derecha con los botones rectangulares minimizar→maximizar→cerrar.
- **Tema propio portado a CSS**: las variables del tema de VSCode viven en el `:root` de `src/App.css`, con el nombre de cada clave del tema (ver [Tema](#tema-y-variables-css)).
- **Iconos SVG por sprite**: `public/svg/icons.svg` (símbolos `icon-<nombre>`) consumidos con el componente `UseSvg` (`src/components/ux/use-svg.tsx`), que recibe `icon`, `titleSvg` y `className`.
- **Contexto de estilos** (`src/feature/style/style-context.tsx`): `useStyle()` da los ajustes del usuario y cómo cambiarlos.

## Todavía no

La lista de lo que falta, por partes, está en [falta.md](falta.md).

## Backend: lo que espera el front

El front solo habla con Rust desde `src/feature/workspace/backend.ts`. Si algo falta, un aviso dice qué. Para abrir y guardar carpetas hacen falta:

1. El plugin `tauri-plugin-dialog` registrado en `lib.rs` y el permiso `dialog:allow-open` en `capabilities/default.json`.
2. Tres comandos en `invoke_handler`:

| Comando | Argumentos | Devuelve |
| --- | --- | --- |
| `list_files` | `root` | Rutas relativas a `root`, con `/`, sin `.git`, `node_modules` ni `target` |
| `read_file` | `root`, `path` | El texto del archivo |
| `write_file` | `root`, `path`, `text` | Nada; crea el archivo y sus carpetas si no existen, también `root` (proyecto nuevo) |

Para el panel Base de datos (el resto funciona sin ellos):

| Comando | Argumentos | Devuelve |
| --- | --- | --- |
| `db_connect` | `id`, `config` | Nada; abre la conexión y la guarda con ese `id` |
| `db_tables` | `id` | Tablas, vistas, colecciones o claves, con sus columnas |
| `db_query` | `id`, `text`, `limit` | `{ columns, rows, affected, isTruncated }` |
| `db_cancel` | `id` | Nada; corta la consulta en marcha. Tiene que poder llegar mientras `db_query` espera |
| `db_disconnect` | `id` | Nada |

Para «Estructura», cada columna puede traer además `isNullable`, `defaultValue` y `references`. Los campos exactos están en `backend.ts` y `feature/database/database.ts`.

Todos devuelven `Result<_, String>`: el texto del error se enseña tal cual.

## Tecnologías

| Pieza | Versión |
| --- | --- |
| Tauri (app de escritorio + Rust) | 2.x |
| React | 19.x |
| TypeScript | ~6.0.3 |
| Vite | 8.x |
| Tailwind CSS | 4.x (vía `@tailwindcss/vite`) |
| pnpm | vía Corepack con Node |

## Requisitos

- Node.js (con Corepack para pnpm) y Rust estable.
- Los prerequisitos de Tauri para tu sistema: <https://v2.tauri.app/start/prerequisites/>

## Desarrollo

```bash
pnpm install
pnpm tauri dev   # app de escritorio completa (frontend en http://localhost:1420)
pnpm dev         # solo el frontend con Vite, sin ventana Tauri
```

Build:

```bash
pnpm build       # solo frontend (tsc + vite build)
pnpm tauri build # ejecutable de la app
```

> **Cuidado con WSL/Linux:** no instales dependencias desde WSL sobre este proyecto tal cual. pnpm recrea `node_modules` con binarios nativos de Linux (Rolldown, LightningCSS) y la app deja de arrancar en Windows. Instala y compila siempre del lado de Windows.

## Estructura

```
src/
  App.tsx                        entrada: cabecera + zona de trabajo
  App.css                        tema: variables :root + estilos globales (.btn-svg)
  main.tsx                       monta React con StyleProvider
  components/
    layout/
      workbench.tsx              distribución del IDE
      tool-stripe.tsx            franjas de iconos
      tool-window.tsx            marco común de los paneles
      editor-area.tsx            pestañas, ruta y código
      header-tools.tsx           buscador central y ejecutar/depurar
      status-bar.tsx             barra de estado
      detached-window.tsx        ventana sacada de la principal
      welcome.tsx                pantalla de inicio
      interfaces/                tipos (IOptions, ICommand, IToolWindow…)
    views/                       contenido de cada panel (explorer, git, docs…)
    ui/
      code-editor.tsx            editor de código (CodeMirror)
      editor-importer.tsx        importar ajustes y atajos
      background-picker.tsx      elegir la imagen de fondo
      notice.tsx                 avisos
      command-palette.tsx        buscador de archivos y comandos
      menu-dropdown.tsx          desplegable de los menús
      resize-handle.tsx          separador para redimensionar
      generic-tab.tsx            sistema de pestañas: estado y acciones
      tab-bar.tsx                tira de pestañas
      floating-tab.tsx           marco flotante (mover/redimensionar)
      window-header.tsx          cabecera (logo, menús y herramientas)
      window-controls.tsx        botones de ventana según el SO
      part-tabs.tsx              pestañas arrastrables
      part-menu.tsx              menú para mover una parte
      drag-label.tsx             nombre junto al cursor al arrastrar
      interfaces/generic-tab.ts  tipos (WebviewRect, GenericTabItem…)
      utils/generic-tab-utils.ts utilidades Tauri (crear webview, límites…)
    ux/
      use-svg.tsx                componente de iconos SVG
      os-context.tsx             registro del SO (OsProvider / useOs / detectOs)
  feature/workbench/             estado del IDE, comandos y registro de paneles
  feature/project/               proyectos recientes, tecnologías y bloqueo entre ventanas
  feature/profile/               perfiles
  feature/database/              conexiones y consultas
  feature/workspace/             archivos abiertos y contrato con Rust
  feature/import/                configuración de otros editores
  feature/snippets/              snippets: guardar, importar e insertar
  feature/style/style-context.tsx  tema y ajustes del usuario
  assets/
    css/lateral-nav.module.css   estilos de la barra superior
    data/*.json                  opciones de menu (rightOptions / leftOptions)
    img/favicon.svg              logo
public/svg/icons.svg             sprite de iconos
src-tauri/                       backend Rust / config de Tauri
content/                         archivos fuente del logo (svg, png, ai, psd)
```

## Tema y variables CSS

Los colores del tema de VSCode están en el `:root` de `src/App.css` con el nombre de cada clave del tema: la clave con `.` → `-` y el camelCase intacto. Por ejemplo, `activityBar.background` se usa como:

```css
background-color: var(--activityBar-background); /* #152321 */
color: var(--foreground);                        /* #cbcbcb */
border-bottom: 1px solid var(--titleBar-border); /* en lateral-nav.module.css */
```

Solo están las claves activas del tema (las comentadas con `//` no entraron). Los componentes deben consumir estas variables en lugar de colores sueltos hardcoded. Las variables cortas originales (`--bg-color`, `--text-color`, `--border-color`, `--fg-color`) se mantienen porque `html`, `body>*` y otros estilos todavía las usan.

## IDE recomendado

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
