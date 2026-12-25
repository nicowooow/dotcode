# DotCode

Un IDE / editor de código propio, estilo VSCode, para escritorio. Se construye con Tauri (ventana nativa sin decoraciones) + React, y replica la interfaz y el tema de VSCode: barra superior tipo *titlebar/menubar*, controles de ventana propios y colores definidos como variables CSS con los mismos nombres que el tema de VSCode.

> **Estado: en construcción.** La interfaz del IDE ya está montada con datos de ejemplo; faltan el motor del editor y el backend (archivos, git, terminal y ejecución).

## Qué hay hoy

- **Interfaz del IDE, mezcla de JetBrains y VSCode** (`src/components/layout/workbench.tsx`):
  - Franjas de iconos a ambos lados y paneles redondeados, que se ocultan y se redimensionan: Proyecto, Buscar, Control de código, Terminal, Problemas, Estructura y Documentación.
  - Editor con pestañas, ruta del archivo y código coloreado, **de solo lectura** por ahora.
  - Buscador central (`Shift Shift`), paleta de comandos (`Ctrl+Shift+P`) y barra de estado.
  - Los archivos y problemas son **de ejemplo** (`src/assets/data/sample-workspace.ts`).
- **Paneles y pestañas movibles** (`src/feature/workbench/part-drag.tsx`):
  - Cada panel se arrastra por separado, desde su icono o su cabecera, a la izquierda, a la derecha o abajo. También con clic derecho o el botón «···».
  - Las pestañas se reordenan arrastrándolas.
  - Mientras se arrastra, cada ventana enseña cómo quedaría (`setPreview`); nada cambia hasta soltar y `Escape` lo deshace.
  - Un panel llevado al centro del editor o fuera, o una pestaña alejada de su barra, sale a otra ventana del sistema que sigue al ratón. Sobre otra ventana de DotCode, se une a ella. Al cerrar una ventana separada, su contenido vuelve a la principal.
  - La disposición de los paneles se guarda en `localStorage`; `Ver > Restablecer disposición` la devuelve al inicio.
  - Solo la ventana principal cambia el estado (`layout-reducer.ts`); las separadas le envían acciones por `BroadcastChannel`. Sus permisos están en `capabilities/default.json` (`part-*`).
- **Ajustes** (rueda dentada abajo a la izquierda o `Ctrl+,`): tema, tamaño de letra, números de línea, líneas largas y animaciones. Se aplican al momento en todas las ventanas y se guardan en `localStorage`. La lista de temas y los valores por defecto están en `src/feature/style/settings.ts`; los colores de cada tema, en `App.css`.
- **Importar temas de VSCode e IntelliJ** (Ajustes → *Importar tema…*): admite `.json` y `.vsix` de VSCode, y `.icls`, `.theme.json`, `.jar` y `.zip` de IntelliJ. Todo se traduce a las claves de VSCode que usa `App.css`; lo que el tema no define sale de `claro` u `oscuro`. El código está en `src/feature/style/theme-*.ts`. Si falta un archivo del que depende el tema, se avisa y se puede *Crear con lo que hay*. De la sintaxis se importan los colores, no las cursivas ni negritas.
- **Iconos de VSCode**: los de archivos y carpetas son del tema [Icons](https://marketplace.visualstudio.com/items?itemName=tal7aouy.icons) (MIT, en `public/file-icons/`); los de los paneles, [Codicons](https://github.com/microsoft/vscode-codicons) de Microsoft (CC BY 4.0, en el sprite).
- **Comandos en un solo registro** (`src/feature/workbench/commands.ts`): de ahí salen los menús, la paleta, los atajos y el panel Documentación (`F1`). Un comando sin `run` aparece desactivado.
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

- Editar código: falta integrar un motor de editor.
- Abrir y guardar archivos, git, terminal, ejecutar y depurar (necesitan backend en Rust).
- Volver a montar las pestañas web dentro de la zona del editor.
- Acción al hacer clic en el logo (hoy es solo la imagen).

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
      interfaces/                tipos (IOptions, ICommand, IToolWindow…)
    views/                       contenido de cada panel (explorer, git, docs…)
    ui/
      code-view.tsx              vista del código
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
