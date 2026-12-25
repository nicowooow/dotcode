export type TokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "number"
  | "function"
  | "type"
  | "plain";

export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS =
  "import|from|export|default|async|await|function|const|let|return|if|else|throw|new|class|interface|type|private|readonly|constructor|this|true|false|null|undefined";

// Los grupos van en el mismo orden que GROUPS.
const PATTERN = new RegExp(
  [
    String.raw`(\/\*[\s\S]*?\*\/|\/\/.*)`,
    String.raw`("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60)`,
    String.raw`\b(${KEYWORDS})\b`,
    String.raw`(#[\da-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|%)?)`,
    String.raw`\b([a-zA-Z_$][\w$]*)(?=\()`,
    String.raw`\b([A-Z][\w$]*)\b`,
  ].join("|"),
  "g",
);
const GROUPS: TokenKind[] = [
  "comment",
  "string",
  "keyword",
  "number",
  "function",
  "type",
];

/**
 * Coloreado provisional por expresiones regulares, separado en líneas.
 * Lo sustituirá el motor del editor cuando se integre.
 */
export function highlight(code: string): Token[][] {
  const lines: Token[][] = [[]];
  const push = (kind: TokenKind, text: string) => {
    text.split("\n").forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ kind, text: part });
    });
  };

  let last = 0;
  for (const match of code.matchAll(PATTERN)) {
    push("plain", code.slice(last, match.index));
    push(GROUPS[match.slice(1).findIndex(Boolean)], match[0]);
    last = match.index + match[0].length;
  }
  push("plain", code.slice(last));
  return lines;
}
