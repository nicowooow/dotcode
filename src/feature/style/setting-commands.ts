import type { ICommand } from "../../components/layout/interfaces/workbench";
import { themes, type ISettings } from "./settings";
import { settingDefinitions } from "./settings-schema";
import type { ICustomTheme } from "./theme-import";

/** Ajustes que se cambian desde la paleta, sin abrir su ventana. */
export function settingCommands(
  settings: ISettings,
  updateSettings: (changes: Partial<ISettings>) => void,
  customThemes: ICustomTheme[],
): ICommand[] {
  const toggles = settingDefinitions.flatMap((item) => {
    if (item.kind !== "toggle" || item.isUsed?.(settings) === false) return [];
    const { key, title } = item;
    const isOn = settings[key];
    return {
      id: `setting.${key}`,
      category: "Ajustes",
      title: `${title}: ${isOn ? "desactivar" : "activar"}`,
      description: `Ahora está ${isOn ? "activado" : "desactivado"}.`,
      run: () => updateSettings({ [key]: !isOn }),
    };
  });
  return [
    ...toggles,
    ...[...themes, ...customThemes].map(({ id, label }) => ({
      id: `theme.${id}`,
      category: "Ajustes",
      title: `Tema: ${label}`,
      description: settings.theme === id ? "Es el tema actual." : "Cambia a este tema.",
      run: () => updateSettings({ theme: id }),
    })),
  ];
}
