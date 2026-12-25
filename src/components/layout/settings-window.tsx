import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "../../assets/css/settings-window.module.css";
import viewStyles from "../../assets/css/views.module.css";
import { defaultSettings, themes, type ISettings } from "../../feature/style/settings";
import {
  KEYMAP_SECTION,
  SECTIONS,
  matchesQuery,
  settingDefinitions,
  type ISettingDefinition,
} from "../../feature/style/settings-schema";
import { useStyle } from "../../feature/style/style-context";
import { closeCurrentWindow } from "../../feature/window/native-window";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { BackgroundPicker } from "../ui/background-picker";
import { EditorImporter } from "../ui/editor-importer";
import { KeymapEditor } from "../ui/keymap-editor";
import { ThemePicker } from "../ui/theme-picker";
import { WindowControls } from "../ui/window-controls";

const CUSTOM: Record<"theme" | "backgroundImage" | "import", () => ReactNode> = {
  theme: ThemePicker,
  backgroundImage: BackgroundPicker,
  import: EditorImporter,
};

const isChanged = (item: ISettingDefinition, settings: ISettings) =>
  item.key !== "import" && settings[item.key] !== defaultSettings[item.key];

/**
 * Ventana de ajustes avanzados: todos los del IDE por secciones, con un
 * buscador que mira en todas a la vez, atajos incluidos.
 */
