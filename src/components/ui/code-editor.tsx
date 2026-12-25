import { Annotation, Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEffect, useRef } from "react";
import styles from "../../assets/css/editor.module.css";
import { snippetCompletion } from "../../feature/snippets/snippet-completion";
import { useStyle } from "../../feature/style/style-context";
import { loadTextmate } from "../../feature/style/textmate";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { registerEditor } from "../../feature/workspace/active-editor";
import { languageOf } from "../../feature/workspace/languages";
import { editDocument, getWorkspace } from "../../feature/workspace/workspace-store";
import {
  baseExtensions,
  basicHighlight,
  highlightSlot,
  languageSlot,
  settingsExtensions,
  settingsSlot,
  textChanges,
} from "./utils/editor-setup";
import { textmateHighlight } from "./utils/textmate-highlight";

/** Marca los cambios que vienen de fuera del editor. */
const External = Annotation.define<boolean>();
const listenerSlot = new Compartment();

/** Estado de cada archivo al cambiar de pestaña: cursor, historial y pliegues. */
const states = new Map<string, EditorState>();
/** Último salto (state.jump) que ya se ha hecho en esta ventana. */
let doneJump = 0;

function goToLine(view: EditorView, line: number) {
  const { doc } = view.state;
  const { from } = doc.line(Math.min(Math.max(line, 1), doc.lines));
  view.dispatch({
    selection: { anchor: from },
    effects: EditorView.scrollIntoView(from, { y: "center" }),
  });
}

/** Editor de un archivo ya leído. Se monta uno por archivo (key={path}). */
export function CodeEditor({ path, text }: { path: string; text: string }) {
  const { state, dispatch } = useWorkbench();
  const { settings } = useStyle();
  const { theme } = settings;
  const parentRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(null);
  const dispatchRef = useRef(dispatch);
  useEffect(() => {
    dispatchRef.current = dispatch;
  });
  const initialLine = useRef(state.cursorLines[path] ?? 1);

  useEffect(() => {
    const key = `${getWorkspace().root}\n${path}`;
    const cached = states.get(key);
    let line = initialLine.current;
    // Va en su hueco porque el estado guardado trae el del montaje anterior.
    const listener = EditorView.updateListener.of((update) => {
      const isExternal = update.transactions.some((item) => item.annotation(External));
      if (update.docChanged && !isExternal) {
        editDocument(path, update.state.doc.toString());
      }
      const next = update.state.doc.lineAt(update.state.selection.main.head).number;
      if (next === line) return;
      line = next;
      dispatchRef.current({ type: "setCursor", path, line });
    });
    const initial =
      cached ??
      EditorState.create({
        doc: getWorkspace().docs[path]?.text ?? "",
        extensions: [
          baseExtensions,
          snippetCompletion(path),
          listenerSlot.of([]),
          settingsSlot.of([]),
          languageSlot.of([]),
          highlightSlot.of(basicHighlight),
        ],
      });
    const view = new EditorView({ parent: parentRef.current!, state: initial });
    view.dispatch({ effects: listenerSlot.reconfigure(listener) });
    viewRef.current = view;
    const unregister = registerEditor(view, path);
    if (!cached) goToLine(view, initialLine.current);
    view.focus();

    let isAlive = true;
    void languageOf(path)
      ?.load()
      .then((support) => {
        if (isAlive) view.dispatch({ effects: languageSlot.reconfigure(support) });
      })
      .catch(console.error);

    return () => {
      isAlive = false;
      states.set(key, view.state);
      unregister();
      view.destroy();
      viewRef.current = null;
    };
  }, [path]);

  // Los ajustes, al montar y cada vez que cambian. La letra va por CSS,
  // pero el editor tiene que volver a medirse.
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: settingsSlot.reconfigure(settingsExtensions(settings)),
    });
    viewRef.current?.requestMeasure();
  }, [path, settings]);

  // Colores del código, con las gramáticas y las reglas del tema de VSCode.
  useEffect(() => {
    let isAlive = true;
    loadTextmate(path, theme)
      .then((textmate) => {
        if (!isAlive) return;
        viewRef.current?.dispatch({
          effects: highlightSlot.reconfigure(
            textmate ? textmateHighlight(textmate) : basicHighlight,
          ),
        });
      })
      .catch(console.error);
    return () => {
      isAlive = false;
    };
  }, [path, theme]);

  // Texto cambiado desde fuera: otra ventana o el disco.
  useEffect(() => {
    const view = viewRef.current;
    const current = view?.state.doc.toString();
    if (!view || current === undefined || current === text) return;
    view.dispatch({
      changes: textChanges(current, text),
      annotations: External.of(true),
    });
  }, [path, text]);

  // Saltos pedidos desde Buscar, Estructura o Problemas.
  const { jump } = state;
  useEffect(() => {
    if (jump?.path !== path || jump.id === doneJump || !viewRef.current) return;
    doneJump = jump.id;
    goToLine(viewRef.current, jump.line);
    viewRef.current.focus();
  }, [path, jump]);

  return <div ref={parentRef} className={styles.code} aria-label={`Código de ${path}`} />;
}
