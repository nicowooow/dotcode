/**
 * Cuerpo de un snippet. Es el código tal cual, sin nada que escapar, con los
 * huecos entre comillas angulares:
 *
 *   «nombre»      hueco; repetido, se escribe en todos a la vez
 *   «2:nombre»    lo mismo, con su turno al pulsar Tab
 *   «$VARIABLE»   valor automático (ver variableValue)
 *   «»            dónde queda el cursor al terminar
 */

/** Lo que hay en el editor al insertar. */
export interface ISnippetContext {
  path: string;
  selection: string;
}

const HOLE = /«([^«»\n]*)»/g;

/** Los huecos sin número van detrás de los numerados, para no chocar. */
const firstFreeTurn = (body: string) =>
  Math.max(0, ...[...body.matchAll(/«(\d+):[^«»\n]*»/g)].map((match) => Number(match[1]))) + 1;

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** Valor de una variable de VSCode; undefined si no se admite. */
function variableValue(name: string, { path, selection }: ISnippetContext) {
  const file = path.split("/").pop()!;
  const now = new Date();
  const values: Record<string, string> = {
    TM_FILENAME: file,
    TM_FILENAME_BASE: file.replace(/\.[^.]+$/, ""),
    TM_DIRECTORY: path.split("/").slice(0, -1).join("/"),
    RELATIVE_FILEPATH: path,
    TM_SELECTED_TEXT: selection,
    CURRENT_YEAR: String(now.getFullYear()),
    CURRENT_MONTH: twoDigits(now.getMonth() + 1),
    CURRENT_DATE: twoDigits(now.getDate()),
    CURRENT_HOUR: twoDigits(now.getHours()),
    CURRENT_MINUTE: twoDigits(now.getMinutes()),
    CURRENT_SECOND: twoDigits(now.getSeconds()),
    UUID: crypto.randomUUID(),
  };
  return values[name];
}

/** Pasa el cuerpo a la plantilla de CodeMirror (${1:nombre}, llaves escapadas). */
export function toTemplate(body: string, context: ISnippetContext): string {
  const literal = (text: string) => text.replace(/[{}]/g, "\\$&");
  const turns = new Map<string, number>();
  let next = firstFreeTurn(body);
  let template = "";
  let end = 0;
  for (const match of body.matchAll(HOLE)) {
    template += literal(body.slice(end, match.index));
    end = match.index + match[0].length;
    const [, turn, name] = /^(?:(\d+):)?(.*)$/.exec(match[1])!;
    if (!turn && !name) {
      template += "${0}";
      continue;
    }
    const value = name.startsWith("$") ? variableValue(name.slice(1), context) : undefined;
    if (value !== undefined) {
      template += literal(value);
      continue;
    }
    const key = turn ? `${turn}:` : name;
    if (!turns.has(key)) turns.set(key, turn ? Number(turn) : next++);
    // CodeMirror no admite llaves dentro de un hueco.
    template += `\${${turns.get(key)}:${name.replace(/^\$/, "").replace(/[{}]/g, "")}}`;
  }
  return template + literal(body.slice(end));
}

/** Quita la sangría común, para que el snippet valga a cualquier nivel. */
export function dedent(text: string): string {
  const lines = text.replace(/^\s*\n|\s+$/g, "").split("\n");
  const margins = lines
    .filter((line) => line.trim())
    .map((line) => /^\s*/.exec(line)![0].length);
  const margin = margins.length ? Math.min(...margins) : 0;
  return lines.map((line) => line.slice(margin)).join("\n");
}

type Node = { text: string } | { stop: number; text: string } | { variable: string; text: string };

