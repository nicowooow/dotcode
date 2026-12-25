import type { KeyboardEvent } from "react";
import styles from "../../assets/css/lateral-nav.module.css";
import type { ICommand } from "../layout/interfaces/workbench";

interface MenuDropdownProps {
  label: string;
  /** Ids de comandos; "-" es un separador. */
  items: string[];
  commands: ICommand[];
  onClose: () => void;
}

/** Flechas arriba/abajo para moverse por los botones de un menú. */
export function moveMenuFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"),
  ];
  const step = event.key === "ArrowDown" ? 1 : -1;
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  buttons[(index + step + buttons.length) % buttons.length]?.focus();
}

/** Desplegable de un menú de la cabecera. */
export function MenuDropdown({ label, items, commands, onClose }: MenuDropdownProps) {
  return (
    <div role="menu" aria-label={label} className={styles.dropdown} onKeyDown={moveMenuFocus}>
      {items.map((id, index) => {
        if (id === "-") {
          return <div key={index} role="separator" className={styles.dropdownSeparator} />;
        }
        const command = commands.find((item) => item.id === id);
        if (!command) return null;
        return (
          <button
            key={id}
            type="button"
            role="menuitem"
            disabled={!command.run}
            title={command.description}
            className={styles.dropdownItem}
            onClick={() => {
              onClose();
              command.run?.();
            }}
          >
            <span>{command.title}</span>
            {command.keys && <kbd>{command.keys}</kbd>}
          </button>
        );
      })}
    </div>
  );
}
