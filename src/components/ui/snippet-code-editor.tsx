import { EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { useEffect, useRef } from "react";
import styles from "../../assets/css/editor.module.css";
import { useStyle } from "../../feature/style/style-context";
import { languageOf } from "../../feature/workspace/languages";
import {
  baseExtensions,
  basicHighlight,
  languageSlot,
  settingsExtensions,
} from "./utils/editor-setup";

interface SnippetCodeEditorProps {
  initialText: string;
  onChange: (text: string) => void;
  /** Ctrl+S dentro de este editor. */
  onSave: () => void;
}

/** Editor JSON de los snippets, con su propio Ctrl+S. */
export function SnippetCodeEditor(props: SnippetCodeEditorProps) {
  const { settings } = useStyle();
  const parentRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  const settingsRef = useRef(settings);
  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const save = () => {
      propsRef.current.onSave();
      return true;
    };
    const view = new EditorView({
      parent: parentRef.current!,
      state: EditorState.create({
        doc: propsRef.current.initialText,
        extensions: [
          Prec.highest(keymap.of([{ key: "Mod-s", run: save, preventDefault: true }])),
          baseExtensions,
          settingsExtensions(settingsRef.current),
          basicHighlight,
          languageSlot.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) propsRef.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.focus();
    let isAlive = true;
    void languageOf("snippets.json")
      ?.load()
      .then((json) => {
        if (isAlive) view.dispatch({ effects: languageSlot.reconfigure(json) });
      })
      .catch(console.error);
    return () => {
      isAlive = false;
      view.destroy();
    };
  }, []);

  return (
    <div
      ref={parentRef}
      data-own-save
      className={styles.code}
      aria-label="Snippets como código"
    />
  );
}
