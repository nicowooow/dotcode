import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  replaceAll,
  replaceNext,
  selectMatches,
  setSearchQuery,
} from "@codemirror/search";
import {
  runScopeHandlers,
  type EditorView,
  type Panel,
  type ViewUpdate,
} from "@codemirror/view";
import styles from "../../../assets/css/search.module.css";

/** A partir de aquí no se cuentan más, para no frenar archivos grandes. */
const MAX_COUNT = 999;

const icon = (name: string) =>
  `<svg class="size-4" aria-hidden="true"><use href="/svg/icons.svg#icon-${name}"></use></svg>`;

const toggle = (name: string, label: string, title: string) =>
  `<button type="button" name="${name}" class="${styles.toggle}" title="${title}" aria-label="${title}">${label}</button>`;

const iconButton = (name: string, iconName: string, title: string, extra = "") =>
  `<button type="button" name="${name}" class="${styles.iconButton} btn-svg ${extra}" title="${title}" aria-label="${title}">${icon(iconName)}</button>`;

// .cm-search va dentro y no en el panel: así no hereda los estilos de
// CodeMirror y editor-commands.ts sigue encontrando el campo de reemplazar.
const template = `
  <div class="cm-search ${styles.panel}">
    <div class="${styles.field}">
      ${icon("search")}
      <input name="search" main-field="true" placeholder="Buscar" aria-label="Buscar" spellcheck="false" autocomplete="off" />
      ${toggle("caseSensitive", "Aa", "Distinguir mayúsculas")}
      ${toggle("wholeWord", "<u>ab</u>", "Palabra completa")}
      ${toggle("regexp", ".*", "Expresión regular")}
    </div>
    <div class="${styles.actions}">
      <span class="${styles.count}" role="status"></span>
      ${iconButton("prev", "arrow-up", "Anterior (Mayús+Intro)")}
      ${iconButton("next", "arrow-down", "Siguiente (Intro)")}
      ${iconButton("select", "select-all", "Seleccionar todos")}
    </div>
    <div class="${styles.field}">
      <input name="replace" placeholder="Reemplazar por" aria-label="Reemplazar por" spellcheck="false" autocomplete="off" />
    </div>
    <div class="${styles.actions}">
      ${iconButton("replaceNext", "replace", "Reemplazar (Intro)")}
      ${iconButton("replaceAll", "replace-all", "Reemplazar todos")}
    </div>
    ${iconButton("close", "close", "Cerrar (Esc)", styles.close)}
  </div>`;

const TOGGLES = ["caseSensitive", "wholeWord", "regexp"] as const;

/** Panel de buscar y reemplazar del editor (Ctrl+F). */
export function searchPanel(view: EditorView): Panel {
  const dom = document.createElement("div");
  dom.innerHTML = template;
  const input = (name: string) => dom.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
  const button = (name: string) => dom.querySelector<HTMLButtonElement>(`button[name=${name}]`)!;
  const searchField = input("search");
  const replaceField = input("replace");
  const count = dom.querySelector<HTMLElement>(`.${styles.count}`)!;

  const change = (part: Partial<ConstructorParameters<typeof SearchQuery>[0]>) => {
    const { search, replace, caseSensitive, wholeWord, regexp } = getSearchQuery(view.state);
    const query = new SearchQuery({
      search,
      replace,
      caseSensitive,
      wholeWord,
      regexp,
      ...part,
    });
    view.dispatch({ effects: setSearchQuery.of(query) });
  };

  const showCount = (query: SearchQuery) => {
    let total = 0;
    let current = 0;
    if (query.valid) {
      const { from, to } = view.state.selection.main;
      const cursor = query.getCursor(view.state);
      for (let item = cursor.next(); !item.done && total <= MAX_COUNT; item = cursor.next()) {
        total++;
        if (item.value.from === from && item.value.to === to) current = total;
      }
    }
    const isInvalid = query.search !== "" && !query.valid;
    const shown = total > MAX_COUNT ? `${MAX_COUNT}+` : `${total}`;
    if (query.search === "") count.textContent = "";
    else if (isInvalid) count.textContent = "Regex no válida";
    else if (total === 0) count.textContent = "Sin resultados";
    else if (current > 0) count.textContent = `${current} de ${shown}`;
    else count.textContent = total === 1 ? "1 resultado" : `${shown} resultados`;
    count.toggleAttribute("data-empty", query.search !== "" && total === 0);
    searchField.parentElement!.toggleAttribute("data-invalid", isInvalid);
    for (const name of ["prev", "next", "select", "replaceNext", "replaceAll"]) {
      button(name).disabled = total === 0;
    }
  };

  const show = () => {
    const query = getSearchQuery(view.state);
    // Sin tocar el campo si ya coincide, para no mover su cursor.
    if (searchField.value !== query.search) searchField.value = query.search;
    if (replaceField.value !== query.replace) replaceField.value = query.replace;
    for (const name of TOGGLES) button(name).setAttribute("aria-pressed", String(query[name]));
    showCount(query);
  };

  searchField.addEventListener("input", () => change({ search: searchField.value }));
  replaceField.addEventListener("input", () => change({ replace: replaceField.value }));
  for (const name of TOGGLES) {
    button(name).addEventListener("click", () =>
      change({ search: searchField.value, [name]: !getSearchQuery(view.state)[name] }),
    );
  }
  const actions = {
    prev: findPrevious,
    next: findNext,
    select: selectMatches,
    replaceNext,
    replaceAll,
    close: closeSearchPanel,
  };
  for (const [name, run] of Object.entries(actions)) {
    button(name).addEventListener("click", () => run(view));
  }

  dom.addEventListener("keydown", (event) => {
    if (runScopeHandlers(view, event, "search-panel")) {
      event.preventDefault();
    } else if (event.key === "Enter" && event.target === searchField) {
      event.preventDefault();
      (event.shiftKey ? findPrevious : findNext)(view);
    } else if (event.key === "Enter" && event.target === replaceField) {
      event.preventDefault();
      replaceNext(view);
    }
  });

  show();
  return {
    dom,
    top: true,
    mount: () => searchField.select(),
    update: (update: ViewUpdate) => {
      const isNewQuery = update.transactions.some((item) =>
        item.effects.some((effect) => effect.is(setSearchQuery)),
      );
      if (isNewQuery || update.docChanged || update.selectionSet) show();
    },
  };
}
