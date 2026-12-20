import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { IOptions } from "./interfaces/options";
import lateralNavStyles from "../../assets/css/lateral-nav.module.css";
type LateralNavProps = {
  rOptions: IOptions[];
  lOptions: IOptions[];
};
import { getCurrentWindow } from "@tauri-apps/api/window";
import UseSvg, { IUseSvg } from "../ux/use-svg";
import Logo from "./../../assets/img/favicon.svg";

const appWindow = getCurrentWindow();

type IControlsWindow = {
  action: () => void;
  svg: IUseSvg;
};
export function HorizontalNav({ rOptions, lOptions }: LateralNavProps) {
  // Menu "abierto" estilo VSCode: se marca con clic y, mientras hay uno
  // abierto, pasar el raton sobre otro menu lo cambia (sin desplegable aun).
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const [isFullSize, setIsFullSize] = useState<boolean>(false);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveMenu(null);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activeMenu]);

  useEffect(() => {
    const checkWindowState = () => {
      const margin = 15;
      const widthFull = window.outerWidth >= window.screen.availWidth - margin;
      const heightFull =
        window.outerHeight >= window.screen.availHeight - margin;

      // Ventana maximizada (con barra de tareas)
      setIsFullSize(widthFull && heightFull);

      // Pantalla completa (F11 o Fullscreen API)
      const isApiFullscreen = Boolean(document.fullscreenElement);
      const isF11Fullscreen =
        window.innerWidth === window.screen.width &&
        window.innerHeight === window.screen.height;

      setIsFullScreen(isApiFullscreen || isF11Fullscreen);
    };

    // Comprobar nada más montar el componente
    checkWindowState();

    // Escuchar cambios de tamaño (maximizar, arrastrar bordes, F11)
    window.addEventListener("resize", checkWindowState);
    document.addEventListener("fullscreenchange", checkWindowState);

    // Limpiar eventos al desmontar el componente
    return () => {
      window.removeEventListener("resize", checkWindowState);
      document.removeEventListener("fullscreenchange", checkWindowState);
    };
  }, []);

  const minimize = () => {
    try {
      appWindow.minimize();
    } catch (error) {
      console.log(error);
    }
  };
  const maximize = () => {
    try {
      appWindow.toggleMaximize();
    } catch (error) {
      console.log(error);
    }
  };
  const closeWindow = () => {
    try {
      appWindow.close();
    } catch (error) {
      console.log(error);
    }
  };

  const Controls: IControlsWindow[] = [
    {
      action: minimize,
      svg: {
        icon: "minus",
        titleSvg: "minimize",
        className: "size-4",
      },
    },
    {
      action: maximize,
      svg: {
        icon: isFullSize ? "minimize" : "maximize",
        titleSvg: isFullScreen ? "minimize" : "maximize",
        className: "size-4",
      },
    },
    {
      action: closeWindow,
      svg: {
        icon: "close",
        titleSvg: "close window",
        className: "size-4",
      },
    },
  ];
  const renderMenuOptions = (options: IOptions[]) =>
    options.map((option) => (
      <a
        key={option.href}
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
    ));

  return (
    <nav data-nav-root className={lateralNavStyles.lateralNav + " z-99"}>
      <div data-tauri-drag-region className={lateralNavStyles.lateralNavItems}>
        <div className={lateralNavStyles.editorControls}>
          <img src={Logo} alt="DotCode" className="size-6 mx-1 z-1" />
          {renderMenuOptions(rOptions)}
          {renderMenuOptions(lOptions)}
        </div>
        {/* Botones nativos simulados */}
        <div className={lateralNavStyles.windowControls}>
          {Controls.map((Control) => (
            <button
              key={Control.svg.icon}
              onClick={Control.action}
              className={
                lateralNavStyles.windowControlButton +
                " btn-svg " +
                (Control.svg.icon === "close"
                  ? " " + lateralNavStyles.windowControlClose
                  : "")
              }
            >
              <UseSvg
                icon={Control.svg.icon}
                titleSvg={Control.svg.titleSvg}
                className={Control.svg.className}
              />
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
