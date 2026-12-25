import { useEffect } from "react";
import styles from "../../assets/css/editor.module.css";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import { filePart } from "../../feature/workbench/layout-reducer";
import { useStyle } from "../../feature/style/style-context";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { loadDocument, useWorkspace } from "../../feature/workspace/workspace-store";
import { CodeEditor } from "../ui/code-editor";
import { PartTabs } from "../ui/part-tabs";

/** Comandos que se ofrecen cuando no hay archivos abiertos. */
const WELCOME_COMMANDS = [
  "file.openFolder",
  "nav.searchEverywhere",
  "nav.goToFile",
  "nav.commands",
  "view.docs",
];

/** Un archivo: su ruta y su código. Sirve para cualquier ventana. */
export function FileView({ path }: { path: string }) {
  const { root, docs, errors, isReady } = useWorkspace();
  const { settings } = useStyle();
  const document = docs[path];
  const error = errors[path];

  useEffect(() => {
    if (isReady && !document && !error) void loadDocument(path);
  }, [root, path, document, error, isReady]);

  return (
    <>
      {settings.breadcrumbs && (
        <div className={styles.breadcrumbs}>{path.split("/").join(" › ")}</div>
      )}
      {isReady && document ? (
        <CodeEditor key={`${root}/${path}`} path={path} text={document.text} />
      ) : (
        <p role="status" className={styles.message}>
          {error ? `No se pudo abrir. ${error}` : "Abriendo…"}
        </p>
      )}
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
                {command.keys && <kbd>{command.keys}</kbd>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
