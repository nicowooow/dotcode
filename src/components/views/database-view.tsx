import { useEffect, useRef, useState } from "react";
import styles from "../../assets/css/database.module.css";
import viewStyles from "../../assets/css/views.module.css";
import {
  connectionTitle,
  enginesFor,
  newConnection,
  type IDbConnection,
} from "../../feature/database/database";
import {
  activateTab,
  closeTab,
  connect,
  needsPassword,
  newConsole,
  useConnections,
  useDatabase,
  type IDbTab,
} from "../../feature/database/database-store";
import { SAMPLE_PATH } from "../../feature/project/projects";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { useWorkspace } from "../../feature/workspace/workspace-store";
import { Connection } from "../database/connection";
import { ConnectionForm } from "../database/connection-form";
import { ConsoleTab, TableTab } from "../database/tab-view";
import { ResizeHandle } from "../ui/resize-handle";
import UseSvg from "../ux/use-svg";

/**
 * Base de datos: conexiones con sus tablas, consolas y datos. Acoplado es un
 * panel compacto; en su propia ventana (`isFull`), un cliente completo, con el
 * árbol a un lado, historial y todas las herramientas.
 */
export function DatabaseView() {
  const isFull = Boolean(useWorkbench().detachedWindow);
  const { project, technologies } = useWorkspace();
  const connections = useConnections();
  const { tabs, activeTab, sessions } = useDatabase();
  const [editing, setEditing] = useState<IDbConnection | null>(null);
  const [width, setWidth] = useState(270);
  const [showsHistory, setShowsHistory] = useState(false);

  const tab = tabs.find((item) => item.id === activeTab);
  const connection = connections.find((item) => item.id === tab?.connection);
  const session = connection && sessions[connection.id];

  if (editing && !isFull) {
    return <ConnectionForm key={editing.id} connection={editing} onClose={() => setEditing(null)} />;
  }

  const Tab = tab?.table ? TableTab : ConsoleTab;
  return (
    <div className={styles.view} data-full={isFull || undefined}>
      <div className={styles.layout}>
        <div className={styles.explorer} style={isFull ? { flexBasis: width } : undefined}>
          {editing ? (
            <ConnectionForm
              key={editing.id}
              connection={editing}
              onClose={() => setEditing(null)}
            />
          ) : (
            <div className={viewStyles.padded}>
              {project !== SAMPLE_PATH && (
                <button
                  type="button"
                  className={viewStyles.primaryButton}
                  onClick={() =>
                    setEditing(newConnection(enginesFor(technologies)[0]?.id ?? "postgres"))
                  }
                >
                  Nueva conexión
                </button>
              )}
              {connections.length === 0 && (
                <p className={viewStyles.note}>
                  Conecta la base de datos del proyecto para ver sus tablas y hacer consultas.
                </p>
              )}
              <ul>
                {connections.map((item) => (
                  <Connection
                    key={item.id}
                    connection={item}
                    onEdit={project === SAMPLE_PATH ? undefined : () => setEditing(item)}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
        {isFull && (
          <ResizeHandle side="left" size={width} min={180} max={520} onResize={setWidth} />
        )}
        {(isFull || tab) && (
          <div className={styles.main}>
            {(isFull || tabs.length > 1) && (
              <TabStrip
                tabs={tabs}
                activeTab={activeTab}
                connections={connections}
                newIn={session?.status === "connected" ? connection!.id : null}
                history={
                  isFull
                    ? { isOpen: showsHistory, toggle: () => setShowsHistory(!showsHistory) }
                    : null
                }
              />
            )}
            <div className={styles.work}>
              {tab && connection ? (
                <section aria-label={tab.title} className={styles.console}>
                  {session?.status !== "connected" && (
                    <p className={viewStyles.note}>
                      {connectionTitle(connection)} no está conectada.{" "}
                      {!needsPassword(connection) && (
                        <button
                          type="button"
                          className={styles.link}
                          onClick={() => void connect(connection)}
                        >
                          Conectar
                        </button>
                      )}
                    </p>
                  )}
                  <Tab
                    key={tab.id}
                    tab={tab}
                    connection={connection}
                    tables={session?.tables ?? []}
                    isConnected={session?.status === "connected"}
                    isFull={isFull}
                  />
                </section>
              ) : (
                <p className={viewStyles.emptyNote}>
                  Conecta una base de datos o abre una de sus tablas.
                </p>
              )}
              {isFull && showsHistory && <History connections={connections} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface TabStripProps {
  tabs: IDbTab[];
  activeTab: string | null;
  connections: IDbConnection[];
  /** Conexión para una consola nueva; null si no hay ninguna abierta. */
  newIn: string | null;
  history: { isOpen: boolean; toggle: () => void } | null;
}

function TabStrip({ tabs, activeTab, connections, newIn, history }: TabStripProps) {
  /** Pestaña con algo que perder, a la espera de confirmar su cierre. */
  const [closing, setClosing] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector("[data-active]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeTab]);
  const close = (tab: IDbTab) => {
    const hasWork = tab.edits.length > 0 || (!tab.table && tab.text.trim() !== "");
    if (hasWork && closing !== tab.id) setClosing(tab.id);
    else closeTab(tab.id);
  };
  return (
    <div className={styles.strip}>
      <div ref={listRef} role="tablist" aria-label="Consolas y tablas" className={styles.tabs}>
        {tabs.map((tab) => {
          const owner = connections.find((item) => item.id === tab.connection);
          return (
            <div key={tab.id} className={styles.tab} data-active={tab.id === activeTab || undefined}>
              <button
                type="button"
                role="tab"
                aria-selected={tab.id === activeTab}
                title={owner && `${tab.title} · ${connectionTitle(owner)}`}
                onClick={() => activateTab(tab.id)}
              >
                <UseSvg
                  icon={tab.table ? "database" : "terminal"}
                  titleSvg={tab.table ? "Tabla" : "Consola"}
                  className="size-3.5"
                />
                {tab.title}
                {tab.edits.length > 0 && " ●"}
              </button>
              <button
                type="button"
                aria-label={`Cerrar ${tab.title}`}
                className={styles.close}
                onBlur={() => setClosing(null)}
                onClick={() => close(tab)}
              >
                {closing === tab.id ? (
                  tab.table ? "¿Perder los cambios?" : "¿Borrar lo escrito?"
                ) : (
                  <UseSvg icon="close" titleSvg="Cerrar" className="size-2.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
      {/* Acoplado no cabe: la consola nueva se pide desde la conexión. */}
      {history && (
        <>
          <button
            type="button"
            disabled={newIn === null}
            className={styles.small}
            onClick={() => newConsole(newIn!)}
          >
            Nueva consola
          </button>
          <button
            type="button"
            aria-pressed={history.isOpen}
            className={styles.small}
            onClick={history.toggle}
          >
            Historial
          </button>
        </>
      )}
    </div>
  );
}

/** Lo ejecutado en esta sesión; un clic lo lleva a una consola nueva. */
function History({ connections }: { connections: IDbConnection[] }) {
  const { history } = useDatabase();
  return (
    <aside aria-label="Historial" className={styles.history}>
      {history.length === 0 && <p className={viewStyles.note}>Aún no has ejecutado nada.</p>}
      <ul>
        {history.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              title={item.text}
              disabled={!connections.some(({ id }) => id === item.connection)}
              className={viewStyles.stackedRow}
              onClick={() => newConsole(item.connection, item.text)}
            >
              <code>{item.text}</code>
              <span className={item.isOk ? viewStyles.note : viewStyles.error}>
                {new Date(item.at).toLocaleTimeString()} ·{" "}
                {item.isOk ? `${Math.round(item.time)} ms` : "falló"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
