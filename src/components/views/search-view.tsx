import { useMemo, useState, type ReactNode } from "react";
import searchStyles from "../../assets/css/search.module.css";
import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import {
  findMatches,
  pathFilter,
  replaceMatches,
  searchPattern,
  type IMatch,
  type ISearchOptions,
} from "../../feature/workspace/text-search";
import {
  editDocument,
  getWorkspace,
  showNotice,
  useWorkspace,
} from "../../feature/workspace/workspace-store";
import { FileIcon } from "../ui/file-icon";
import UseSvg from "../ux/use-svg";

interface ISearchState extends ISearchOptions {
  isReplacing: boolean;
  isFiltering: boolean;
}

interface IFileMatches {
  path: string;
  matches: IMatch[];
}

/** Filas que se pintan como mucho; el resto solo se cuenta. */
const MAX_ROWS = 1000;

const TOGGLES = [
  { key: "caseSensitive", label: "Aa", title: "Distinguir mayúsculas" },
  { key: "wholeWord", label: <u>ab</u>, title: "Palabra completa" },
  { key: "regexp", label: ".*", title: "Expresión regular" },
] as const;

/** Se conserva al cerrar el panel o cambiarlo de sitio. */
let lastSearch: ISearchState = {
  query: "",
  replacement: "",
  caseSensitive: false,
  wholeWord: false,
  regexp: false,
  include: "",
  exclude: "",
  isReplacing: false,
  isFiltering: false,
};

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** Reemplaza y deja un aviso para deshacerlo todo a la vez. */
function replaceIn(files: IFileMatches[]) {
  const { root, docs } = getWorkspace();
  const changes = files.map(({ path, matches }) => ({
    path,
    before: docs[path].text,
    after: replaceMatches(docs[path].text, matches),
  }));
  for (const { path, after } of changes) editDocument(path, after);
  const total = files.reduce((sum, { matches }) => sum + matches.length, 0);
  showNotice({
    text: `${plural(total, "cambio", "cambios")} en ${plural(files.length, "archivo", "archivos")}.`,
    actions: [
      {
        label: "Deshacer",
        run: () => {
          const current = getWorkspace();
          // Lo que se haya tocado después se deja como está.
          for (const { path, before, after } of changes) {
            const isSame = current.root === root && current.docs[path]?.text === after;
            if (isSame) editDocument(path, before);
          }
          showNotice(null);
        },
      },
    ],
  });
}

interface IconButtonProps {
  icon: string;
  title: string;
  onClick: () => void;
  isPressed?: boolean;
  isDisabled?: boolean;
}

function IconButton({ icon, title, onClick, isPressed, isDisabled }: IconButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={isPressed}
      disabled={isDisabled}
      className={`${searchStyles.toggle} btn-svg`}
      onClick={onClick}
    >
      <UseSvg icon={icon} titleSvg={title} className="" />
    </button>
  );
}

