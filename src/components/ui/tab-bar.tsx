import { useState, type FormEvent } from "react";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import type { GenericTabItem } from "./interfaces/generic-tab";

interface TabBarProps {
  tabs: GenericTabItem[];
  activeId: string | null;
  error: string | null;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onDetach: (id: string) => void;
  onNewTab: (url: string) => void;
  onDismissError: () => void;
}

/** Tira de pestañas agrupadas (las flotantes no salen aquí). */
export function TabBar({
  tabs,
  activeId,
  error,
  onSelect,
  onClose,
  onDetach,
  onNewTab,
  onDismissError,
}: TabBarProps) {
  const [url, setUrl] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onNewTab(url.trim());
    setUrl("");
  };

  return (
    <div className={tabBarStyles.tabBar}>
      {tabs
        .filter((tab) => tab.mode === "grouped")
        .map((tab) => (
          <div
            key={tab.id}
            title={tab.url}
            className={
              tabBarStyles.tab +
              (tab.id === activeId ? " " + tabBarStyles.tabActive : "")
            }
            onClick={() => onSelect(tab.id)}
          >
            <span className={tabBarStyles.tabTitle}>{tab.title}</span>
            <button
              type="button"
              title="Soltar dentro de la ventana"
              className={tabBarStyles.tabAction}
              onClick={(event) => {
                event.stopPropagation();
                onDetach(tab.id);
              }}
            >
              ⧉
            </button>
            <button
              type="button"
              title="Cerrar pestaña"
              className={tabBarStyles.tabAction}
              onClick={(event) => {
                event.stopPropagation();
                onClose(tab.id);
              }}
            >
              ×
            </button>
          </div>
        ))}

      {error && (
        <span className={tabBarStyles.errorText} title={error}>
          {error}
          <button
            type="button"
            className={tabBarStyles.tabAction}
            onClick={onDismissError}
          >
            ×
          </button>
        </span>
      )}

      <form className={tabBarStyles.urlForm} onSubmit={handleSubmit}>
        <input
          className={tabBarStyles.urlInput}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
        />
        <button type="submit" className={tabBarStyles.urlButton}>
          + Abrir
        </button>
      </form>
    </div>
  );
}
