import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import {
  SETTINGS_KEY,
  applySettings,
  defaultSettings,
  loadSettings,
  type ISettings,
} from "./settings";

type IStyleContextType = {
  settings: ISettings;
  /** Cambia algunos ajustes: se aplican al momento y se guardan. */
  updateSettings: (changes: Partial<ISettings>) => void;
  resetSettings: () => void;
};
type IStyleProviderProps = {
  children: React.ReactNode;
};
const StyleContext = createContext<IStyleContextType | undefined>(undefined);

/** Tema y ajustes del usuario, compartidos por todas las ventanas. */
export function StyleProvider({ children }: IStyleProviderProps) {
  const [settings, setSettings] = useState(loadSettings);

  // Antes de pintar, para que no se vea un instante el tema por defecto.
  useLayoutEffect(() => applySettings(settings), [settings]);

  // El evento storage avisa de los cambios hechos en las otras ventanas.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_KEY) setSettings(loadSettings());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = (next: ISettings) => {
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  return (
    <StyleContext.Provider
      value={{
        settings,
        updateSettings: (changes) => save({ ...settings, ...changes }),
        resetSettings: () => save(defaultSettings),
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
