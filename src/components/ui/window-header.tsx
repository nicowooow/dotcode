import {
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import lateralNavStyles from "../../assets/css/lateral-nav.module.css";
import { type IOptions } from "../layout/interfaces/options";
import { type ICommand } from "../layout/interfaces/workbench";
import { MenuDropdown } from "./menu-dropdown";
import { WindowControls } from "./window-controls";
import Logo from "../../assets/img/favicon.svg";

interface WindowHeaderProps {
  rOptions: IOptions[];
  lOptions: IOptions[];
  /** Comandos a los que apuntan los `items` de cada menu. */
  commands: ICommand[];
  /** Herramientas entre los menus y los botones de ventana. */
  children?: ReactNode;
}

/**
 * Cabecera de la ventana principal: logo, menus, herramientas y botones de
 * ventana (estos, segun el SO, en window-controls.tsx).
 */
export function WindowHeader({
  rOptions,
  lOptions,
  commands,
  children,
}: WindowHeaderProps) {
  // Menu "abierto" estilo VSCode: se marca con clic y, mientras hay uno
  // abierto, pasar el raton sobre otro menu lo cambia.
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const toggleMenu = (option: IOptions) => (event: ReactMouseEvent) => {
    event.preventDefault();
    setActiveMenu((prev) => (prev === option.href ? null : option.href));
  };

  const switchMenu = (option: IOptions) => {
    if (activeMenu !== null) {
      setActiveMenu(option.href);
    }
  };

  useEffect(() => {
    if (activeMenu === null) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest("[data-nav-root]")) {
        setActiveMenu(null);
      }
    };
    // Tambien con un atajo: lo que abra no debe quedar bajo el menu.
    const closeOnKey = (event: KeyboardEvent) => {
      const isShortcut = event.ctrlKey || event.altKey || event.metaKey;
      if (event.key === "Escape" || isShortcut) setActiveMenu(null);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnKey);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnKey);
    };
  }, [activeMenu]);

  const renderMenuOptions = (options: IOptions[]) =>
    options.map((option) => (
      <div key={option.href} className={lateralNavStyles.navItem}>
        <a
          href={option.href}
          title={option.title}
          aria-haspopup="true"
          aria-expanded={activeMenu === option.href}
          className={lateralNavStyles.navLink}
          onClick={toggleMenu(option)}
          onMouseEnter={() => switchMenu(option)}
        >
          {option.label}
        </a>
        {option.items && activeMenu === option.href && (
          <MenuDropdown
            label={option.label}
            items={option.items}
            commands={commands}
            onClose={() => setActiveMenu(null)}
          />
        )}
      </div>
    ));

  return (
    <nav data-nav-root className={lateralNavStyles.lateralNav + " z-99"}>
      <div data-tauri-drag-region className={lateralNavStyles.lateralNavItems}>
        <div className={lateralNavStyles.editorControls}>
          <img src={Logo} alt="DotCode" className="size-6 mx-1 z-1" />
          {renderMenuOptions(rOptions)}
          {renderMenuOptions(lOptions)}
        </div>
        {children}
        <WindowControls />
      </div>
    </nav>
  );
}
