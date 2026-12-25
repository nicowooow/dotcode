/** Archivos disponibles al importar: ruta -> lectura (diferida, sin descomprimir). */
export type ThemeFiles = Map<string, () => Promise<string>>;

/** Al tema le falta algo, pero se puede crear con lo que hay si el usuario quiere. */
export class IncompleteThemeError extends Error {}

/** Lo único que puede hacer falta de un paquete. */
const USEFUL = /\.(json|jsonc|code-snippets|txt|xml|icls|jar)$/i;
const PACKAGE = /\.(vsix|jar|zip)$/i;

/** Junta los archivos elegidos, abriendo los paquetes .vsix, .jar y .zip. */
export async function readThemeFiles(selected: Iterable<File>): Promise<ThemeFiles> {
  const files: ThemeFiles = new Map();
  for (const file of selected) {
    if (PACKAGE.test(file.name)) await addZip(files, await file.arrayBuffer());
    else files.set(file.name, () => file.text());
  }
  return files;
}

/** Añade las entradas de un ZIP; los .jar de dentro (plugins) también se abren. */
async function addZip(files: ThemeFiles, buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  // El índice está al final, tras un comentario de hasta 64 KB.
  let end = buffer.byteLength - 22;
  const limit = Math.max(0, end - 0xffff);
  while (end >= limit && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < limit) throw new Error("El paquete está dañado o no es un ZIP.");

  const total = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < total; index++) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    const path = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    at += 46 + nameLength + extraLength + commentLength;
    if (!USEFUL.test(path)) continue;

    const read = async () => {
      // La cabecera local repite el nombre, con su propio campo extra.
      const start =
        offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
      const data = new Blob([new Uint8Array(buffer, start, size)]);
      return method === 0
        ? data.arrayBuffer()
        : new Response(
            data.stream().pipeThrough(new DecompressionStream("deflate-raw")),
          ).arrayBuffer();
    };
    if (/\.jar$/i.test(path)) await addZip(files, await read());
    else files.set(path, async () => new TextDecoder().decode(await read()));
  }
}
