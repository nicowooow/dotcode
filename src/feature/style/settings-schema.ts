import { FONT_SIZE, LINE_HEIGHT, TAB_SIZES, type ISettings } from "./settings";

type KeysOf<T> = {
  [K in keyof ISettings]: ISettings[K] extends T ? K : never;
}[keyof ISettings];

/** Ajustes de sí o no. */
export type ToggleKey = KeysOf<boolean>;

interface IBaseSetting {
  title: string;
  section: string;
  /** Subtítulo dentro de la sección. */
  group: string;
  description?: string;
  /** Otras palabras con las que se busca: el nombre en VSCode o JetBrains. */
  words?: string;
  /** Si no se cumple, el ajuste no hace nada y no se enseña. */
  isUsed?: (settings: ISettings) => boolean;
}

type Option = [value: string | number, label: string];

export type ISettingDefinition = IBaseSetting &
  (
    | { kind: "toggle"; key: ToggleKey }
    | {
        kind: "number";
        key: KeysOf<number>;
        min: number;
        max: number;
        step: number;
        unit?: string;
      }
    | { kind: "select"; key: KeysOf<string> | KeysOf<number>; options: Option[] }
    | { kind: "text"; key: KeysOf<string>; placeholder: string }
    /** Con su propio componente (settings-window.tsx). */
    | { kind: "custom"; key: "theme" | "backgroundImage" | "import" }
  );

export const BACKGROUND_SIZES: Option[] = [
  ["cover", "Cubrir la ventana"],
  ["contain", "Entera, sin recortar"],
  ["auto", "Tamaño original"],
];

/** Sección que no sale de aquí, sino de la lista de comandos. */
export const KEYMAP_SECTION = "Atajos de teclado";

export const SECTIONS = [
  "Apariencia",
  "Editor",
  "Archivos",
  KEYMAP_SECTION,
  "Traer de otro editor",
];

const hasImage = (settings: ISettings) => settings.backgroundImage !== null;

/**
 * Todos los ajustes del IDE. De aquí salen la ventana de ajustes avanzados,
 * su buscador y los ajustes de la paleta: para añadir uno basta su valor
 * en settings.ts y su línea aquí.
 */
