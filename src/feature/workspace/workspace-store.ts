import { useSyncExternalStore } from "react";
import { sampleFiles } from "../../assets/data/sample-workspace";
import { claimProject, ownProject } from "../project/project-lock";
import { SAMPLE_PATH, initialProject, rememberProject } from "../project/projects";
import {
  PROJECT_FILE,
  detectTechnologies,
  parseTechnologies,
  projectConfig,
  starterFiles,
} from "../project/technologies";
import { readValue, writeValue } from "../storage/idb";
import { getSettings } from "../style/settings";
import { isMainWindow, sessionId } from "../window/native-window";
import { backend } from "./backend";

/** Archivo abierto. En memoria el texto siempre usa "\n". */
export interface IDocument {
  text: string;
  /** Texto que hay en el disco, hasta donde sabemos. */
  saved: string;
  /** Fin de línea del archivo, para no cambiarlo al guardar. */
  eol: "\n" | "\r\n";
}

export interface INotice {
  text: string;
  actions?: { label: string; run: () => void }[];
}

interface ISharedState {
  /** Proyecto abierto: su carpeta o SAMPLE_PATH; null es la pantalla de inicio. */
  project: string | null;
  /** Carpeta del proyecto; null en el de ejemplo, que no está en el disco. */
  root: string | null;
  /** Tecnologías del proyecto: ids de technologies.ts. */
  technologies: string[];
  /** Rutas de todos los archivos, relativas a la carpeta. */
  paths: string[];
  docs: Record<string, IDocument>;
}

export interface IWorkspace extends ISharedState {
  /** Falso mientras se recupera la carpeta de la última sesión. */
  isReady: boolean;
  /** Por qué no se pudo abrir cada archivo. */
  errors: Record<string, string>;
  /** Aviso de esta ventana. */
  notice: INotice | null;
}

type WorkspaceMessage =
  | { type: "hello" }
  | { type: "snapshot"; shared: ISharedState }
  /** Una ventana separada pide a la principal que abra un proyecto. */
  | { type: "openProject"; path: string }
  | { type: "document"; root: string | null; path: string; document: IDocument };

/** Lo que se espera al recargar a que la página anterior suelte el proyecto. */
const RELOAD_WAIT_MS = 2000;
/** Espera tras escribir antes de guardar la copia de seguridad, en ms. */
const BACKUP_DELAY_MS = 400;

const channel = new BroadcastChannel(`dotcode-files-${sessionId}`);
const post = (message: WorkspaceMessage) => channel.postMessage(message);
const listeners = new Set<() => void>();
const loading = new Set<string>();

const noProject: ISharedState = {
  project: null,
  root: null,
  technologies: [],
  paths: [],
  docs: {},
};

const samplePaths = sampleFiles.map((file) => file.path);
const sampleState = (): ISharedState => ({
  project: SAMPLE_PATH,
  root: null,
  // Con SQL, para que se pueda ver el panel Base de datos.
  technologies: [...detectTechnologies(samplePaths), "sql"],
  paths: samplePaths,
  docs: Object.fromEntries(
    sampleFiles.map(({ path, content }) => [
      path,
      { text: content, saved: content, eol: "\n" as const },
    ]),
  ),
});

let state: IWorkspace = {
  ...noProject,
  isReady: false,
  errors: {},
  notice: null,
};

function setState(changes: Partial<IWorkspace>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

export const getWorkspace = () => state;

/** Cambia algo de lo que comparten las ventanas y se lo envía a las demás. */
function share(changes: Partial<ISharedState>) {
  setState(changes);
  const { project, root, technologies, paths, docs } = state;
  post({ type: "snapshot", shared: { project, root, technologies, paths, docs } });
}

export function useWorkspace(): IWorkspace {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, getWorkspace);
}

export const isDirty = (document: IDocument | undefined) =>
  document !== undefined && document.text !== document.saved;

/** Nombre visible de la carpeta abierta. */
export const folderName = (root: string | null) =>
  root === null || root === SAMPLE_PATH ? "ejemplo" : (root.split(/[\\/]/).filter(Boolean).pop() ?? root);

