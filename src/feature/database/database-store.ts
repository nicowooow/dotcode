import { useSyncExternalStore } from "react";
import {
  sampleConnection,
  sampleQuery,
  sampleTables,
} from "../../assets/data/sample-database";
import { SAMPLE_PATH } from "../project/projects";
import { isMainWindow, sessionId } from "../window/native-window";
import { backend } from "../workspace/backend";
import { getWorkspace, useWorkspace } from "../workspace/workspace-store";
import {
  connectionProblem,
  engineOf,
  type IDbConnection,
  type IDbResult,
  type IDbTable,
} from "./database";
import {
  PAGE_SIZE,
  editStatement,
  isRisky,
  pageQuery,
  type IDbEdit,
  type IDbView,
} from "./database-sql";

/** Lo que se sabe de una conexión mientras está abierta. */
export interface IDbSession {
  status: "connecting" | "connected" | "failed";
  error?: string;
  tables: IDbTable[];
}

/** Pestaña: una consola o, si tiene `table`, los datos de una tabla. */
export interface IDbTab {
  id: string;
  /** Id de su conexión. */
  connection: string;
  title: string;
  table: IDbTable | null;
  /** Lo escrito en la consola. */
  text: string;
  view: IDbView;
  /** Hay otra página detrás de la que se ve. */
  hasMore: boolean;
  /** Cambios de la rejilla sin aplicar. */
  edits: IDbEdit[];
  /** Ejecución en marcha; null si no hay ninguna. */
  run: string | null;
  /** Consultas peligrosas que esperan confirmación. */
  toConfirm: string[] | null;
  result: IDbResult | null;
  /** Lo que tardó, en ms. */
  time: number;
  error: string | null;
}

export interface IDbHistoryItem {
  id: string;
  connection: string;
  text: string;
  isOk: boolean;
  time: number;
  /** Fecha, en ms. */
  at: number;
}

interface IDatabaseState {
  sessions: Record<string, IDbSession>;
  tabs: IDbTab[];
  activeTab: string | null;
  /** Lo ejecutado en esta sesión, lo último primero. */
  history: IDbHistoryItem[];
}

type DatabaseMessage =
  | { type: "hello" }
  | { type: "state"; state: IDatabaseState }
  /** Aparte, para no enviar todos los resultados con cada tecla. */
  | { type: "tab"; id: string; changes: Partial<IDbTab> };

/** Conexiones de cada proyecto, por su ruta. Nunca con contraseñas. */
const CONNECTIONS_KEY = "dotcode.connections";
/** Consolas abiertas de cada proyecto, para no perder lo escrito. */
const CONSOLES_KEY = "dotcode.dbConsoles";
/** Filas que se piden como mucho en cada consulta. */
export const MAX_ROWS = 500;
const MAX_HISTORY = 100;

const emptyState: IDatabaseState = { sessions: {}, tabs: [], activeTab: null, history: [] };

function read<T>(key: string): Record<string, T> {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, T> | null) ?? {};
  } catch {
    return {};
  }
}

let saved = read<IDbConnection[]>(CONNECTIONS_KEY);
let state = emptyState;
/** Contraseñas escritas en esta sesión; solo en la memoria de esta ventana. */
const passwords = new Map<string, string>();

const channel = new BroadcastChannel(`dotcode-db-${sessionId}`);
const post = (message: DatabaseMessage) => channel.postMessage(message);
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function setState(changes: Partial<IDatabaseState>) {
  state = { ...state, ...changes };
  notify();
  post({ type: "state", state });
}

function applyTab(id: string, changes: Partial<IDbTab>) {
  state = {
    ...state,
    tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, ...changes } : tab)),
  };
  notify();
}

export function setTab(id: string, changes: Partial<IDbTab>) {
  applyTab(id, changes);
  post({ type: "tab", id, changes });
  if ("text" in changes) saveConsoles();
}

const getTab = (id: string) => state.tabs.find((tab) => tab.id === id);

function setSession(id: string, session: IDbSession | null) {
  const { [id]: _, ...others } = state.sessions;
  setState({ sessions: session ? { ...others, [id]: session } : others });
}

channel.onmessage = ({ data }: MessageEvent<DatabaseMessage>) => {
  if (data.type === "state") {
    state = data.state;
    notify();
  } else if (data.type === "tab") {
    applyTab(data.id, data.changes);
  } else if (isMainWindow) {
    post({ type: "state", state });
  }
};
if (!isMainWindow) post({ type: "hello" });