export const settingDefinitions: ISettingDefinition[] = [
  {
    kind: "custom",
    key: "theme",
    section: "Apariencia",
    group: "Tema",
    title: "Tema de color",
    words: "claro oscuro importar vscode intellij color theme",
  },
  {
    kind: "toggle",
    key: "animations",
    section: "Apariencia",
    group: "Interfaz",
    title: "Animar paneles y pestañas",
    words: "movimiento transiciones reduce motion",
  },
  {
    kind: "toggle",
    key: "breadcrumbs",
    section: "Apariencia",
    group: "Interfaz",
    title: "Mostrar la ruta del archivo",
    description: "Encima del código, con sus carpetas.",
    words: "breadcrumbs migas navegación",
  },
  {
    kind: "toggle",
    key: "statusBar",
    section: "Apariencia",
    group: "Interfaz",
    title: "Mostrar la barra de estado",
    description: "La de abajo: rama, problemas, línea y lenguaje.",
    words: "status bar",
  },
  {
    kind: "toggle",
    key: "wheelReload",
    section: "Apariencia",
    group: "Interfaz",
    title: "Recargar girando la rueda sobre el buscador",
    description: "Hay que girarla hacia arriba y sin parar.",
    words: "scroll ventana",
  },
  {
    kind: "custom",
    key: "backgroundImage",
    section: "Apariencia",
    group: "Imagen de fondo",
    title: "Imagen",
    words: "background wallpaper foto",
  },
  {
    kind: "toggle",
    key: "background",
    section: "Apariencia",
    group: "Imagen de fondo",
    title: "Mostrar la imagen de fondo",
    words: "background",
    isUsed: hasImage,
  },
  {
    kind: "number",
    key: "backgroundOpacity",
    section: "Apariencia",
    group: "Imagen de fondo",
    title: "Intensidad",
    description: "De 0,05, casi invisible, a 1.",
    words: "opacidad transparencia background opacity",
    min: 0.05,
    max: 1,
    step: 0.05,
    isUsed: hasImage,
  },
  {
    kind: "select",
    key: "backgroundSize",
    section: "Apariencia",
    group: "Imagen de fondo",
    title: "Tamaño de la imagen",
    words: "background size",
    options: BACKGROUND_SIZES,
    isUsed: hasImage,
  },
  {
    kind: "select",
    key: "backgroundPosition",
    section: "Apariencia",
    group: "Imagen de fondo",
    title: "Posición de la imagen",
    words: "background position",
    options: [
      ["center", "Centro"],
      ["top", "Arriba"],
      ["bottom", "Abajo"],
      ["left", "Izquierda"],
      ["right", "Derecha"],
    ],
    isUsed: hasImage,
  },
  {
    kind: "text",
    key: "fontFamily",
    section: "Editor",
    group: "Letra",
    title: "Letra",
    description: "Una instalada en el equipo; varias, separadas por comas.",
    words: "fuente tipografía font family",
    placeholder: "La de DotCode",
  },
  {
    kind: "number",
    key: "fontSize",
    section: "Editor",
    group: "Letra",
    title: "Tamaño de letra",
    words: "fuente font size zoom",
    ...FONT_SIZE,
    step: 1,
    unit: "px",
  },
  {
    kind: "number",
    key: "lineHeight",
    section: "Editor",
    group: "Letra",
    title: "Alto de línea",
    description: "En proporción al tamaño de letra.",
    words: "interlineado espacio line height",
    ...LINE_HEIGHT,
    step: 0.1,
  },
  {
    kind: "toggle",
    key: "fontLigatures",
    section: "Editor",
    group: "Letra",
    title: "Ligaduras (=> y != en un solo símbolo)",
    words: "ligatures fuente",
  },
  {
    kind: "toggle",
    key: "lineNumbers",
    section: "Editor",
    group: "Qué se ve",
    title: "Mostrar números de línea",
    words: "line numbers",
  },
  {
    kind: "toggle",
    key: "foldGutter",
    section: "Editor",
    group: "Qué se ve",
    title: "Mostrar flechas para plegar bloques",
    words: "folding contraer",
  },
  {
    kind: "toggle",
    key: "activeLine",
    section: "Editor",
    group: "Qué se ve",
    title: "Resaltar la línea del cursor",
    words: "render line highlight caret row",
  },
  {
    kind: "toggle",
    key: "matchHighlight",
    section: "Editor",
    group: "Qué se ve",
    title: "Resaltar las palabras iguales a la seleccionada",
    words: "occurrences highlight apariciones",
  },
  {
    kind: "toggle",
    key: "bracketMatching",
    section: "Editor",
    group: "Qué se ve",
    title: "Resaltar la pareja del paréntesis o la llave",
    words: "match brackets corchetes",
  },
  {
    kind: "toggle",
    key: "indentGuides",
    section: "Editor",
    group: "Qué se ve",
    title: "Líneas guía de la sangría",
    words: "indent guides indentación",
  },
  {
    kind: "toggle",
    key: "whitespace",
    section: "Editor",
    group: "Qué se ve",
    title: "Mostrar espacios y tabulaciones",
    words: "render whitespace invisibles",
  },
  {
    kind: "toggle",
    key: "trailingSpaces",
    section: "Editor",
    group: "Qué se ve",
    title: "Marcar los espacios que sobran al final",
    words: "trailing whitespace",
  },
  {
    kind: "toggle",
    key: "wordWrap",
    section: "Editor",
    group: "Desplazamiento y cursor",
    title: "Partir las líneas largas",
    words: "word wrap soft wrap ajuste",
  },
  {
    kind: "toggle",
    key: "scrollPastEnd",
    section: "Editor",
    group: "Desplazamiento y cursor",
    title: "Poder bajar más allá de la última línea",
    words: "scroll beyond last line virtual space",
  },
  {
    kind: "toggle",
    key: "cursorBlink",
    section: "Editor",
    group: "Desplazamiento y cursor",
    title: "Cursor parpadeante",
    words: "cursor blinking caret",
  },
  {
    kind: "select",
    key: "tabSize",
    section: "Editor",
    group: "Sangría",
    title: "Tabulación",
    words: "tab size indent sangría",
    options: TAB_SIZES.map((size): Option => [size, `${size} espacios`]),
  },
  {
    kind: "toggle",
    key: "insertSpaces",
    section: "Editor",
    group: "Sangría",
    title: "Sangrar con espacios",
    description: "Desactivado, usa tabulaciones.",
    words: "insert spaces tabs use tab character",
  },
  {
    kind: "toggle",
    key: "suggestions",
    section: "Editor",
    group: "Ayudas al escribir",
    title: "Sugerir mientras se escribe",
    description: "Desactivado, las sugerencias y los snippets salen con Ctrl+Espacio.",
    words: "autocompletar quick suggestions completion intellisense",
  },
  {
    kind: "toggle",
    key: "closeBrackets",
    section: "Editor",
    group: "Ayudas al escribir",
    title: "Cerrar paréntesis, llaves y comillas",
    words: "auto closing brackets quotes",
  },
  {
    kind: "select",
    key: "autoSave",
    section: "Archivos",
    group: "Guardar",
    title: "Guardado automático",
    words: "auto save autosave",
    options: [
      ["off", "No"],
      ["delay", "Al dejar de escribir"],
      ["blur", "Al salir de la ventana"],
    ],
  },
  {
    kind: "number",
    key: "autoSaveDelay",
    section: "Archivos",
    group: "Guardar",
    title: "Espera del guardado automático",
    words: "auto save delay milisegundos",
    min: 200,
    max: 10000,
    step: 100,
    unit: "ms",
    isUsed: ({ autoSave }) => autoSave === "delay",
  },
  {
    kind: "toggle",
    key: "trimOnSave",
    section: "Archivos",
    group: "Guardar",
    title: "Quitar los espacios que sobran al guardar",
    description: "Los del final de cada línea. No actúa en el guardado automático.",
    words: "trim trailing whitespace strip",
  },
  {
    kind: "toggle",
    key: "finalNewline",
    section: "Archivos",
    group: "Guardar",
    title: "Terminar el archivo con una línea vacía al guardar",
    description: "No actúa en el guardado automático.",
    words: "insert final newline salto",
  },
  {
    kind: "toggle",
    key: "restoreFolder",
    section: "Archivos",
    group: "Al iniciar",
    title: "Abrir el último proyecto",
    description: "Con las pestañas que quedaron abiertas. Sin él, se empieza en el inicio.",
    words: "reopen project restore windows proyecto inicio arranque",
  },
  {
    kind: "custom",
    key: "import",
    section: "Traer de otro editor",
    group: "VSCode, Cursor, Windsurf y JetBrains",
    title: "Importar ajustes y atajos",
    words: "vscode jetbrains intellij cursor windsurf settings.json keybindings migrar",
  },
];

/** Título de un ajuste de sí o no. */
export const toggleTitle = (key: ToggleKey) =>
  settingDefinitions.find((item) => item.kind === "toggle" && item.key === key)!.title;

/** Sin mayúsculas ni tildes, para buscar. */
export const plainText = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Si un texto contiene todas las palabras de una búsqueda. */
export function matchesQuery(text: string, query: string): boolean {
  const target = plainText(text);
  return plainText(query)
    .split(/\s+/)
    .every((word) => target.includes(word));
}