/** Buscar y reemplazar en los archivos que ya se han leído. */
export function SearchView() {
  const { openFile } = useWorkbench();
  const { root, docs } = useWorkspace();
  const [search, setSearch] = useState(lastSearch);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const { query, isReplacing, isFiltering } = search;

  const change = (part: Partial<ISearchState>) => {
    lastSearch = { ...search, ...part };
    setSearch(lastSearch);
  };

  const pattern = useMemo(() => searchPattern(search), [search]);
  const files = useMemo<IFileMatches[]>(() => {
    if (!search.query || !pattern) return [];
    const options = search.isFiltering ? search : { ...search, include: "", exclude: "" };
    const isIncluded = pathFilter(options);
    return Object.entries(docs)
      .filter(([path]) => isIncluded(path))
      .map(([path, { text }]) => ({ path, matches: findMatches(text, pattern, search) }))
      .filter(({ matches }) => matches.length > 0);
  }, [docs, pattern, search]);
  const total = files.reduce((sum, { matches }) => sum + matches.length, 0);
  const areAllClosed = files.length > 0 && files.every(({ path }) => closed.has(path));

  const toggleFile = (path: string) => {
    const next = new Set(closed);
    if (!next.delete(path)) next.add(path);
    setClosed(next);
  };

  const field = (
    key: "query" | "replacement" | "include" | "exclude",
    label: string,
    extra?: { icon?: string; children?: ReactNode },
  ) => (
    <div
      className={searchStyles.field}
      data-invalid={(key === "query" && pattern === null) || undefined}
    >
      {extra?.icon && <UseSvg icon={extra.icon} titleSvg={label} className="" />}
      <input
        autoFocus={key === "query"}
        value={search[key]}
        placeholder={label}
        aria-label={label}
        spellCheck={false}
        onChange={(event) => change({ [key]: event.target.value })}
      />
      {extra?.children}
    </div>
  );

  let summary = `${total} en ${plural(files.length, "archivo", "archivos")}`;
  if (pattern === null) summary = "Regex no válida";
  else if (!query) summary = `Buscar en ${plural(Object.keys(docs).length, "archivo", "archivos")}`;
  else if (total === 0) summary = "Sin resultados";

  let rows = 0;
  return (
    <div className={`${styles.padded} ${searchStyles.view}`}>
      <div className={searchStyles.fieldsBox}>
        <div className={searchStyles.fields}>
          {field("query", "Buscar", {
            icon: "search",
            children: TOGGLES.map(({ key, label, title }) => (
              <button
                key={key}
                type="button"
                title={title}
                aria-label={title}
                aria-pressed={search[key]}
                className={searchStyles.toggle}
                onClick={() => change({ [key]: !search[key] })}
              >
                {label}
              </button>
            )),
          })}
          {isReplacing && (
            field("replacement", "Reemplazar por", {
              icon: "replace",
              children: (
                <IconButton
                  icon="replace-all"
                  title="Reemplazar todos"
                  isDisabled={total === 0}
                  onClick={() => replaceIn(files)}
                />
              ),
            })
          )}
          {isFiltering && (
            <>
              {field("include", "Solo en: *.ts, src/styles")}
              {field("exclude", "Excluir: *.json, dist")}
            </>
          )}
        </div>
      </div>

      <div className={searchStyles.toolbar}>
        <span role="status" data-empty={(query && total === 0) || undefined}>
          {summary}
        </span>
        <IconButton
          icon="replace"
          title="Reemplazar"
          isPressed={isReplacing}
          onClick={() => change({ isReplacing: !isReplacing })}
        />
        <IconButton
          icon="filter"
          title="Filtrar por archivos"
          isPressed={isFiltering}
          onClick={() => change({ isFiltering: !isFiltering })}
        />
        <IconButton
          icon={areAllClosed ? "expand" : "collapse"}
          title={areAllClosed ? "Desplegar todo" : "Plegar todo"}
          isDisabled={files.length === 0}
          onClick={() =>
            setClosed(new Set(areAllClosed ? [] : files.map(({ path }) => path)))
          }
        />
        <IconButton
          icon="close"
          title="Borrar la búsqueda"
          isDisabled={!query}
          onClick={() => change({ query: "" })}
        />
      </div>
      {root !== null && (
        <p className={styles.note}>Por ahora solo busca en los archivos que has abierto.</p>
      )}

      {files.map(({ path, matches }) => {
        const isOpen = !closed.has(path);
        const visible = isOpen ? matches.slice(0, Math.max(0, MAX_ROWS - rows)) : [];
        rows += visible.length;
        return (
          <section key={path} aria-label={path}>
            <div className={searchStyles.row}>
              <button
                type="button"
                title={path}
                aria-expanded={isOpen}
                className={searchStyles.file}
                onClick={() => toggleFile(path)}
              >
                <UseSvg icon="chevron" titleSvg="" className="size-3" />
                <FileIcon path={path} />
                <span>{path.split("/").pop()}</span>
                <small>{path.split("/").slice(0, -1).join("/")}</small>
                <span className={searchStyles.badge}>{matches.length}</span>
              </button>
              {isReplacing && (
                <IconButton
                  icon="replace"
                  title="Reemplazar en este archivo"
                  onClick={() => replaceIn([{ path, matches }])}
                />
              )}
            </div>
            {visible.map((match) => (
              <div key={`${match.line}:${match.column}`} className={searchStyles.row}>
                <button
                  type="button"
                  className={searchStyles.match}
                  onClick={() => openFile(path, match.line)}
                >
                  <span>{match.line}</span>
                  <code>
                    {/* Al reemplazar, el sitio es para lo viejo y lo nuevo. */}
                    {!isReplacing && match.before}
                    <mark data-replaced={isReplacing || undefined}>{match.text}</mark>
                    {isReplacing && <ins>{match.next}</ins>}
                    {match.after}
                  </code>
                </button>
                {isReplacing && (
                  <IconButton
                    icon="replace"
                    title="Reemplazar solo este"
                    onClick={() => replaceIn([{ path, matches: [match] }])}
                  />
                )}
              </div>
            ))}
          </section>
        );
      })}
      {rows === MAX_ROWS && (
        <p className={styles.note}>
          Se muestran los primeros {MAX_ROWS}. Afina la búsqueda para ver el resto.
        </p>
      )}
    </div>
  );
}
