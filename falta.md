# Lo que falta en DotCode

La interfaz está casi entera; lo que más falta es el backend. Al terminar algo se marca con `[x]` o se borra de aquí.

## 1. Backend en Rust

El front ya llama a estos comandos. Lo que recibe y devuelve cada uno está en `src/feature/workspace/backend.ts` y en el [README](README.md#backend-lo-que-espera-el-front).

### Archivos (lo primero: sin esto no se abre ni se guarda nada)

- [ ] Registrar `tauri-plugin-dialog` en `lib.rs` y dar el permiso `dialog:allow-open`.
- [ ] `list_files`
- [ ] `read_file`
- [ ] `write_file`

### Base de datos

- [ ] `db_connect`, `db_tables`, `db_query` y `db_disconnect`. Se puede empezar por un solo motor; SQLite no necesita servidor.
- [ ] `db_cancel`: tiene que poder llegar mientras `db_query` espera.

### Ventanas

- [ ] Al cerrar la ventana `main` se cierra toda la app, también las abiertas con *Nueva ventana* (`part-ide-*`). Lo hace `on_window_event` en `lib.rs`.

### Aún sin contrato: hay que decidir los comandos y conectar la interfaz

- [ ] Terminal de verdad: hoy solo se ve el panel.
- [ ] Git: estado, cambios, commit, ramas, y `git init` en los proyectos nuevos.
- [ ] Buscar y reemplazar en todo el proyecto: hoy solo busca en los archivos abiertos.
- [ ] Ejecutar y depurar: los botones ya están, desactivados.
- [ ] Servidores de lenguaje (LSP): errores reales, ir a la definición, renombrar y formatear al guardar.
- [ ] Vigilar los archivos que cambian fuera del IDE.
- [ ] Instalar las dependencias de un proyecto nuevo.

## 2. Interfaz

- [ ] Menú con clic derecho en el árbol: crear, renombrar, mover y borrar (menos crear, necesita comandos nuevos en Rust).
- [ ] Editor dividido, con dos archivos a la vez.
- [ ] Atrás y adelante por los sitios visitados.
- [ ] Vista previa de Markdown e imágenes.
- [ ] Comparar archivos (diff).
- [ ] Minimapa.
- [ ] Marcadores.
- [ ] Lista de `TODO`.
- [ ] Pantalla completa.
- [ ] Volver a montar las pestañas web (`generic-tab.tsx`) dentro de la zona del editor.

## 3. Base de datos, para acercarse a DataGrip

- [ ] Aplicar los cambios de una tabla en una transacción: hoy van uno a uno.
- [ ] Índices, claves ajenas y el SQL de creación de cada tabla.
- [ ] Crear y modificar tablas con formularios.
- [ ] Diagrama de tablas.
- [ ] Editar datos de MongoDB y Redis: hoy solo se consultan.
- [ ] Guardar contraseñas en el almacén del sistema: hoy se piden en cada sesión.
- [ ] Importar datos desde CSV.

## 4. Por probar

La interfaz se ha probado en un navegador, con un backend simulado.

- [ ] La app de verdad en Windows, con los comandos de Rust ya hechos.
- [ ] macOS y Linux.
- [ ] Cada motor de base de datos con un servidor real.
- [ ] Importar atajos de dos pasos (`Ctrl+K Ctrl+T`) de otros editores.
