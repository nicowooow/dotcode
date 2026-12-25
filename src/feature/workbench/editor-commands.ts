import {
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  copyLineUp,
  cursorMatchingBracket,
  deleteLine,
  indentLess,
  indentMore,
  indentSelection,
  insertBlankLine,
  moveLineDown,
  moveLineUp,
  redo,
  selectAll,
  selectLine,
  selectParentSyntax,
  toggleBlockComment,
  toggleComment,
  undo,
  undoSelection,
} from "@codemirror/commands";
import { foldAll, toggleFold, unfoldAll } from "@codemirror/language";
import {
  findNext,
  findPrevious,
  gotoLine,
  openSearchPanel,
  selectNextOccurrence,
  selectSelectionMatches,
} from "@codemirror/search";
import { EditorSelection } from "@codemirror/state";
import type { Command } from "@codemirror/view";
import type { ICommand } from "../../components/layout/interfaces/workbench";
import { runInEditor } from "../workspace/active-editor";

/** Abre la búsqueda con el cursor en «Reemplazar». */
const openReplace: Command = (view) => {
  openSearchPanel(view);
  view.dom.querySelector<HTMLInputElement>(".cm-search [name=replace]")?.focus();
  return true;
};

/** Línea nueva encima, con la misma sangría. */
const insertLineAbove: Command = ({ state, dispatch }) => {
  const changes = state.changeByRange((range) => {
    const line = state.doc.lineAt(range.head);
    const indent = /^\s*/.exec(line.text)![0];
    return {
      changes: { from: line.from, insert: `${indent}\n` },
      range: EditorSelection.cursor(line.from + indent.length),
    };
  });
  dispatch(state.update(changes, { scrollIntoView: true, userEvent: "input" }));
  return true;
};

/** Pasa la selección, o la palabra del cursor, a mayúsculas o a minúsculas. */
const toggleCase: Command = ({ state, dispatch }) => {
  const changes = state.changeByRange((range) => {
    const { from, to } = range.empty ? (state.wordAt(range.head) ?? range) : range;
    const text = state.sliceDoc(from, to);
    const upper = text.toUpperCase();
    const insert = text === upper ? text.toLowerCase() : upper;
    return {
      changes: { from, to, insert },
      range: range.empty ? range : EditorSelection.range(from, from + insert.length),
    };
  });
  dispatch(state.update(changes, { userEvent: "input" }));
  return true;
};

type Row = [
  id: string,
  title: string,
  description: string,
  keys: string,
  command: Command,
  /** Los de otros editores para lo mismo. */
  ...otherKeys: string[],
];

const EDIT: Row[] = [
  ["edit.undo", "Deshacer", "Deshace el último cambio del editor.", "Ctrl+Z", undo],
  ["edit.redo", "Rehacer", "Rehace el último cambio deshecho.", "Ctrl+Y", redo, "Ctrl+Shift+Z"],
  ["edit.find", "Buscar en el archivo", "Busca texto en el archivo activo.", "Ctrl+F", openSearchPanel],
  ["edit.findNext", "Buscar siguiente", "Va a la siguiente coincidencia.", "F3", findNext],
  ["edit.findPrevious", "Buscar anterior", "Va a la coincidencia anterior.", "Shift+F3", findPrevious],
  ["edit.replace", "Reemplazar en el archivo", "Busca y reemplaza en el archivo activo.", "Ctrl+H", openReplace],
  // En el teclado español, la Ç está donde VSCode espera la barra.
  ["edit.comment", "Comentar o descomentar", "Comenta las líneas seleccionadas, o les quita el comentario.", "Ctrl+/", toggleComment, "Ctrl+Ç"],
  ["edit.blockComment", "Comentar en bloque", "Rodea lo seleccionado con un comentario, o lo quita.", "Shift+Alt+A", toggleBlockComment],
  ["edit.indent", "Corregir la sangría", "Vuelve a sangrar las líneas seleccionadas.", "Ctrl+Alt+L", indentSelection, "Shift+Alt+F", "Ctrl+K Ctrl+F"],
  ["edit.indentMore", "Aumentar la sangría", "Mete hacia dentro las líneas seleccionadas.", "Ctrl+]", indentMore],
  ["edit.indentLess", "Reducir la sangría", "Saca hacia fuera las líneas seleccionadas.", "Ctrl+[", indentLess],
  ["edit.lineBelow", "Línea nueva debajo", "Añade una línea debajo sin partir la actual.", "Ctrl+Enter", insertBlankLine],
  ["edit.lineAbove", "Línea nueva encima", "Añade una línea encima sin partir la actual.", "Ctrl+Shift+Enter", insertLineAbove],
  ["edit.deleteLine", "Borrar la línea", "Borra las líneas seleccionadas.", "Ctrl+Shift+K", deleteLine],
  ["edit.toggleCase", "Mayúsculas o minúsculas", "Cambia lo seleccionado o la palabra del cursor.", "Ctrl+Shift+U", toggleCase],
  ["edit.fold", "Plegar o desplegar el bloque", "Esconde o enseña el bloque del cursor.", "Ctrl+K Ctrl+L", toggleFold],
  ["edit.foldAll", "Plegar todo", "Esconde todos los bloques del archivo.", "Ctrl+K Ctrl+0", foldAll],
  ["edit.unfoldAll", "Desplegar todo", "Enseña todos los bloques del archivo.", "Ctrl+K Ctrl+J", unfoldAll],
];