/** Lee la sintaxis de VSCode. Lo que hay dentro de un hueco queda como texto. */
function parseVscode(source: string) {
  let at = 0;
  let isSimplified = false;

  /** Salta una transformación (/regex/formato/opciones) hasta su llave. */
  const skipTransform = () => {
    isSimplified = true;
    let depth = 1;
    while (at < source.length) {
      const char = source[at++];
      if (char === "\\") at++;
      else if (char === "{") depth++;
      else if (char === "}" && --depth === 0) return;
    }
  };

  const parse = (inside: boolean): Node[] => {
    const nodes: Node[] = [];
    let text = "";
    const flush = () => {
      if (text) nodes.push({ text });
      text = "";
    };
    while (at < source.length) {
      const char = source[at];
      if (char === "\\" && /[$}\\]/.test(source[at + 1] ?? "")) {
        text += source[at + 1];
        at += 2;
        continue;
      }
      if (inside && char === "}") break;
      const match = /^\$(?:(\d+)|([A-Z_a-z]\w*)|\{(\d+)|\{([A-Z_a-z]\w*))/.exec(
        source.slice(at, at + 80),
      );
      if (!match) {
        text += char;
        at++;
        continue;
      }
      flush();
      at += match[0].length;
      const stop = match[1] ?? match[3];
      const variable = match[2] ?? match[4];
      let content = "";
      if (match[3] !== undefined || match[4] !== undefined) {
        const kind = source[at++];
        if (kind === ":") {
          content = parse(true)
            .map((node) => node.text)
            .join("");
          at++;
        } else if (kind === "|") {
          // Lista de opciones: se queda la primera.
          const end = source.indexOf("|}", at);
          const options = source.slice(at, end < 0 ? undefined : end);
          content = options.split(/(?<!\\),/)[0].replace(/\\([,|\\])/g, "$1");
          at = end < 0 ? source.length : end + 2;
          isSimplified = true;
        } else if (kind === "/") {
          skipTransform();
        }
      }
      nodes.push(
        stop !== undefined
          ? { stop: Number(stop), text: content }
          : { variable, text: content },
      );
    }
    flush();
    return nodes;
  };
  return { nodes: parse(false), isSimplified: () => isSimplified };
}

/** Un hueco va en una línea y sin las comillas que lo delimitan. */
const holeName = (text: string) => text.replace(/[«»]/g, "").replace(/\s*\n\s*/g, " ");

/** Convierte un cuerpo de VSCode; avisa si algo se ha simplificado. */
export function fromVscode(source: string): { body: string; isSimplified: boolean } {
  const { nodes, isSimplified } = parseVscode(source.replace(/\r\n?/g, "\n"));
  const names = new Map<number, string>();
  const order: number[] = [];
  for (const node of nodes) {
    if (!("stop" in node) || node.stop === 0) continue;
    if (!order.includes(node.stop)) order.push(node.stop);
    if (!names.get(node.stop)) names.set(node.stop, holeName(node.text));
  }
  // El número solo hace falta si el orden o los nombres no bastan.
  const values = [...names.values()];
  const isPlain =
    order.every((stop, index) => index === 0 || stop > order[index - 1]) &&
    values.every((name) => name && !/^(\$|\d+:)/.test(name)) &&
    new Set(values).size === values.length;

  const body = nodes
    .map((node) => {
      if ("stop" in node) {
        if (node.stop === 0) return node.text ? `«${holeName(node.text)}»` : "«»";
        const name = names.get(node.stop)!;
        return isPlain ? `«${name}»` : `«${node.stop}:${name}»`;
      }
      return "variable" in node ? `«$${node.variable}»` : node.text;
    })
    .join("");
  return { body, isSimplified: isSimplified() };
}

/** Convierte un cuerpo a la sintaxis de VSCode; lo contrario de fromVscode. */
export function toVscode(body: string): string {
  const literal = (text: string) => text.replace(/[\\$]/g, "\\$&");
  const turns = new Map<string, number>();
  let next = firstFreeTurn(body);
  let source = "";
  let end = 0;
  for (const match of body.matchAll(HOLE)) {
    source += literal(body.slice(end, match.index));
    end = match.index + match[0].length;
    const [, turn, name] = /^(?:(\d+):)?(.*)$/.exec(match[1])!;
    if (!turn && !name) {
      source += "$0";
      continue;
    }
    if (!turn && /^\$\w+$/.test(name)) {
      source += `\${${name.slice(1)}}`;
      continue;
    }
    const key = turn ? `${turn}:` : name;
    if (!turns.has(key)) turns.set(key, turn ? Number(turn) : next++);
    const text = literal(name).replace(/\}/g, "\\}");
    source += text ? `\${${turns.get(key)}:${text}}` : `\${${turns.get(key)}}`;
  }
  return source + literal(body.slice(end));
}

/** Convierte una live template de JetBrains ($NOMBRE$, $END$ y $$). */
export function fromJetbrains(value: string, defaults: Map<string, string>): string {
  return value.replace(/\$(\w*)\$/g, (_, name: string) => {
    if (!name) return "$";
    if (name === "END") return "«»";
    if (name === "SELECTION") return "«$TM_SELECTED_TEXT»";
    return `«${holeName(defaults.get(name) || name)}»`;
  });
}