export const showNotice = (notice: INotice | null) => setState({ notice });
const errorText = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

const toDocument = (raw: string): IDocument => {
  const text = raw.replace(/\r\n?/g, "\n");
  return { text, saved: text, eol: raw.includes("\r\n") ? "\r\n" : "\n" };
};

// --- Copia de seguridad: lo que no se ha guardado sobrevive a un cierre ---

const backupKey = (root: string) => `unsaved:${root}`;
let backupTimer: ReturnType<typeof setTimeout> | undefined;

export async function backUp() {
  clearTimeout(backupTimer);
  backupTimer = undefined;
  const { root, docs } = state;
  if (root === null) return;
  const unsaved = Object.entries(docs).filter(([, document]) => isDirty(document));
  await writeValue(
    backupKey(root),
    unsaved.length ? Object.fromEntries(unsaved) : undefined,
  );
}

/** Solo la principal hace la copia: recibe los cambios de todas. */
function scheduleBackup() {
  if (!isMainWindow) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => void backUp().catch(console.error), BACKUP_DELAY_MS);
}

// --- Documentos ---

function applyDocument(path: string, document: IDocument) {
  setState({ docs: { ...state.docs, [path]: document } });
  scheduleBackup();
}

function setDocument(path: string, document: IDocument) {
  applyDocument(path, document);
  post({ type: "document", root: state.root, path, document });
}

export function editDocument(path: string, text: string) {
  const document = state.docs[path];
  if (!document || document.text === text) return;
  setDocument(path, { ...document, text });
  clearTimeout(autoSaveTimers.get(path));
  if (getSettings().autoSave !== "delay") return;
  autoSaveTimers.set(
    path,
    setTimeout(() => autoSave(path), getSettings().autoSaveDelay),
  );
}

const autoSaveTimers = new Map<string, ReturnType<typeof setTimeout>>();

function autoSave(path: string) {
  // El proyecto de ejemplo no tiene dónde guardarse.
  if (state.root !== null && isDirty(state.docs[path])) {
    void saveDocument(path, { isAuto: true });
  }
}

/** Lo que piden los ajustes al guardar a mano. */
function tidy(text: string): string {
  const { trimOnSave, finalNewline } = getSettings();
  const trimmed = trimOnSave ? text.replace(/[ \t]+$/gm, "") : text;
  return finalNewline && trimmed && !trimmed.endsWith("\n") ? `${trimmed}\n` : trimmed;
}

/** Lee un archivo del disco si aún no está abierto. */
export async function loadDocument(path: string) {
  const { root } = state;
  if (root === null || state.docs[path] || loading.has(path)) return;
  loading.add(path);
  try {
    const document = toDocument(await backend.readFile(root, path));
    if (state.root !== root || state.docs[path]) return;
    const errors = { ...state.errors };
    delete errors[path];
    setState({ errors });
    setDocument(path, document);
  } catch (reason) {
    if (state.root === root) {
      setState({ errors: { ...state.errors, [path]: errorText(reason) } });
    }
  } finally {
    loading.delete(path);
  }
}

/**
 * Guarda un archivo. Si cambió en el disco desde que se leyó, pregunta
 * antes de pisarlo, salvo con `overwrite`. El guardado automático
 * (`isAuto`) no retoca el texto: se podría estar escribiendo en él.
 */
