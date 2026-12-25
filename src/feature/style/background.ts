import { isImageInOtherProfile } from "../profile/profiles";
import { readValue, writeValue } from "../storage/idb";
import type { ISettings } from "./settings";

/** Donde se guardaba antes de haber perfiles, cuando solo había una. */
const OLD_IMAGE_KEY = "background";
const imageKey = (id: string) => `background:${id}`;

interface IBackgroundImage {
  id: string;
  blob: Blob;
}

/**
 * Guarda la imagen dentro de DotCode y devuelve su id para los ajustes. Borra
 * la que sustituye, salvo que la use otro perfil.
 */
export async function saveBackgroundImage(
  file: File,
  previousId: string | null,
): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} no es una imagen.`);
  const id = crypto.randomUUID();
  await writeValue(imageKey(id), { id, blob: file } satisfies IBackgroundImage);
  if (previousId && !isImageInOtherProfile(previousId)) {
    await writeValue(imageKey(previousId), undefined);
  }
  return id;
}

let shown: { id: string; url: string } | null = null;

/** Pinta el fondo elegido (ver body::before en App.css). */
export async function applyBackground(settings: ISettings) {
  const root = document.documentElement;
  root.style.setProperty("--background-opacity", String(settings.backgroundOpacity));
  root.style.setProperty("--background-size", settings.backgroundSize);
  root.style.setProperty("--background-position", settings.backgroundPosition);
  const id = settings.background ? settings.backgroundImage : null;
  if (!id) {
    root.dataset.background = "off";
    return;
  }
  if (shown?.id !== id) {
    const read = (key: string) => readValue<IBackgroundImage>(key).catch(() => undefined);
    const image = (await read(imageKey(id))) ?? (await read(OLD_IMAGE_KEY));
    if (image?.id !== id) return;
    if (shown) URL.revokeObjectURL(shown.url);
    shown = { id, url: URL.createObjectURL(image.blob) };
    root.style.setProperty("--background-image", `url("${shown.url}")`);
  }
  root.dataset.background = "on";
}