window.addEventListener("storage", ({ key }) => {
  if (key !== CONNECTIONS_KEY) return;
  saved = read(CONNECTIONS_KEY);
  notify();
});

const errorText = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

const getDatabase = () => state;
export const useDatabase = () => useSyncExternalStore(subscribe, getDatabase);

const isConnected = (id: string) => state.sessions[id]?.status === "connected";

/** Conexión de la pestaña activa o, si no, cualquiera abierta. */
function activeConnection(): string | null {
  const own = state.tabs.find((tab) => tab.id === state.activeTab)?.connection;
  return own && isConnected(own) ? own : (Object.keys(state.sessions).find(isConnected) ?? null);
}

/** Si hay alguna base de datos conectada. */
export const useHasDatabase = () =>
  useSyncExternalStore(subscribe, () => activeConnection() !== null);

// --- Conexiones ---

const NO_CONNECTIONS: IDbConnection[] = [];
const SAMPLE_CONNECTIONS = [sampleConnection];

function connectionsOf(project: string | null): IDbConnection[] {
  if (project === SAMPLE_PATH) return SAMPLE_CONNECTIONS;
  return (project !== null && saved[project]) || NO_CONNECTIONS;
}

/** Conexiones del proyecto abierto. */
export function useConnections() {
  const { project } = useWorkspace();
  return useSyncExternalStore(subscribe, () => connectionsOf(project));
}

const findConnection = (id: string) =>
  connectionsOf(getWorkspace().project).find((item) => item.id === id);

function saveConnections(connections: IDbConnection[]) {
  const { project } = getWorkspace();
  if (project === null || project === SAMPLE_PATH) return;
  // Otra ventana puede haber guardado las de su proyecto.
  saved = { ...read<IDbConnection[]>(CONNECTIONS_KEY), [project]: connections };
  localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(saved));
  notify();
}

/** Guarda una conexión nueva o cambiada; si estaba abierta, la cierra. */
export async function saveConnection(connection: IDbConnection, password: string) {
  await disconnect(connection.id);
  const connections = connectionsOf(getWorkspace().project);
  const isNew = !connections.some((item) => item.id === connection.id);
  saveConnections(
    isNew
      ? [...connections, connection]
      : connections.map((item) => (item.id === connection.id ? connection : item)),
  );
  if (password) passwords.set(connection.id, password);
  else passwords.delete(connection.id);
}

export async function removeConnection(id: string) {
  await disconnect(id);
  passwords.delete(id);
  saveConnections(connectionsOf(getWorkspace().project).filter((item) => item.id !== id));
  keepTabs((tab) => tab.connection !== id);
}

/** Si hay que pedir la contraseña antes de conectar. */
export const needsPassword = ({ id, engine, user }: IDbConnection) =>
  engineOf(engine).port !== undefined && user !== "" && !passwords.has(id);

export async function connect(connection: IDbConnection, password?: string) {
  const { id, engine, host, port, database, user, tls } = connection;
  const problem = connectionProblem(connection);
  if (problem) {
    setSession(id, { status: "failed", error: problem, tables: [] });
    return;
  }
  if (password !== undefined) passwords.set(id, password);
  setSession(id, { status: "connecting", tables: [] });
  const isCurrent = () => state.sessions[id]?.status === "connecting";
  try {
    let tables = sampleTables;
    if (connection !== sampleConnection) {
      const secret = passwords.get(id) ?? "";
      await backend.dbConnect(id, { engine, host, port, database, user, password: secret, tls });
      tables = await backend.dbTables(id);
    }
    if (isCurrent()) {
      setSession(id, { status: "connected", tables });
      showConsole(id);
    } else if (connection !== sampleConnection) {
      // Se canceló mientras conectaba.
      await backend.dbDisconnect(id).catch(console.error);
    }
  } catch (reason) {
    // Puede ser la contraseña: la próxima vez se vuelve a pedir.
    passwords.delete(id);
    if (isCurrent()) setSession(id, { status: "failed", error: errorText(reason), tables: [] });
  }
}

/** Vuelve a leer las tablas. */
export async function refreshTables(id: string) {
  if (id === sampleConnection.id) return;
  try {
    const tables = await backend.dbTables(id);
    if (state.sessions[id]) setSession(id, { status: "connected", tables });
  } catch (reason) {
    setSession(id, { status: "failed", error: errorText(reason), tables: [] });
  }
}

