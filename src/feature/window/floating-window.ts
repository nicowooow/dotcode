import { isTauri } from "@tauri-apps/api/core";
import {
  PhysicalPosition,
  Window,
  cursorPosition,
  getAllWindows,
  getCurrentWindow,
} from "@tauri-apps/api/window";
import { mainWindowId, windowId } from "./native-window";

export interface ScreenPoint {
  x: number;
  y: number;
}

/** Punto fuera de cualquier pantalla. Mover no quita el foco; ocultar, sí. */
const PARKED: ScreenPoint = { x: -30000, y: -30000 };
const CREATION_TIMEOUT_MS = 5000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Ventana que sigue al ratón durante un arrastre, aunque aún se esté creando. */
export class FloatingWindow {
  private handle: Window | null = null;
  private target: ScreenPoint | null = null;
  private moving: Promise<void> | null = null;

  constructor(readonly id: string) {}

  /** Pide una posición. Si llegan varias a la vez, solo cuenta la última. */
  moveTo(point: ScreenPoint) {
    this.target = point;
    this.moving ??= this.move().finally(() => (this.moving = null));
    return this.moving;
  }

  /** La aparta mientras se ve la vista previa de dónde caería. */
  park() {
    return this.moveTo(PARKED);
  }

  /** Fin del arrastre: la deja en su sitio como una ventana normal. */
  async settle(point: ScreenPoint) {
    await this.moveTo(point);
    await this.handle?.setAlwaysOnTop(false);
    await this.handle?.setFocus();
  }

  private async move() {
    const deadline = Date.now() + CREATION_TIMEOUT_MS;
    while (this.target) {
      this.handle ??= await Window.getByLabel(this.id);
      if (!this.handle) {
        if (Date.now() > deadline) return;
        await wait(30);
        continue;
      }
      const { x, y } = this.target;
      this.target = null;
      await this.handle.setPosition(new PhysicalPosition(x, y));
    }
  }
}

/** Cursor en pantalla: píxeles físicos en Tauri, los del evento si no. */
export async function screenCursor(event: PointerEvent): Promise<ScreenPoint> {
  if (!isTauri()) return { x: event.screenX, y: event.screenY };
  const { x, y } = await cursorPosition();
  return { x: Math.round(x), y: Math.round(y) };
}

/** Esquina de esta ventana en pantalla. */
export async function ownPosition(): Promise<ScreenPoint> {
  if (!isTauri()) return { x: window.screenX, y: window.screenY };
  const { x, y } = await getCurrentWindow().outerPosition();
  return { x, y };
}

export interface WindowArea {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Áreas de las otras ventanas de esta instancia. Se leen una vez por
 * arrastre. Las separadas van antes: suelen estar encima de la principal.
 */
export async function otherWindowAreas(): Promise<WindowArea[]> {
  if (!isTauri()) return [];
  const others = (await getAllWindows())
    .filter((item) => item.label !== windowId)
    .sort((a, b) => Number(a.label === mainWindowId) - Number(b.label === mainWindowId));
  return Promise.all(
    others.map(async (item) => {
      const [{ x, y }, { width, height }] = await Promise.all([
        item.innerPosition(),
        item.innerSize(),
      ]);
      return { id: item.label, x, y, width, height };
    }),
  );
}

/** Área bajo un punto, con la posición relativa dentro de ella (0 a 1). */
export function areaAt(areas: WindowArea[], point: ScreenPoint) {
  for (const area of areas) {
    const fx = (point.x - area.x) / area.width;
    const fy = (point.y - area.y) / area.height;
    if (fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1) return { id: area.id, fx, fy };
  }
  return null;
}
