/** Lo que se escribe en el panel Buscar. */
export interface ISearchOptions {
  query: string;
  replacement: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  regexp: boolean;
  /** Archivos separados por comas: *.ts, src/styles… */
  include: string;
  exclude: string;
}

export interface IMatch {
  line: number;
  /** Posición dentro de la línea. */
  column: number;
  /** Trozo de la línea que se enseña alrededor. */
  before: string;
  text: string;
  after: string;
  /** Cómo quedaría el texto al reemplazarlo. */
  next: string;
}

/** Texto que se deja ver antes de la coincidencia en líneas largas. */
const CONTEXT = 10;
/** Letras que forman palabra, con acentos y ñ (\w no los cuenta). */
const WORD = "[\\w\\u00C0-\\u024F]";

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Expresión para lo que se busca; null si la regex está mal escrita. */
export function searchPattern(options: ISearchOptions): RegExp | null {
  const { query, caseSensitive, wholeWord, regexp } = options;
  const source = regexp ? query : escapeRegExp(query);
  try {
    // Sola primero: metida en el grupo, "a)(b" pasaría por válida.
    new RegExp(source);
    return new RegExp(
      wholeWord ? `(?<!${WORD})(?:${source})(?!${WORD})` : source,
      caseSensitive ? "g" : "gi",
    );
  } catch {
    return null;
  }
}

/** Cambia la coincidencia que empieza en `column` y devuelve la línea. */
function replaceAt(line: string, column: number, pattern: RegExp, options: ISearchOptions) {
  const sticky = new RegExp(pattern.source, pattern.flags.replace("g", "y"));
  sticky.lastIndex = column;
  // Solo con regex valen $1, $& y compañía.
  const { regexp, replacement } = options;
  return line.replace(sticky, regexp ? replacement : replacement.replace(/\$/g, "$$$$"));
}

export function findMatches(text: string, pattern: RegExp, options: ISearchOptions): IMatch[] {
  return text.split("\n").flatMap((line, index) =>
    [...line.matchAll(pattern)]
      .filter(([found]) => found !== "")
      .map((match) => {
        const column = match.index;
        const end = column + match[0].length;
        const start = line.slice(0, column).trimStart();
        const replaced = replaceAt(line, column, pattern, options);
        return {
          line: index + 1,
          column,
          before: start.length > CONTEXT ? `…${start.slice(-CONTEXT)}` : start,
          text: match[0],
          after: line.slice(end),
          next: replaced.slice(column, replaced.length - (line.length - end)),
        };
      }),
  );
}

/** Texto con esas coincidencias ya reemplazadas. */
export function replaceMatches(text: string, matches: IMatch[]): string {
  const lines = text.split("\n");
  // De atrás adelante, para que no se muevan las que faltan.
  for (const { line, column, text: found, next } of [...matches].reverse()) {
    const old = lines[line - 1];
    lines[line - 1] = old.slice(0, column) + next + old.slice(column + found.length);
  }
  return lines.join("\n");
}

function globPattern(glob: string): RegExp {
  const source = escapeRegExp(glob.replace(/^\.?\/|\/$/g, ""))
    .replace(/\\\*\\\*\/?/g, "\0")
    .replace(/\\\*/g, "[^/]*")
    .replace(/\\\?/g, "[^/]")
    .replace(/\0/g, ".*");
  return new RegExp(`(^|/)${source}(/|$)`, "i");
}

const globs = (list: string) =>
  list
    .split(",")
    .map((glob) => glob.trim())
    .filter(Boolean)
    .map(globPattern);

/** Filtro de archivos según los campos de incluir y excluir. */
export function pathFilter({ include, exclude }: ISearchOptions) {
  const included = globs(include);
  const excluded = globs(exclude);
  return (path: string) =>
    (included.length === 0 || included.some((glob) => glob.test(path))) &&
    !excluded.some((glob) => glob.test(path));
}
