import { createContext, useContext, useMemo, type ReactNode } from "react";

export type OsType = "windows" | "macos" | "linux" | "unknown";

/**
 * Detecta la familia del SO desde el userAgent/platform de la webview.
 * En webviews de escritorio esas cadenas son fiables (Win32/WebView2,
 * Macintosh/WebKit, X11/Linux/WebKitGTK) y no hace falta plugin nativo.
 */
export function detectOs(
  userAgent: string = typeof navigator !== "undefined" ? navigator.userAgent : "",
  platform: string = typeof navigator !== "undefined" ? navigator.platform : "",
): OsType {
  const src = `${platform} ${userAgent}`.toLowerCase();
  // macOS se comprueba primero: "darwin" contiene la subcadena "win".
  if (
    src.includes("macintosh") ||
    src.includes("mac os") ||
    src.includes("darwin")
  ) {
    return "macos";
  }
  if (src.includes("win")) return "windows";
  if (src.includes("linux") || src.includes("android") || src.includes("x11")) {
    return "linux";
  }
  return "unknown";
}

const OsContext = createContext<OsType | undefined>(undefined);

/** Registra el SO una sola vez y lo deja disponible con useOs(). */
export function OsProvider({ children }: { children: ReactNode }) {
  const os = useMemo(() => detectOs(), []);
  return <OsContext.Provider value={os}>{children}</OsContext.Provider>;
}

export function useOs(): OsType {
  const os = useContext(OsContext);
  if (os === undefined) {
    throw new Error("useOs must be used within an OsProvider");
  }
  return os;
}