const SELECT: Row[] = [
  ["select.all", "Seleccionar todo", "Selecciona el archivo entero.", "Ctrl+A", selectAll],
  ["select.line", "Seleccionar la línea", "Selecciona la línea entera.", "Ctrl+L", selectLine],
  ["select.expand", "Ampliar la selección", "Selecciona el bloque que contiene lo seleccionado.", "Shift+Alt+ArrowRight", selectParentSyntax],
  ["select.shrink", "Volver a la selección anterior", "Deshace el último cambio de cursor o de selección.", "Shift+Alt+ArrowLeft", undoSelection, "Ctrl+U"],
  ["select.next", "Seleccionar la siguiente igual", "Añade a la selección la próxima aparición.", "Ctrl+D", selectNextOccurrence],
  ["select.matches", "Seleccionar todas las iguales", "Selecciona todas las apariciones a la vez.", "Ctrl+Shift+L", selectSelectionMatches, "Ctrl+F2"],
  ["select.cursorAbove", "Añadir cursor arriba", "Pone otro cursor en la línea de arriba.", "Ctrl+Alt+ArrowUp", addCursorAbove],
  ["select.cursorBelow", "Añadir cursor abajo", "Pone otro cursor en la línea de abajo.", "Ctrl+Alt+ArrowDown", addCursorBelow],
  ["select.lineUp", "Subir la línea", "Mueve hacia arriba las líneas seleccionadas.", "Alt+ArrowUp", moveLineUp, "Ctrl+Shift+ArrowUp"],
  ["select.lineDown", "Bajar la línea", "Mueve hacia abajo las líneas seleccionadas.", "Alt+ArrowDown", moveLineDown, "Ctrl+Shift+ArrowDown"],
  ["select.copyUp", "Duplicar la línea encima", "Copia encima las líneas seleccionadas.", "Shift+Alt+ArrowUp", copyLineUp],
  ["select.copyDown", "Duplicar la línea", "Copia debajo las líneas seleccionadas.", "Shift+Alt+ArrowDown", copyLineDown, "Ctrl+Shift+D"],
];

const NAVIGATE: Row[] = [
  ["nav.goToLine", "Ir a la línea…", "Salta a un número de línea del archivo.", "Ctrl+G", gotoLine],
  ["nav.bracket", "Ir a la pareja del paréntesis", "Salta entre el paréntesis o la llave y su pareja.", "Ctrl+M", cursorMatchingBracket],
];

const toCommands = (category: string, rows: Row[]): ICommand[] =>
  rows.map(([id, title, description, keys, command, ...otherKeys]) => ({
    id,
    category,
    title,
    description,
    keys,
    otherKeys,
    run: () => runInEditor(command),
  }));

/** Comandos que actúan sobre el editor visible. */
export const editorCommands = [
  ...toCommands("Editar", EDIT),
  ...toCommands("Selección", SELECT),
  ...toCommands("Navegar", NAVIGATE),
];