/** Cierra la conexión. Quedan sus consolas, sin resultados. */
export async function disconnect(id: string) {
  const session = state.sessions[id];
  if (!session) return;
  setSession(id, null);
  setState({
    tabs: state.tabs.map((tab) =>
      tab.connection === id
        ? { ...tab, run: null, toConfirm: null, result: null, error: null }
        : tab,
    ),
  });
  keepTabs((tab) => tab.connection !== id || tab.table === null);
  if (session.status === "connected" && id !== sampleConnection.id) {
    await backend.dbDisconnect(id).catch(console.error);
  }
}

// --- Pestañas ---

type SavedConsole = Pick<IDbTab, "id" | "connection" | "title" | "text">;

function saveConsoles() {
  const { project } = getWorkspace();
  if (project === null) return;
  const consoles = state.tabs
    .filter((tab) => tab.table === null)
    .map(({ id, connection, title, text }): SavedConsole => ({ id, connection, title, text }));
  const all = { ...read<SavedConsole[]>(CONSOLES_KEY), [project]: consoles };
  localStorage.setItem(CONSOLES_KEY, JSON.stringify(all));
}

const newTab = (changes: Partial<IDbTab> & Pick<IDbTab, "connection" | "title">): IDbTab => ({
  id: crypto.randomUUID(),
  table: null,
  text: "",
  view: { where: "", order: null, page: 0 },
  hasMore: false,
  edits: [],
  run: null,
  toConfirm: null,
  result: null,
  time: 0,
  error: null,
  ...changes,
});

function addTab(tab: IDbTab) {
  setState({ tabs: [...state.tabs, tab], activeTab: tab.id });
  saveConsoles();
  return tab;
}

/** Quita las pestañas que no cumplan; si estaba activa, pasa a una vecina. */
function keepTabs(isKept: (tab: IDbTab) => boolean) {
  const index = state.tabs.findIndex((tab) => tab.id === state.activeTab);
  const active = state.tabs[index];
  const tabs = state.tabs.filter(isKept);
  const activeTab =
    active && isKept(active) ? active.id : (tabs[Math.min(index, tabs.length - 1)]?.id ?? null);
  setState({ tabs, activeTab });
  saveConsoles();
}

export const closeTab = (id: string) => keepTabs((tab) => tab.id !== id);
export const activateTab = (id: string) => setState({ activeTab: id });

export function newConsole(connection: string, text = "") {
  const numbers = state.tabs.map((tab) => Number(/^Consola (\d+)$/.exec(tab.title)?.[1] ?? 0));
  return addTab(newTab({ connection, text, title: `Consola ${Math.max(0, ...numbers) + 1}` }));
}

/** Enseña una consola de la conexión: la que haya o una nueva. */
export function showConsole(connection: string) {
  const own = state.tabs.filter((tab) => tab.connection === connection);
  const tab = own.find((item) => item.id === state.activeTab) ?? own.find((item) => !item.table);
  if (tab) activateTab(tab.id);
  else newConsole(connection);
}

/** Abre una tabla en su pestaña y lee la primera página. */
export function openTable(connection: string, table: IDbTable) {
  const isSame = ({ table: other }: IDbTab) =>
    other?.name === table.name && other.schema === table.schema;
  const opened = state.tabs.find((tab) => tab.connection === connection && isSame(tab));
  if (opened) {
    activateTab(opened.id);
    return;
  }
  const { id } = addTab(newTab({ connection, table, title: table.name }));
  void loadPage(id, {});
}

/** Recupera las consolas del proyecto que se acaba de abrir. */
export function openDatabase(project: string) {
  const tabs = (read<SavedConsole[]>(CONSOLES_KEY)[project] ?? []).map(newTab);
  if (tabs.length) setState({ tabs, activeTab: tabs[0].id });
}

/** Al dejar el proyecto no queda ninguna conexión abierta. */
export function closeDatabase() {
  for (const [id, { status }] of Object.entries(state.sessions)) {
    if (status === "connected" && id !== sampleConnection.id) {
      void backend.dbDisconnect(id).catch(console.error);
    }
  }
  passwords.clear();
  setState(emptyState);
}

// --- Consultas ---

/** Envía una consulta y la apunta en el historial. */
async function send(connection: string, text: string, limit: number) {
  const start = performance.now();
  const record = (isOk: boolean) => {
    const time = performance.now() - start;
    const item = { id: crypto.randomUUID(), connection, text, isOk, time, at: Date.now() };
    setState({ history: [item, ...state.history].slice(0, MAX_HISTORY) });
  };
  try {
    const result =
      connection === sampleConnection.id
        ? sampleQuery(text)
        : await backend.dbQuery(connection, text, limit);
    record(true);
    return result;
  } catch (reason) {
    record(false);
    throw reason;
  }
}

