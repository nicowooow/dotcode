import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { applyBackground } from "./background";
import {
  CUSTOM_THEMES_KEY,
  applyCustomThemes,
  createBaseReader,
  loadCustomThemes,
  saveCustomThemes,
} from "./custom-themes";
import {
  SETTINGS_KEY,
  applySettings,
  defaultSettings,
  loadSettings,
  type ISettings,
} from "./settings";
import { buildTheme, type ICustomTheme, type IThemeOffer } from "./theme-import";

type IStyleContextType = {
  settings: ISettings;
  /** Cambia algunos ajustes: se aplican al momento y se guardan. */
  updateSettings: (changes: Partial<ISettings>) => void;
  resetSettings: () => void;
  customThemes: ICustomTheme[];
  /** Convierte, guarda y activa un tema; sustituye al del mismo nombre. */
  importTheme: (offer: IThemeOffer, allowIncomplete?: boolean) => Promise<void>;
  removeTheme: (id: string) => void;
};
type IStyleProviderProps = {
  children: React.ReactNode;
};
const StyleContext = createContext<IStyleContextType | undefined>(undefined);

/** Tema y ajustes del usuario, compartidos por todas las ventanas. */
export function StyleProvider({ children }: IStyleProviderProps) {
  const [settings, setSettings] = useState(loadSettings);
  const [customThemes, setCustomThemes] = useState(loadCustomThemes);

  // Antes de pintar, para que no se vea un instante el tema por defecto.
  useLayoutEffect(() => applyCustomThemes(customThemes), [customThemes]);
  useLayoutEffect(() => applySettings(settings), [settings]);
  useEffect(() => void applyBackground(settings), [settings]);

  // El evento storage avisa de los cambios hechos en las otras ventanas.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_KEY) setSettings(loadSettings());
      if (event.key === CUSTOM_THEMES_KEY) setCustomThemes(loadCustomThemes());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = (next: ISettings) => {
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  const updateSettings = (changes: Partial<ISettings>) => save({ ...settings, ...changes });

  // Los temas se guardan antes que los ajustes que los nombran.
  const saveThemes = (next: ICustomTheme[]) => {
    saveCustomThemes(next);
    setCustomThemes(next);
  };

  const importTheme = async (offer: IThemeOffer, allowIncomplete = false) => {
    const source = await offer.load(allowIncomplete);
    const base = createBaseReader();
    try {
      const theme = buildTheme(source, offer.label, base.read, allowIncomplete);
      const others = loadCustomThemes().filter((item) => item.label !== theme.label);
      saveThemes([...others, theme]);
      updateSettings({ theme: theme.id });
    } finally {
      base.dispose();
    }
  };

  const removeTheme = (id: string) => {
    if (settings.theme === id) updateSettings({ theme: defaultSettings.theme });
    saveThemes(loadCustomThemes().filter((item) => item.id !== id));
  };

  return (
    <StyleContext.Provider
      value={{
        settings,
        updateSettings,
        resetSettings: () => save(defaultSettings),
        customThemes,
        importTheme,
        removeTheme,
      }}
    >
      {children}
    </StyleContext.Provider>
  );
}

export function useStyle() {
  const context = useContext(StyleContext);
  if (!context) {
    throw new Error("useStyle must be used within a StyleProvider");
  }
  return context;
}
