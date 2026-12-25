import styles from "../../assets/css/editor.module.css";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import { filePart } from "../../feature/workbench/layout-reducer";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { CodeView } from "../ui/code-view";
import { PartTabs } from "../ui/part-tabs";

/** Comandos que se ofrecen cuando no hay archivos abiertos. */
const WELCOME_COMMANDS = [
  "nav.searchEverywhere",
  "nav.goToFile",
  "nav.commands",
  "view.docs",
];

/** Un archivo: su ruta y su código. Sirve para cualquier ventana. */
export function FileView({ path }: { path: string }) {
  const { files, state, openFile } = useWorkbench();
  const file = files.find((item) => item.path === path);
  if (!file) return null;
  return (
    <>
      <div className={styles.breadcrumbs}>{path.split("/").join(" › ")}</div>
      <CodeView
        file={file}
        cursorLine={state.cursorLines[path] ?? 1}
        onLineClick={(line) => openFile(path, line)}
      />
    </>
  );
}

/** Zona central de la ventana principal: pestañas y archivo activo. */
export function EditorArea() {
  const { state, commands } = useWorkbench();
  const { openPaths, activePath } = state;

  return (
    <section aria-label="Editor" className={styles.editor}>
      {/* La barra se ve aunque esté vacía: ahí se sueltan las pestañas. */}
      <div data-drop-area className={tabBarStyles.tabBar}>
        <PartTabs
          parts={openPaths.map(filePart)}
          active={activePath ? filePart(activePath) : null}
        />
      </div>
      {activePath ? (
        <FileView path={activePath} />
      ) : (
        <div className={styles.welcome}>
          {WELCOME_COMMANDS.map((id) => {
            const command = commands.find((item) => item.id === id)!;
            return (
              <button key={id} type="button" onClick={command.run}>
                <span>{command.title}</span>
                <kbd>{command.keys}</kbd>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