/**
 * Ejecuta consultas en una pestaña, una tras otra, hasta que falle alguna.
 * Queda el resultado de la última. Si hay alguna peligrosa, espera a
 * `isConfirmed`.
 */
export async function runInTab(tabId: string, texts: string[], isConfirmed = false) {
  const tab = getTab(tabId);
  const connection = tab && findConnection(tab.connection);
  if (!connection || !texts.length || tab.run || !isConnected(connection.id)) return;
  if (!isConfirmed && texts.some((text) => isRisky(connection.engine, text))) {
    setTab(tabId, { toConfirm: texts, error: null });
    return;
  }
  const run = crypto.randomUUID();
  const isCurrent = () => getTab(tabId)?.run === run;
  setTab(tabId, { run, toConfirm: null, error: null });
  const start = performance.now();
  try {
    let result: IDbResult | null = null;
    for (const text of texts) {
      result = await send(connection.id, text, MAX_ROWS);
      if (!isCurrent()) return;
    }
    const time = performance.now() - start;
    if (tab.table && result) {
      const hasMore = result.rows.length > PAGE_SIZE;
      const rows = result.rows.slice(0, PAGE_SIZE);
      setTab(tabId, { run: null, time, hasMore, edits: [], result: { ...result, rows } });
    } else {
      setTab(tabId, { run: null, time, result });
    }
  } catch (reason) {
    if (isCurrent()) setTab(tabId, { run: null, result: null, error: errorText(reason) });
  }
  // Crear o borrar tablas cambia el árbol.
  if (texts.some((text) => /\b(create|drop|alter|rename)\b/i.test(text))) {
    await refreshTables(connection.id);
  }
}

/** Deja de esperar y pide al motor que la corte. */
export function cancelRun(tab: IDbTab) {
  setTab(tab.id, { run: null, error: "Consulta cancelada." });
  if (tab.connection !== sampleConnection.id) {
    void backend.dbCancel(tab.connection).catch((reason) => {
      setTab(tab.id, {
        error: `No se pudo cortar: puede seguir en el servidor. ${errorText(reason)}`,
      });
    });
  }
}

/** Lee una página de la tabla de una pestaña, con otro filtro u orden si se da. */
export async function loadPage(tabId: string, changes: Partial<IDbView>) {
  const tab = getTab(tabId);
  const connection = tab && findConnection(tab.connection);
  if (!tab?.table || !connection) return;
  const view = { ...tab.view, ...changes };
  setTab(tabId, { view });
  try {
    await runInTab(tabId, [pageQuery(connection.engine, tab.table, view)]);
  } catch {
    // Solo falla antes de ejecutar: el filtro de MongoDB no es JSON.
    setTab(tabId, { error: 'El filtro tiene que ser JSON, como { "edad": 18 }.' });
  }
}

/**
 * Aplica los cambios de la rejilla, uno a uno. Si uno falla se para: los
 * anteriores ya están hechos y los demás siguen pendientes.
 */
export async function applyEdits(tabId: string) {
  const tab = getTab(tabId);
  const connection = tab && findConnection(tab.connection);
  if (!tab?.table || !tab.result || !connection || tab.run) return;
  const { table, result, edits } = tab;
  const run = crypto.randomUUID();
  setTab(tabId, { run, error: null });
  try {
    for (const edit of edits) {
      const text = editStatement(connection.engine, table, result, edit);
      const { affected } = await send(connection.id, text, MAX_ROWS);
      const current = getTab(tabId);
      if (current?.run !== run) return;
      if (affected === 0) throw new Error("Una fila ya no existe o ha cambiado. Actualiza la tabla.");
      setTab(tabId, { edits: current.edits.filter((item) => item.id !== edit.id) });
    }
    setTab(tabId, { run: null });
    await loadPage(tabId, {});
  } catch (reason) {
    setTab(tabId, { run: null, error: errorText(reason) });
  }
}

/** Ejecuta lo seleccionado en el editor de código, en una pestaña para eso. */
export function runFromEditor(text: string) {
  const connection = activeConnection();
  if (!connection) return;
  const id = `editor:${connection}`;
  if (getTab(id)) {
    setTab(id, { text });
    activateTab(id);
  } else {
    addTab(newTab({ id, connection, title: "Del editor", text }));
  }
  void runInTab(id, [text]);
}
