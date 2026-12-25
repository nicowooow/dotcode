import { RangeSetBuilder, type Extension, type Text } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";
import type { Textmate } from "../../../feature/style/textmate";

type LineResult = ReturnType<Textmate["grammar"]["tokenizeLine2"]>;

interface ILine {
  /** Pares [inicio, metadatos] de vscode-textmate. */
  tokens: LineResult["tokens"];
  /** Estado de la gramática y paréntesis abiertos al acabar la línea. */
  state: LineResult["ruleStack"];
  depth: number;
}

/** Tiempo por tanda, para no congelar el editor con archivos grandes. */
const SLICE_MS = 12;
/** Las líneas enormes (código minificado) no se colorean, como en VSCode. */
const MAX_LINE = 20_000;
const BRACKET_COLORS = 6;

/** Pinta el código con las gramáticas y reglas de color de VSCode. */
export function textmateHighlight({ grammar, use }: Textmate): Extension {
  const marks = new Map<string, Decoration>();
  const { theme, colorMap } = use();

  const markOf = (metadata: number, bracket?: string) => {
    const key = `${metadata >>> 11},${bracket ?? ""}`;
    let mark = marks.get(key);
    if (!mark) {
      // Reparto de bits de vscode-textmate: 11-14 estilo, 15-23 color.
      const style = (metadata >>> 11) & 0xf;
      const color = colorMap[(metadata >>> 15) & 0x1ff]?.toLowerCase();
      const lines = [style & 4 && "underline", style & 8 && "line-through"].filter(Boolean);
      const css = [
        `color:${bracket ?? theme.colorReplacements?.[color] ?? color}`,
        style & 1 && "font-style:italic",
        style & 2 && "font-weight:bold",
        lines.length > 0 && `text-decoration:${lines.join(" ")}`,
      ];
      mark = Decoration.mark({ attributes: { style: css.filter(Boolean).join(";") } });
      marks.set(key, mark);
    }
    return mark;
  };

  class TextmatePlugin {
    decorations: DecorationSet = Decoration.none;
    private lines: (ILine | undefined)[] = [];
    /** Líneas ya al día, desde el principio. */
    private valid = 0;
    /** Hasta donde llega el último cambio; después puede valer lo anterior. */
    private changedTo = 0;
    /** Hasta donde estaba al día antes de ese cambio. */
    private reusable = 0;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private readonly view: EditorView;

    constructor(view: EditorView) {
      this.view = view;
      this.work(view.state.doc);
      this.paint();
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        update.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
          const before = update.startState.doc;
          const after = update.state.doc;
          // De atrás adelante no hace falta: se rehace desde la primera.
          const first = after.lineAt(fromB).number - 1;
          const last = after.lineAt(toB).number;
          const removed = before.lineAt(toA).number - before.lineAt(fromA).number + 1;
          const added = last - first;
          const shift = added - removed;
          this.lines = [
            ...this.lines.slice(0, first),
            ...Array<undefined>(added),
            ...this.lines.slice(first + removed),
          ];
          const known = Math.max(this.valid, this.reusable);
          this.reusable = known >= first + removed ? known + shift : 0;
          this.changedTo = Math.max(last, this.changedTo + shift);
          this.valid = Math.min(this.valid, first);
        });
        this.work(update.state.doc);
      }
      if (update.docChanged || update.viewportChanged) this.paint();
    }

    destroy() {
      clearTimeout(this.timer);
    }

    /** Colorea desde la primera línea pendiente hasta agotar la tanda. */
    private work(doc: Text) {
      clearTimeout(this.timer);
      use();
      const end = performance.now() + SLICE_MS;
      while (this.valid < doc.lines) {
        const index = this.valid;
        const previous = this.lines[index - 1];
        const stale = this.lines[index];
        const next = this.tokenize(doc.line(index + 1).text, previous);
        this.lines[index] = next;
        this.valid++;
        // Acaba igual que antes del cambio: lo que sigue ya estaba bien.
        const isSame = stale?.depth === next.depth && stale.state.equals(next.state);
        if (isSame && index >= this.changedTo && this.reusable > this.valid) {
          this.valid = this.reusable;
        }
        if (performance.now() > end) break;
      }
      if (this.valid >= doc.lines) {
        this.changedTo = 0;
        this.reusable = 0;
        return;
      }
      this.timer = setTimeout(() => {
        this.work(this.view.state.doc);
        this.paint();
        // Un cambio vacío hace que el editor recoja los colores nuevos.
        this.view.dispatch({});
      });
    }

    private tokenize(text: string, previous: ILine | undefined): ILine {
      const state = previous?.state ?? null;
      let depth = previous?.depth ?? 0;
      if (text.length > MAX_LINE && state) return { tokens: new Uint32Array(), state, depth };
      const { tokens, ruleStack } = grammar.tokenizeLine2(text, state, 500);
      eachBracket(text, tokens, (_, isOpen) => {
        depth = isOpen ? depth + 1 : Math.max(0, depth - 1);
      });
      return { tokens, state: ruleStack, depth };
    }

    private paint() {
      const builder = new RangeSetBuilder<Decoration>();
      const { doc } = this.view.state;
      for (const { from, to } of this.view.visibleRanges) {
        const last = doc.lineAt(to).number;
        for (let number = doc.lineAt(from).number; number <= last; number++) {
          const line = this.lines[number - 1];
          if (!line) continue;
          const { from: start, text } = doc.line(number);
          let depth = this.lines[number - 2]?.depth ?? 0;
          const brackets = new Map<number, string>();
          eachBracket(text, line.tokens, (at, isOpen) => {
            if (!isOpen && depth === 0) {
              brackets.set(at, "var(--editorBracketHighlight-unexpectedBracket-foreground)");
              return;
            }
            if (!isOpen) depth--;
            const color = (depth % BRACKET_COLORS) + 1;
            brackets.set(at, `var(--editorBracketHighlight-foreground${color})`);
            if (isOpen) depth++;
          });
          for (let i = 0; i < line.tokens.length; i += 2) {
            const metadata = line.tokens[i + 1];
            const tokenEnd = Math.min(line.tokens[i + 2] ?? text.length, text.length);
            let at = line.tokens[i];
            for (let j = at; j < tokenEnd; j++) {
              const bracket = brackets.get(j);
              if (!bracket) continue;
              if (j > at) builder.add(start + at, start + j, markOf(metadata));
              builder.add(start + j, start + j + 1, markOf(metadata, bracket));
              at = j + 1;
            }
            if (tokenEnd > at) builder.add(start + at, start + tokenEnd, markOf(metadata));
          }
        }
      }
      this.decorations = builder.finish();
    }
  }

  return ViewPlugin.fromClass(TextmatePlugin, { decorations: (plugin) => plugin.decorations });
}

/** Recorre los ( [ { de una línea que no están en textos ni comentarios. */
function eachBracket(
  text: string,
  tokens: LineResult["tokens"],
  visit: (at: number, isOpen: boolean) => void,
) {
  for (let i = 0; i < tokens.length; i += 2) {
    // Bits 8-9: 0 es código; el resto, comentario, texto o expresión regular.
    if ((tokens[i + 1] >>> 8) & 3) continue;
    const end = Math.min(tokens[i + 2] ?? text.length, text.length);
    for (let at = tokens[i]; at < end; at++) {
      const kind = "([{)]}".indexOf(text[at]);
      if (kind >= 0) visit(at, kind < 3);
    }
  }
}