export async function saveDocument(
  path: string,
  { overwrite = false, isAuto = false } = {},
) {
  const { root } = state;
  const document = state.docs[path];
  if (!document) return;
  clearTimeout(autoSaveTimers.get(path));
  const { eol } = document;
  const text = isAuto ? document.text : tidy(document.text);
  if (root === null) {
    setDocument(path, { ...document, text, saved: text });
    showNotice({ text: "Es el proyecto de ejemplo: el cambio no se guarda en el disco." });
    return;
  }
  try {
    // Si ya no se puede leer (borrado, por ejemplo), se vuelve a crear.
    const onDisk = overwrite
      ? null
      : await backend.readFile(root, path).then(toDocument, () => null);
    if (onDisk && onDisk.text !== document.saved && onDisk.text !== text) {
      showNotice({
        text: `${path} ha cambiado fuera de DotCode.`,
        actions: [
          { label: "Guardar el mío", run: () => void saveDocument(path, { overwrite: true }) },
          { label: "Usar el del disco", run: () => setDocument(path, onDisk) },
        ],
      });
      return;
    }
    await backend.writeFile(root, path, eol === "\n" ? text : text.replace(/\n/g, eol));
    // Mientras se guardaba se ha podido seguir escribiendo o cambiar de carpeta.
    if (state.root !== root) return;
    const current = state.docs[path];
    const isSame = current.text === document.text;
    setDocument(path, { ...current, text: isSame ? text : current.text, saved: text });
    if (!isAuto) showNotice(null);
  } catch (reason) {
    showNotice({ text: `No se pudo guardar ${path}. ${errorText(reason)}` });
  }
}

export async function saveAll() {
  for (const path of Object.keys(state.docs)) {
    if (isDirty(state.docs[path])) await saveDocument(path);
  }
}

