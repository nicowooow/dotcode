import { countColumn, type EditorState, type Line, type Range } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";

/** Líneas en blanco que se miran a cada lado para saber su nivel. */
const MAX_LOOK = 200;

const isBlank = (line: Line) => !/\S/.test(line.text);

/** Guías que le tocan a una línea con texto. */
function levelOf(line: Line, tabSize: number): number {
  const indent = /^\s*/.exec(line.text)![0];
  return Math.ceil(countColumn(indent, tabSize) / tabSize);
}

/** Primera línea con texto a partir de `number`, hacia arriba o hacia abajo. */
function nearestLevel(state: EditorState, number: number, step: 1 | -1): number {
  for (let i = 0; i < MAX_LOOK; i++, number += step) {
    if (number < 1 || number > state.doc.lines) return 0;
    const line = state.doc.line(number);
    if (!isBlank(line)) return levelOf(line, state.tabSize);
  }
  return 0;
}

function buildGuides({ state, visibleRanges }: EditorView): DecorationSet {
  const guides: Range<Decoration>[] = [];
  let done = 0;
  for (const { from, to } of visibleRanges) {
    const last = state.doc.lineAt(to).number;
    let above: number | null = null;
    let below: number | null = null;
    for (let n = Math.max(done + 1, state.doc.lineAt(from).number); n <= last; n++) {
      const line = state.doc.line(n);
      let level: number;
      if (isBlank(line)) {
        // Como en VSCode: las guías no se cortan en las líneas en blanco.
        above ??= nearestLevel(state, n - 1, -1);
        below ??= nearestLevel(state, n + 1, 1);
        level = above === below ? above : Math.min(above, below) + 1;
      } else {
        level = levelOf(line, state.tabSize);
        above = level;
        below = null;
      }
      done = n;
      if (level === 0) continue;
      const style = `--guides:${level * state.tabSize}ch;--guide-step:${state.tabSize}ch`;
      guides.push(
        Decoration.line({ class: "cm-indentGuides", attributes: { style } }).range(line.from),
      );
    }
  }
  return Decoration.set(guides);
}

/** Líneas verticales que marcan la sangría. Se pintan en editor.module.css. */
export const indentGuides = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildGuides(view);
    }
    update(update: ViewUpdate) {
      const hasNewTab = update.startState.tabSize !== update.state.tabSize;
      if (update.docChanged || update.viewportChanged || hasNewTab) {
        this.decorations = buildGuides(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
