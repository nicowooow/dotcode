import iconTheme from "../../assets/data/icon-theme.json";

type IconMap = Record<string, string | undefined>;

const extensions: IconMap = iconTheme.extensions;
const names: IconMap = iconTheme.names;
const folders: IconMap = iconTheme.folders;
const foldersOpen: IconMap = iconTheme.foldersOpen;

/** Igual que VSCode: nombre exacto y, si no, la extensión más larga ("d.ts"). */
function fileIconName(path: string): string {
  const name = path.split("/").pop()!.toLowerCase();
  const parts = name.split(".").slice(1);
  const byExtension = parts
    .map((_, index) => extensions[parts.slice(index).join(".")])
    .find(Boolean);
  return names[name] ?? byExtension ?? iconTheme.file;
}

function Icon({ name }: { name: string }) {
  return (
    <img
      src={`/file-icons/${name}.svg`}
      alt=""
      draggable={false}
      className="size-4 shrink-0"
    />
  );
}

/** Icono de archivo del tema Icons (tal7aouy.icons). */
export function FileIcon({ path }: { path: string }) {
  return <Icon name={fileIconName(path)} />;
}

/** Icono de carpeta del mismo tema, abierta o cerrada. */
export function FolderIcon({ name, open }: { name: string; open: boolean }) {
  const key = name.toLowerCase();
  return (
    <Icon
      name={
        open
          ? (foldersOpen[key] ?? iconTheme.folderOpen)
          : (folders[key] ?? iconTheme.folder)
      }
    />
  );
}