export function SettingsWindow() {
  const { settings, customThemes, resetSettings } = useStyle();
  const { commands } = useWorkbench();
  const [section, setSection] = useState(SECTIONS[0]);
  const [query, setQuery] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Como en cualquier diálogo: Escape limpia la búsqueda y después cierra.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (query) setQuery("");
        else closeCurrentWindow();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [query]);

  const themeNames = [...themes, ...customThemes].map((theme) => theme.label).join(" ");
  const visible = settingDefinitions.filter((item) => {
    if (item.isUsed?.(settings) === false) return false;
    if (onlyChanged && !isChanged(item, settings)) return false;
    const { title, description, words, group } = item;
    return matchesQuery(
      [title, description, words, group, item.section, item.key === "theme" && themeNames].join(" "),
      query,
    );
  });
  const visibleCommands = commands.filter(
    ({ id, title, category, keys = "", otherKeys = [], description }) =>
      (!onlyChanged || id in settings.keys) &&
      matchesQuery(`${title} ${category} ${keys} ${otherKeys.join(" ")} ${description} ${KEYMAP_SECTION}`, query),
  );
  const countOf = (name: string) =>
    name === KEYMAP_SECTION
      ? visibleCommands.length
      : visible.filter((item) => item.section === name).length;

  // Buscando o filtrando se ven todas las secciones; si no, la elegida.
  const isFiltering = query.trim() !== "" || onlyChanged;
  const shownSections = isFiltering ? SECTIONS.filter((name) => countOf(name) > 0) : [section];

  const goTo = (name: string) => {
    setSection(name);
    if (isFiltering) {
      contentRef.current?.querySelector(`[data-section="${name}"]`)?.scrollIntoView();
    } else contentRef.current?.scrollTo({ top: 0 });
  };

  return (
    <div className={styles.window}>
      <header data-tauri-drag-region className={styles.header}>
        <h1 data-tauri-drag-region>Ajustes avanzados</h1>
        <WindowControls canMinimize={false} closeLabel="Cerrar" onClose={closeCurrentWindow} />
      </header>
      <div className={styles.body}>
        <nav aria-label="Secciones" className={styles.sidebar}>
          <input
            ref={searchRef}
            autoFocus
            type="search"
            value={query}
            placeholder="Buscar ajustes"
            aria-label="Buscar ajustes"
            className={viewStyles.input}
            onChange={(event) => setQuery(event.target.value)}
          />
          {SECTIONS.map((name) => (
            <button
              key={name}
              type="button"
              disabled={countOf(name) === 0}
              aria-current={!isFiltering && section === name ? "page" : undefined}
              className={viewStyles.row}
              onClick={() => goTo(name)}
            >
              <span className={viewStyles.rowTitle}>{name}</span>
              {isFiltering && <span className={viewStyles.badge}>{countOf(name)}</span>}
            </button>
          ))}
          <label className={styles.filter}>
            <input
              type="checkbox"
              checked={onlyChanged}
              onChange={(event) => setOnlyChanged(event.target.checked)}
            />
            Solo los cambiados
          </label>
        </nav>

        <main ref={contentRef} className={styles.content}>
          {shownSections.length === 0 && (
            <p className={viewStyles.note}>
              {query.trim() ? `Ningún ajuste coincide con «${query}».` : "Todo está como venía."}
            </p>
          )}
          {shownSections.map((name) => (
            <section key={name} data-section={name} aria-label={name}>
              <h2>{name}</h2>
              {name === KEYMAP_SECTION ? (
                <KeymapEditor commands={visibleCommands} />
              ) : (
                <Groups items={visible.filter((item) => item.section === name)} />
              )}
            </section>
          ))}
        </main>
      </div>
      <footer className={styles.footer}>
        <span className={viewStyles.note}>Los cambios se aplican y se guardan al momento.</span>
        {isResetting ? (
          <>
            <span>¿Restablecer todo, también los atajos y la imagen?</span>
            <button
              type="button"
              className={viewStyles.primaryButton}
              onClick={() => {
                resetSettings();
                setIsResetting(false);
              }}
            >
              Sí, restablecer
            </button>
            <button type="button" className={styles.link} onClick={() => setIsResetting(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <button type="button" className={styles.link} onClick={() => setIsResetting(true)}>
            Restablecer todo…
          </button>
        )}
      </footer>
    </div>
  );
}

/** Ajustes de una sección, repartidos en sus grupos. */
function Groups({ items }: { items: ISettingDefinition[] }) {
  return [...new Set(items.map((item) => item.group))].map((group) => (
    <section key={group} className={styles.group}>
      <h3>{group}</h3>
      {items
        .filter((item) => item.group === group)
        .map((item) => (
          <SettingRow key={item.key} item={item} />
        ))}
    </section>
  ));
}

function SettingRow({ item }: { item: ISettingDefinition }) {
  const { settings, updateSettings } = useStyle();
  if (item.kind === "custom") {
    const Custom = CUSTOM[item.key];
    return (
      <div className={styles.row}>
        <Custom />
      </div>
    );
  }
  const id = `setting-${item.key}`;
  return (
    <div className={styles.row} data-changed={isChanged(item, settings) || undefined}>
      <div className={styles.rowMain}>
        <label htmlFor={id} className={styles.rowText}>
          {item.title}
          {item.description && <small>{item.description}</small>}
        </label>
        {isChanged(item, settings) && (
          <button
            type="button"
            className={styles.link}
            aria-label={`Restablecer ${item.title}`}
            onClick={() => updateSettings({ [item.key]: defaultSettings[item.key] })}
          >
            Restablecer
          </button>
        )}
        <SettingControl id={id} item={item} />
      </div>
    </div>
  );
}

function SettingControl({
  id,
  item,
}: {
  id: string;
  item: Exclude<ISettingDefinition, { kind: "custom" }>;
}) {
  const { settings, updateSettings } = useStyle();
  const value = settings[item.key];
  const change = (next: string | number | boolean) => updateSettings({ [item.key]: next });

  switch (item.kind) {
    case "toggle":
      return (
        <input
          id={id}
          type="checkbox"
          checked={settings[item.key]}
          onChange={(event) => change(event.target.checked)}
        />
      );
    case "number":
      return (
        <NumberInput key={String(value)} id={id} item={item} value={settings[item.key]} onChange={change} />
      );
    case "select":
      return (
        <select
          id={id}
          value={String(value)}
          onChange={(event) =>
            change(item.options.find(([option]) => String(option) === event.target.value)![0])
          }
        >
          {item.options.map(([option, label]) => (
            <option key={option} value={option}>
              {label}
            </option>
          ))}
          {/* Uno importado puede no ser de la lista. */}
          {!item.options.some(([option]) => option === value) && <option>{String(value)}</option>}
        </select>
      );
    case "text":
      return (
        <input
          id={id}
          type="text"
          value={settings[item.key]}
          placeholder={item.placeholder}
          onChange={(event) => change(event.target.value)}
        />
      );
  }
}

/** Número con límites: se aplica al salir, con Enter o con las flechas. */
function NumberInput({
  id,
  item,
  value,
  onChange,
}: {
  id: string;
  item: Extract<ISettingDefinition, { kind: "number" }>;
  value: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const apply = (next: string) => {
    const number = next.trim() === "" ? NaN : Number(next);
    if (Number.isNaN(number)) {
      setText(String(value));
      return;
    }
    const valid = Number(Math.min(item.max, Math.max(item.min, number)).toFixed(2));
    setText(String(valid));
    if (valid !== value) onChange(valid);
  };
  const move = (step: number) => apply(String(value + step));
  return (
    <span className={styles.number}>
      <button
        type="button"
        aria-label={`Bajar ${item.title}`}
        disabled={value <= item.min}
        onClick={() => move(-item.step)}
      >
        −
      </button>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(event) => setText(event.target.value.replace(",", "."))}
        onBlur={() => apply(text)}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply(text);
          if (event.key === "ArrowUp") move(item.step);
          if (event.key === "ArrowDown") move(-item.step);
        }}
      />
      {item.unit && <span>{item.unit}</span>}
      <button
        type="button"
        aria-label={`Subir ${item.title}`}
        disabled={value >= item.max}
        onClick={() => move(item.step)}
      >
        +
      </button>
    </span>
  );
}
