import { useSyncExternalStore } from "react";
import { SETTINGS_KEY } from "../style/settings";
import { SNIPPETS_KEY } from "../snippets/snippet-store";
import { LAYOUT_KEY } from "../workbench/layout-reducer";

/** Perfil: unos ajustes y atajos, unos snippets y una disposición de paneles. */
export interface IProfile {
  id: string;
  name: string;
}

interface IProfiles {
  active: string;
  list: IProfile[];
}

export const PROFILES_KEY = "dotcode.profiles";
/** Lo que guarda cada perfil. El activo está en sus claves de siempre. */
const PROFILE_DATA = [SETTINGS_KEY, SNIPPETS_KEY, LAYOUT_KEY];
const dataKey = (id: string) => `dotcode.profile:${id}`;

function load(): IProfiles {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? "null") as IProfiles | null;
    if (saved?.list.some((item) => item.id === saved.active)) return saved;
  } catch {
    /* guardado ilegible: se empieza con el principal */
  }
  return { active: "main", list: [{ id: "main", name: "Principal" }] };
}

let profiles = load();
const listeners = new Set<() => void>();

window.addEventListener("storage", ({ key }) => {
  if (key !== PROFILES_KEY) return;
  profiles = load();
  listeners.forEach((listener) => listener());
});

/** Guarda un valor y avisa a esta ventana igual que a las demás. */
function write(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new StorageEvent("storage", { key }));
}

export const useProfiles = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => profiles,
  );

const snapshot = () =>
  JSON.stringify(PROFILE_DATA.map((key) => localStorage.getItem(key)));

export function switchProfile(id: string) {
  const { active, list } = load();
  if (id === active) return;
  const next = JSON.parse(localStorage.getItem(dataKey(id)) ?? "[]") as (string | null)[];
  localStorage.setItem(dataKey(active), snapshot());
  PROFILE_DATA.forEach((key, index) => write(key, next[index] ?? null));
  // La copia del activo sobra: manda lo que hay en las claves de siempre.
  localStorage.removeItem(dataKey(id));
  write(PROFILES_KEY, JSON.stringify({ active: id, list }));
}

/** Crea un perfil igual que el actual y cambia a él. */
export function createProfile(name: string) {
  const { active, list } = load();
  const id = crypto.randomUUID();
  localStorage.setItem(dataKey(id), snapshot());
  write(PROFILES_KEY, JSON.stringify({ active, list: [...list, { id, name }] }));
  switchProfile(id);
}

export function renameProfile(id: string, name: string) {
  const { active, list } = load();
  const renamed = list.map((item) => (item.id === id ? { ...item, name } : item));
  write(PROFILES_KEY, JSON.stringify({ active, list: renamed }));
}

/** Borra un perfil con sus ajustes; el activo no se puede. */
export function removeProfile(id: string) {
  const { active, list } = load();
  if (id === active) return;
  localStorage.removeItem(dataKey(id));
  write(PROFILES_KEY, JSON.stringify({ active, list: list.filter((item) => item.id !== id) }));
}

/** Si otro perfil, aparte del activo, usa una imagen de fondo. */
export const isImageInOtherProfile = (imageId: string) =>
  load().list.some(({ id }) => localStorage.getItem(dataKey(id))?.includes(imageId));
