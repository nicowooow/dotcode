import { EditorView, type Command } from "@codemirror/view";
import { applySnippet } from "../snippets/snippet-completion";

/** Editor visible en esta ventana, para los comandos que actúan sobre él. */
let active: { view: EditorView; path: string } | null = null;

export function registerEditor(view: EditorView, path: string) {
  active = { view, path };
  return () => {
    if (active?.view === view) active = null;
  };
}

/** Ejecuta un comando en el editor que tiene el foco o, si no, en el del archivo. */
export function runInEditor(command: Command) {
  const element = document.activeElement?.closest<HTMLElement>(".cm-editor");
  const view = (element && EditorView.findFromDOM(element)) ?? active?.view;
  if (!view) return;
  view.focus();
  command(view);
}

/** Inserta un snippet en el cursor; false si aquí no hay ningún editor. */
export function insertInEditor(body: string): boolean {
  if (!active) return false;
  const { view, path } = active;
  const { from, to } = view.state.selection.main;
  view.focus();
  applySnippet(view, path, body, from, to);
  return true;
}

/** Archivo visible y lo que tiene seleccionado. */
export function getSelectedCode() {
  if (!active) return null;
  const { state } = active.view;
  const { from, to } = state.selection.main;
  // Desde el principio de la línea, para conocer la sangría.
  const line = state.doc.lineAt(from);
  const start = line.text.slice(0, from - line.from).trim() ? from : line.from;
  return { path: active.path, text: from === to ? "" : state.sliceDoc(start, to) };
}
