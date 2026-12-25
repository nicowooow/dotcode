import {
  useEffect,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import lateralNavStyles from "../../assets/css/lateral-nav.module.css";
import { type IOptions } from "../layout/interfaces/options";
import { type ICommand } from "../layout/interfaces/workbench";
import { MenuDropdown } from "./menu-dropdown";
import { WindowControls } from "./window-controls";
import Logo from "../../assets/img/favicon.svg";

/** Por debajo de este ancho los menus no caben y los ultimos van en «···». */
const narrowQuery = window.matchMedia("(max-width: 1000px)");
/** Menus que se ven siempre. */
const NARROW_MENUS = 4;

const useIsNarrow = () =>
  useSyncExternalStore(
    (listener) => {
      narrowQuery.addEventListener("change", listener);
      return () => narrowQuery.removeEventListener("change", listener);
    },
    () => narrowQuery.matches,
  );

/** Junta en un solo menu los que no caben. */
function collapseMenus(menus: IOptions[]): IOptions[] {
  const hidden = menus.slice(NARROW_MENUS);
  const items = hidden.flatMap(({ items = [] }, index) => (index ? ["-", ...items] : items));
  return [
    ...menus.slice(0, NARROW_MENUS),
    {
      label: "···",
      href: "#mas",
      title: hidden.map((menu) => menu.label).join(", "),
      // Algun comando esta en dos menus: aqui basta una vez.
      items: items.filter((id, index) => id === "-" || items.indexOf(id) === index),
    },
  ];
}

interface WindowHeaderProps {
  /** Ids de comandos del menu que abre el logo. */
  logoItems: string[];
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
  logoItems,
  rOptions,
  lOptions,
  commands,
  children,
}: WindowHeaderProps) {
  // Menu "abierto" estilo VSCode: se marca con clic y, mientras hay uno
  // abierto, pasar el raton sobre otro menu lo cambia.
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const isNarrow = useIsNarrow();
  const menus = [...rOptions, ...lOptions];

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

  const logoOption: IOptions = {
    label: "DotCode",
    href: "#dotcode",
    title: "Ventanas, proyecto y perfiles",
    items: logoItems,
  };

  const renderMenuOptions = (options: IOptions[]) =>
    options.map((option) => (
      <div key={option.href} className={lateralNavStyles.navItem}>
        <a
          href={option.href}
          title={option.title}
          aria-label={option === logoOption ? option.label : undefined}
          aria-haspopup="true"
          aria-expanded={activeMenu === option.href}
          className={
            option === logoOption
              ? `${lateralNavStyles.navLink} ${lateralNavStyles.logo}`
              : lateralNavStyles.navLink
          }
          onClick={toggleMenu(option)}
          onMouseEnter={() => switchMenu(option)}
        >
          {option === logoOption ? (
            <img src={Logo} alt="" draggable={false} className="size-6" />
          ) : (
            option.label
          )}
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
          {renderMenuOptions([
            logoOption,
            ...(isNarrow && menus.length ? collapseMenus(menus) : menus),
          ])}
        </div>
        {children}
        <WindowControls />
      </div>
    </nav>
  );
}
