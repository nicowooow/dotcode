import { focusCurrentWindow } from "../window/native-window";

/**
 * Un proyecto solo puede estar abierto en una ventana: dos a la vez se
 * pisarían lo que no está guardado. El navegador suelta el bloqueo solo si la
 * ventana se cierra o se cuelga.
 */
const channel = new BroadcastChannel("dotcode-projects");
let owned: string | null = null;

channel.onmessage = ({ data }: MessageEvent<string>) => {
  if (data === owned) focusCurrentWindow();
};

/**
 * Reserva un proyecto para esta ventana y devuelve cómo soltarlo. Si lo tiene
 * otra, la trae delante y devuelve null. `waitMs` es para una recarga: la
 * página anterior puede tardar un instante en soltarlo.
 */
export function claimProject(path: string, waitMs = 0): Promise<(() => void) | null> {
  return new Promise((resolve) => {
    const hold = (lock: Lock | null) => {
      if (!lock) {
        channel.postMessage(path);
        resolve(null);
        return;
      }
      return new Promise<void>((release) => {
        resolve(() => {
          if (owned === path) owned = null;
          release();
        });
      });
    };
    const options = waitMs ? { signal: AbortSignal.timeout(waitMs) } : { ifAvailable: true };
    navigator.locks.request(`dotcode-project:${path}`, options, hold).catch(() => hold(null));
  });
}

/** Apunta cuál es el proyecto de esta ventana, para responder por él. */
export const ownProject = (path: string | null) => void (owned = path);