/** Por qué no vale una ruta para un archivo nuevo; null si vale. */
export function pathProblem(path: string): string | null {
  const parts = path.split("/");
  if (parts.some((part) => !part.trim())) return "Escribe la ruta y el nombre, como src/nuevo.ts.";
  if (parts.some((part) => /^\.{1,2}$|[<>:"|?*\\]|[. ]$/.test(part))) {
    return "La ruta tiene algo que no se puede usar en un nombre.";
  }
  return null;
}

/** Crea un archivo vacío; si ya existe, no lo toca. False si falla. */
export async function createFile(path: string): Promise<boolean> {
  const { root } = state;
  if (state.paths.includes(path)) return true;
  try {
    if (root !== null) {
      // Puede existir sin estar en la lista: en node_modules, por ejemplo.
      const exists = await backend.readFile(root, path).then(
        () => true,
        () => false,
      );
      if (!exists) await backend.writeFile(root, path, "");
      if (state.root !== root) return false;
      if (exists) return true;
    }
    const document: IDocument = { text: "", saved: "", eol: "\n" };
    share({ paths: [...state.paths, path], docs: { ...state.docs, [path]: document } });
    return true;
  } catch (reason) {
    showNotice({ text: `No se pudo crear ${path}. ${errorText(reason)}` });
    return false;
  }
}

/** Al volver a DotCode, recoge lo que otro programa haya cambiado. */
async function refresh() {
  const { root } = state;
  if (root === null || !state.isReady) return;
  const paths = await backend.listFiles(root).catch(() => null);
  if (paths && state.root === root && paths.join("\n") !== state.paths.join("\n")) {
    share({ paths });
  }
  for (const path of Object.keys(state.docs)) {
    const raw = await backend.readFile(root, path).catch(() => null);
    if (raw === null || state.root !== root) continue;
    const current = state.docs[path];
    const onDisk = toDocument(raw);
    // Lo que no está guardado no se toca: se avisará al guardar.
    if (!isDirty(current) && current.saved !== onDisk.saved) setDocument(path, onDisk);
  }
}

// --- Proyecto ---

let release: (() => void) | undefined;

/** Lee una carpeta y recupera lo que quedó en ella sin guardar. */
async function readFolder(root: string) {
  const docs = (await readValue<ISharedState["docs"]>(backupKey(root))) ?? {};
  let notice: INotice | null = null;
  const paths = await backend.listFiles(root).catch((reason) => {
    // Sin la carpeta aún se puede ver y guardar lo que quedó a medias.
    if (!Object.keys(docs).length) throw reason;
    notice = { text: `No se pudo abrir ${root}. ${errorText(reason)}` };
    return Object.keys(docs);
  });
  const config = await backend.readFile(root, PROJECT_FILE).catch(() => "");
  const technologies = parseTechnologies(config) ?? detectTechnologies(paths);
  return { project: root, root, technologies, paths, docs, notice };
}

/** Cambia el proyecto de esta ventana. Falla si no se puede leer. */
async function switchProject(path: string, waitMs = 0) {
  if (path === state.project) return;
  const isSample = path === SAMPLE_PATH;
  const nextRelease = isSample ? () => {} : await claimProject(path, waitMs);
  if (!nextRelease) throw new Error(`${folderName(path)} ya está abierto en otra ventana.`);
  try {
    const next = isSample ? sampleState() : await readFolder(path);
    await backUp();
    release?.();
    release = nextRelease;
    ownProject(path);
    rememberProject(path);
    setState({ isReady: true, errors: {}, notice: null, ...next });
    share({});
  } catch (reason) {
    nextRelease();
    throw reason;
  }
}

/** Abre un proyecto en la ventana principal; si falla, avisa. */
export async function openProject(path: string, waitMs = 0) {
  if (!isMainWindow) {
    post({ type: "openProject", path });
    return;
  }
  try {
    await switchProject(path, waitMs);
  } catch (reason) {
    showNotice({ text: `No se pudo abrir el proyecto. ${errorText(reason)}` });
  }
}

/** Pide una carpeta y la abre. */
export async function chooseFolder() {
  try {
    const root = await backend.pickFolder();
    if (root !== null) await openProject(root);
  } catch (reason) {
    showNotice({ text: errorText(reason) });
  }
}

/** Vuelve a la pantalla de inicio. Lo no guardado se recupera al reabrir. */
export async function closeProject() {
  await backUp().catch(console.error);
  release?.();
  release = undefined;
  ownProject(null);
  rememberProject(null);
  setState({ ...noProject, errors: {}, notice: null });
  share({});
}

/** Une una carpeta y un nombre con el separador que ya use la carpeta. */
export const joinPath = (folder: string, name: string) =>
  `${folder.replace(/[\\/]+$/, "")}${folder.includes("\\") ? "\\" : "/"}${name}`;

/** Crea la carpeta de un proyecto con sus archivos de inicio y la abre. */
export async function createProject(name: string, location: string, technologies: string[]) {
  if (name.includes("/") || pathProblem(name)) {
    throw new Error("El nombre tiene algo que no se puede usar en una carpeta.");
  }
  const root = joinPath(location, name);
  // Si no existe, que es lo normal, no se puede leer.
  const existing = await backend.listFiles(root).catch(() => []);
  if (existing.length) {
    throw new Error(`${root} ya tiene archivos. Elige otro nombre o ábrela con «Abrir».`);
  }
  for (const [path, text] of Object.entries(starterFiles(name, technologies))) {
    await backend.writeFile(root, path, text);
  }
  await switchProject(root);
}

/** Cambia las tecnologías del proyecto abierto y las guarda en él. */
export async function setTechnologies(technologies: string[]) {
  const { root } = state;
  if (root !== null) await backend.writeFile(root, PROJECT_FILE, projectConfig(technologies));
  if (state.root === root) share({ technologies });
}

async function restoreSession() {
  const path = initialProject(getSettings().restoreFolder);
  if (path) await openProject(path, RELOAD_WAIT_MS);
  setState({ isReady: true });
  share({});
}

channel.onmessage = ({ data }: MessageEvent<WorkspaceMessage>) => {
  if (data.type === "hello") {
    if (isMainWindow && state.isReady) share({});
  } else if (data.type === "openProject") {
    if (isMainWindow) void openProject(data.path);
  } else if (data.type === "snapshot") {
    // Antes de cambiar de carpeta, la copia pendiente de la anterior.
    if (backupTimer !== undefined) void backUp().catch(console.error);
    const isSame = data.shared.root === state.root;
    setState({ ...data.shared, isReady: true, errors: isSame ? state.errors : {} });
  } else if (data.root === state.root) {
    applyDocument(data.path, data.document);
  }
};

window.addEventListener("blur", () => {
  if (getSettings().autoSave === "blur") Object.keys(state.docs).forEach(autoSave);
});

if (isMainWindow) {
  void restoreSession();
  window.addEventListener("focus", () => void refresh());
  window.addEventListener("pagehide", () => void backUp().catch(console.error));
} else {
  post({ type: "hello" });
}
