import { useSyncExternalStore } from "react";

export interface ISnippet {
  id: string;
  /** Lo que se escribe para insertarlo. */
  prefix: string;
  name: string;
  /** Lenguajes en los que sale (nombres de languages.ts); vacío son todos. */
  languages: string[];
  /** Ver snippet-body.ts. */
  body: string;
}

export const SNIPPETS_KEY = "dotcode.snippets";
/** El que se está escribiendo; guardado para no perderlo ni al recargar. */
const DRAFT_KEY = "dotcode.snippetDraft";
/** Texto de «Editar como código», mientras está abierto. */
const CODE_KEY = "dotcode.snippetCode";

interface ISnippetState {
  snippets: ISnippet[];
  draft: ISnippet | null;
  /** JSON que se está editando; null si se ve la lista. */
  code: string | null;
}

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function load(): ISnippetState {
  const saved = read<ISnippet[]>(SNIPPETS_KEY, []);
  return {
    snippets: Array.isArray(saved) ? saved : [],
    draft: read<ISnippet | null>(DRAFT_KEY, null),
    code: read<string | null>(CODE_KEY, null),
  };
}

let state = load();
const listeners = new Set<() => void>();

function setState(changes: Partial<ISnippetState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

// Los cambios de las otras ventanas llegan por el evento storage.
window.addEventListener("storage", ({ key }) => {
  if (key === SNIPPETS_KEY || key === DRAFT_KEY || key === CODE_KEY) setState(load());
});

export const getSnippets = () => state;

export function useSnippets(): ISnippetState {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, getSnippets);
}

export function setSnippets(snippets: ISnippet[]) {
  try {
    localStorage.setItem(SNIPPETS_KEY, JSON.stringify(snippets));
  } catch {
    throw new Error("No queda espacio para guardar más snippets: borra alguno.");
  }
  setState({ snippets });
}

export function setDraft(draft: ISnippet | null) {
  if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  else localStorage.removeItem(DRAFT_KEY);
  setState({ draft });
}

export function setCode(code: string | null) {
  if (code === null) localStorage.removeItem(CODE_KEY);
  else localStorage.setItem(CODE_KEY, JSON.stringify(code));
  setState({ code });
}

export const newSnippet = (body = "", language?: string): ISnippet => ({
  id: crypto.randomUUID(),
  prefix: "",
  name: "",
  languages: language ? [language] : [],
  body,
});

/** Guarda un snippet nuevo o cambiado. */
export function saveSnippet(snippet: ISnippet) {
  const { snippets } = state;
  setSnippets(
    snippets.some((item) => item.id === snippet.id)
      ? snippets.map((item) => (item.id === snippet.id ? snippet : item))
      : [snippet, ...snippets],
  );
}

export const isForLanguage = (snippet: ISnippet, language: string | undefined) =>
  snippet.languages.length === 0 ||
  (language !== undefined && snippet.languages.includes(language));
