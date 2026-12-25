import { useSyncExternalStore } from "react";
import { windowId } from "../window/native-window";

/** Hace de ruta para el proyecto de ejemplo. */
export const SAMPLE_PATH = "ejemplo:";

export interface IProjectTabs {
  openPaths: string[];
  activePath: string | null;
  closedPaths: string[];
}

/** Proyecto abierto alguna vez, el último primero. */
export interface IProject {
  path: string;
  tabs?: IProjectTabs;
}

const PROJECTS_KEY = "dotcode.projects";
/** Proyecto con el que se cerró DotCode: se vuelve a abrir al iniciar. */
const LAST_KEY = "dotcode.folder";
/** El de esta ventana, para conservarlo al recargar; vacío es el inicio. */
const WINDOW_KEY = `dotcode.windowProject:${windowId}`;
const MAX_PROJECTS = 20;

function load(): IProject[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PROJECTS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let projects = load();
const listeners = new Set<() => void>();

function save(next: IProject[]) {
  projects = next;
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

window.addEventListener("storage", ({ key }) => {
  if (key !== PROJECTS_KEY) return;
  projects = load();
  listeners.forEach((listener) => listener());
});

export const useProjects = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => projects,
  );

/** Apunta que esta ventana tiene abierto un proyecto, o ninguno (null). */
export function rememberProject(path: string | null) {
  const previous = sessionStorage.getItem(WINDOW_KEY);
  sessionStorage.setItem(WINDOW_KEY, path ?? "");
  if (path === null) {
    // Cerrarlo a propósito: la próxima vez se empieza en el inicio.
    if (previous && localStorage.getItem(LAST_KEY) === previous) localStorage.removeItem(LAST_KEY);
    return;
  }
  localStorage.setItem(LAST_KEY, path);
  const current = load();
  const known = current.find((item) => item.path === path) ?? { path };
  save([known, ...current.filter((item) => item !== known)].slice(0, MAX_PROJECTS));
}

/** Proyecto que debe abrir esta ventana al cargar. */
export function initialProject(restoresLast: boolean): string | null {
  const own = sessionStorage.getItem(WINDOW_KEY);
  if (own !== null) return own || null;
  // Una ventana nueva empieza siempre en el inicio.
  return restoresLast && windowId === "main" ? localStorage.getItem(LAST_KEY) : null;
}

export const forgetProject = (path: string) =>
  save(load().filter((item) => item.path !== path));

export function saveTabs(path: string, tabs: IProjectTabs) {
  save(load().map((item) => (item.path === path ? { ...item, tabs } : item)));
}

/** Pestañas con las que quedó un proyecto, quitando los archivos que ya no están. */
export function loadTabs(path: string, paths: string[]): IProjectTabs {
  const tabs = load().find((item) => item.path === path)?.tabs ?? defaultTabs(path);
  const exists = (item: string) => paths.includes(item);
  const openPaths = tabs.openPaths.filter(exists);
  return {
    openPaths,
    activePath:
      tabs.activePath && exists(tabs.activePath) ? tabs.activePath : (openPaths[0] ?? null),
    closedPaths: tabs.closedPaths.filter(exists),
  };
}

const defaultTabs = (path: string): IProjectTabs => ({
  openPaths: path === SAMPLE_PATH ? ["src/main.ts", "src/server.ts"] : [],
  activePath: null,
  closedPaths: [],
});
