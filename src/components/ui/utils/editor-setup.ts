import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  HighlightStyle,
  bracketMatching,
  codeFolding,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  highlightTrailingWhitespace,
  highlightWhitespace,
  keymap,
  lineNumbers,
  scrollPastEnd,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { ISettings } from "../../../feature/style/settings";
import { indentGuides } from "./indent-guides";
import { searchPanel } from "./search-panel";

/** Partes del editor que cambian sin volver a crearlo. */
export const settingsSlot = new Compartment();
export const languageSlot = new Compartment();
export const highlightSlot = new Compartment();

/** Colores aproximados, mientras no haya gramática de VSCode (textmate-highlight.ts). */
const highlightStyle = HighlightStyle.define([
  { tag: tags.comment, color: "var(--syntax-comment)", fontStyle: "italic" },
  { tag: [tags.string, tags.regexp], color: "var(--syntax-string)" },
  {
    tag: [tags.keyword, tags.bool, tags.null, tags.self, tags.tagName],
    color: "var(--syntax-keyword)",
  },
  { tag: [tags.number, tags.unit, tags.color], color: "var(--syntax-number)" },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.function(tags.definition(tags.variableName)),
      tags.macroName,
    ],
    color: "var(--syntax-function)",
  },
  {
    tag: [tags.typeName, tags.className, tags.namespace, tags.attributeName],
    color: "var(--syntax-type)",
  },
  { tag: tags.heading, color: "var(--syntax-keyword)", fontWeight: "bold" },
  { tag: tags.strong, fontWeight: "bold" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: [tags.link, tags.url], color: "var(--textLink-foreground)" },
  { tag: tags.invalid, color: "var(--errorForeground)" },
]);

export const basicHighlight = syntaxHighlighting(highlightStyle);

const phrases = {
  close: "cerrar",
  "Go to line": "Ir a la línea",
  go: "ir",
};

export const baseExtensions: Extension = [
  history(),
  highlightSpecialChars(),
  EditorState.allowMultipleSelections.of(true),
  codeFolding(),
  indentOnInput(),
  search({ top: true, createPanel: searchPanel }),
  EditorState.phrases.of(phrases),
  keymap.of([
    ...completionKeymap,
    ...searchKeymap,
    ...historyKeymap,
    ...foldKeymap,
    // Tab acepta la sugerencia o, si no hay, sangra.
    { key: "Tab", run: acceptCompletion },
    indentWithTab,
    ...defaultKeymap,
  ]),
];

/** Lo que depende de los ajustes del usuario. */
export const settingsExtensions = (settings: ISettings): Extension => [
  settings.lineNumbers ? lineNumbers() : [],
  settings.foldGutter ? foldGutter() : [],
  settings.activeLine ? [highlightActiveLine(), highlightActiveLineGutter()] : [],
  settings.matchHighlight ? highlightSelectionMatches() : [],
  settings.bracketMatching ? bracketMatching() : [],
  settings.indentGuides ? indentGuides : [],
  settings.whitespace ? highlightWhitespace() : [],
  settings.trailingSpaces ? highlightTrailingWhitespace() : [],
  settings.scrollPastEnd ? scrollPastEnd() : [],
  settings.closeBrackets
    ? [closeBrackets(), Prec.high(keymap.of(closeBracketsKeymap))]
    : [],
  // Sin sugerir al escribir, siguen saliendo con Ctrl+Espacio.
  autocompletion({ activateOnTyping: settings.suggestions }),
  drawSelection({ cursorBlinkRate: settings.cursorBlink ? 1200 : 0 }),
  settings.wordWrap ? EditorView.lineWrapping : [],
  EditorState.tabSize.of(settings.tabSize),
  indentUnit.of(settings.insertSpaces ? " ".repeat(settings.tabSize) : "\t"),
];

/** Cambios mínimos entre dos textos, para no perder el cursor al recargar. */
export function textChanges(before: string, after: string) {
  const oldLines = before.split("\n");
  const newLines = after.split("\n");
  // Al guardar solo se recortan líneas o se añade la última: una a una.
  const isTidied = after.endsWith("\n") && newLines.length === oldLines.length + 1;
  if (!isTidied && newLines.length !== oldLines.length) return [textChange(before, after)];
  let position = 0;
  const changes = oldLines.flatMap((line, index) => {
    const start = position;
    position += line.length + 1;
    if (line === newLines[index]) return [];
    const { from, to, insert } = textChange(line, newLines[index]);
    return [{ from: start + from, to: start + to, insert }];
  });
  return isTidied ? [...changes, { from: before.length, to: before.length, insert: "\n" }] : changes;
}

function textChange(before: string, after: string) {
  const shortest = Math.min(before.length, after.length);
  let from = 0;
  while (from < shortest && before[from] === after[from]) from++;
  let end = 0;
  while (
    end < shortest - from &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  return { from, to: before.length - end, insert: after.slice(from, after.length - end) };
}
