import type { CompletionContext } from "@codemirror/autocomplete";
import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { Annotation, EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";
import styles from "../../assets/css/editor.module.css";
import type { DbEngineId } from "../../assets/data/database-engines";
import { engineOf, type IDbTable } from "../../feature/database/database";
import { isSql, quoteName, statementAt } from "../../feature/database/database-sql";
import { useStyle } from "../../feature/style/style-context";
import {
  baseExtensions,
  basicHighlight,
  languageSlot,
  settingsExtensions,
  settingsSlot,
  textChanges,
} from "../ui/utils/editor-setup";

/** Marca los cambios que vienen de fuera del editor. */
const External = Annotation.define<boolean>();

interface SqlEditorProps {
  label: string;
  engine: DbEngineId;
  text: string;
  tables: IDbTable[];
  onChange: (text: string) => void;
  /** Ctrl+Enter, con lo seleccionado o la consulta del cursor. */
  onRun: (text: string) => void;
  /** Aquí deja cómo saber qué se ejecutaría ahora, para los botones. */
  targetRef: RefObject<() => string>;
}

/** Sugiere tablas y, tras «tabla.» o su alias, sus columnas. */
function completeNames(context: CompletionContext, engine: DbEngineId, tables: IDbTable[]) {
  const word = context.matchBefore(/[\w$]*/);
  if (!word || (word.from === word.to && !context.explicit)) {
    // Justo tras un punto se sugiere sin escribir nada más.
    if (!context.matchBefore(/[\w$]\./)) return null;
  }
  const from = word?.from ?? context.pos;
  const text = context.state.doc.toString();
  const plain = (name: string) =>
    /^[a-z_][a-z0-9_]*$/.test(name) || !isSql(engine) ? name : quoteName(engine, name);
  const columnsOf = (table: IDbTable) =>
    table.columns.map(({ name, type }) => ({
      label: name,
      apply: plain(name),
      type: "property",
      detail: `${type} · ${table.name}`,
    }));
  const owner = /([\w$]+)["`\]]?\.$/.exec(context.state.sliceDoc(Math.max(0, from - 100), from))?.[1];
  if (owner) {
    const aliasOf = new RegExp(`([\\w$]+)["\`\\]]?\\s+(?:as\\s+)?${owner.replace(/\$/g, "\\$")}\\b`, "i");
    const names = [owner, aliasOf.exec(text)?.[1]].map((name) => name?.toLowerCase());
    const table = tables.find(({ name }) => names.includes(name.toLowerCase()));
    if (table) return { from, options: columnsOf(table) };
    const inSchema = tables.filter(({ schema }) => schema === owner);
    return inSchema.length
      ? { from, options: inSchema.map(({ name }) => ({ label: name, apply: plain(name), type: "class" })) }
      : null;
  }
  // Columnas, solo de las tablas que ya se nombran.
  const used = tables.filter(({ name }) => text.toLowerCase().includes(name.toLowerCase()));
  return {
    from,
    options: [
      ...tables.map(({ name, kind }) => ({
        label: name,
        apply: plain(name),
        type: "class",
        detail: kind,
      })),
      ...used.flatMap(columnsOf),
    ],
    validFor: /^[\w$]*$/,
  };
}

/** Editor de una consola. Se monta uno por pestaña (key={tab.id}). */
export function SqlEditor(props: SqlEditorProps) {
  const { label, engine, text, targetRef } = props;
  const { settings } = useStyle();
  const parentRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(null);
  const propsRef = useRef(props);
  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    const target = (view: EditorView) => {
      const { main } = view.state.selection;
      return (
        view.state.sliceDoc(main.from, main.to).trim() ||
        statementAt(engine, view.state.doc.toString(), main.head)
      );
    };
    const run = (view: EditorView) => {
      propsRef.current.onRun(target(view));
      return true;
    };
    // Siempre el mismo objeto: CodeMirror descarta la búsqueda si cambia.
    const names = [
      {
        autocomplete: (context: CompletionContext) =>
          completeNames(context, engine, propsRef.current.tables),
      },
    ];
    const view = new EditorView({
      parent: parentRef.current!,
      state: EditorState.create({
        doc: propsRef.current.text,
        extensions: [
          Prec.highest(keymap.of([{ key: "Mod-Enter", run }])),
          baseExtensions,
          settingsSlot.of([]),
          basicHighlight,
          languageSlot.of([]),
          EditorState.languageData.of(() => names),
          placeholder(engineOf(engine).example),
          EditorView.updateListener.of((update) => {
            const isExternal = update.transactions.some((item) => item.annotation(External));
            if (update.docChanged && !isExternal) {
              propsRef.current.onChange(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    viewRef.current = view;
    targetRef.current = () => target(view);
    let isAlive = true;
    const { language } = engineOf(engine);
    const found = language && LanguageDescription.matchLanguageName(languages, language, false);
    void (found || null)
      ?.load()
      .then((support) => {
        if (isAlive) view.dispatch({ effects: languageSlot.reconfigure(support) });
      })
      .catch(console.error);
    return () => {
      isAlive = false;
      view.destroy();
      viewRef.current = null;
    };
  }, [engine, targetRef]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: settingsSlot.reconfigure(settingsExtensions(settings)),
    });
    viewRef.current?.requestMeasure();
  }, [engine, settings]);

  // Texto cambiado desde fuera: otra ventana o el editor de código.
  useEffect(() => {
    const view = viewRef.current;
    const current = view?.state.doc.toString();
    if (!view || current === undefined || current === text) return;
    view.dispatch({ changes: textChanges(current, text), annotations: External.of(true) });
  }, [text]);

  return (
    <div
      ref={parentRef}
      data-own-keys="Ctrl+Enter"
      className={styles.code}
      aria-label={label}
    />
  );
}
