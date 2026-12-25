import {
  snippet as buildSnippet,
  type Completion,
  type CompletionContext,
} from "@codemirror/autocomplete";
import { EditorState, type Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { withProjectSnippets } from "../project/technologies";
import { languageOf } from "../workspace/languages";
import { getWorkspace } from "../workspace/workspace-store";
import { toTemplate } from "./snippet-body";
import { getSnippets, isForLanguage } from "./snippet-store";

/** Inserta un cuerpo entre dos posiciones y deja el cursor en su primer hueco. */
export function applySnippet(
  view: EditorView,
  path: string,
  body: string,
  from: number,
  to: number,
  completion: Completion | null = null,
) {
  const { main } = view.state.selection;
  const selection = view.state.sliceDoc(main.from, main.to);
  buildSnippet(toTemplate(body, { path, selection }))(view, completion, from, to);
}

/** Añade al autocompletado de un archivo sus snippets. */
export function snippetCompletion(path: string): Extension {
  const source = (context: CompletionContext) => {
    const word = context.matchBefore(/[^\s"'`(){}[\];,<>]+/);
    if (!word && !context.explicit) return null;
    const language = languageOf(path)?.name;
    const options = withProjectSnippets(getSnippets().snippets, getWorkspace().technologies)
      .filter((item) => isForLanguage(item, language))
      .map(
        (item): Completion => ({
          label: item.prefix,
          detail: item.name === item.prefix ? "snippet" : item.name,
          type: "text",
          info: item.body,
          boost: 1,
          apply: (view, completion, from, to) =>
            applySnippet(view, path, item.body, from, to, completion),
        }),
      );
    return options.length ? { from: word?.from ?? context.pos, options } : null;
  };
  // Siempre el mismo objeto: CodeMirror descarta la búsqueda si cambia.
  const data = [{ autocomplete: source }];
  return EditorState.languageData.of(() => data);
}
