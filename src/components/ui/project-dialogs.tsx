import { useState, type FormEvent, type ReactNode } from "react";
import styles from "../../assets/css/dialog.module.css";
import viewStyles from "../../assets/css/views.module.css";
import {
  createProfile,
  removeProfile,
  renameProfile,
  switchProfile,
  useProfiles,
} from "../../feature/profile/profiles";
import { usesDatabase } from "../../feature/project/technologies";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { backend } from "../../feature/workspace/backend";
import {
  createProject,
  joinPath,
  setTechnologies,
  useWorkspace,
} from "../../feature/workspace/workspace-store";
import { Dialog } from "./dialog";
import { TechnologyPicker } from "./technology-picker";

const LOCATION_KEY = "dotcode.projectsLocation";

const errorText = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

/** El diálogo abierto en esta ventana, si hay alguno. */
export function Dialogs() {
  const { dialog, openDialog } = useWorkbench();
  const close = () => openDialog(null);
  switch (dialog) {
    case "newProject":
      return <NewProjectDialog onClose={close} />;
    case "technologies":
      return <TechnologiesDialog onClose={close} />;
    case "profiles":
      return <ProfilesDialog onClose={close} />;
    default:
      return null;
  }
}

/** Botones de un diálogo, con el error encima. */
function Actions({ error, children }: { error?: string; children: ReactNode }) {
  return (
    <>
      {error && (
        <p role="alert" className={viewStyles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>{children}</div>
    </>
  );
}

/** Proyecto nuevo: nombre, carpeta y tecnologías. */
function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const { showTool } = useWorkbench();
  const [name, setName] = useState("");
  const [location, setLocation] = useState(() => localStorage.getItem(LOCATION_KEY) ?? "");
  const [technologies, setSelected] = useState<string[]>(["git"]);
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const choose = async () => {
    setError("");
    try {
      const folder = await backend.pickFolder("Dónde crear el proyecto");
      if (folder) setLocation(folder);
    } catch (reason) {
      setError(errorText(reason));
    }
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setIsCreating(true);
    try {
      await createProject(name.trim(), location.trim(), technologies);
      localStorage.setItem(LOCATION_KEY, location.trim());
      // Lo siguiente es conectarla.
      if (usesDatabase(technologies)) showTool("database");
      onClose();
    } catch (reason) {
      setError(errorText(reason));
      setIsCreating(false);
    }
  };

  return (
    <Dialog title="Nuevo proyecto" onClose={onClose}>
      <form className={styles.form} onSubmit={create}>
        <label>
          Nombre
          <input
            autoFocus
            value={name}
            placeholder="mi-proyecto"
            className={viewStyles.input}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Dónde
          <span className={styles.location}>
            <input
              value={location}
              placeholder="Carpeta que lo contendrá"
              className={viewStyles.input}
              onChange={(event) => setLocation(event.target.value)}
            />
            <button type="button" className={viewStyles.primaryButton} onClick={() => void choose()}>
              Elegir…
            </button>
          </span>
        </label>
        {name.trim() && location.trim() && (
          <p className={viewStyles.note}>Se creará en {joinPath(location.trim(), name.trim())}</p>
        )}
        <div className={styles.scroll}>
          <TechnologyPicker value={technologies} onChange={setSelected} />
        </div>
        <p className={viewStyles.note}>
          Traen sus archivos de inicio y sus snippets; Git, SQL y NoSQL, además, su panel. Se
          pueden cambiar después.
        </p>
        <Actions error={error}>
          <button type="button" className={styles.secondary} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isCreating || !name.trim() || !location.trim()}
            className={viewStyles.primaryButton}
          >
            {isCreating ? "Creando…" : "Crear proyecto"}
          </button>
        </Actions>
      </form>
    </Dialog>
  );
}

/** Tecnologías del proyecto abierto. No toca sus archivos. */
function TechnologiesDialog({ onClose }: { onClose: () => void }) {
  const { technologies } = useWorkspace();
  const [selected, setSelected] = useState(technologies);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await setTechnologies(selected);
      onClose();
    } catch (reason) {
      setError(errorText(reason));
    }
  };

  return (
    <Dialog title="Tecnologías del proyecto" onClose={onClose}>
      <form className={styles.form} onSubmit={save}>
        <div className={styles.scroll}>
          <TechnologyPicker value={selected} onChange={setSelected} />
        </div>
        <p className={viewStyles.note}>
          Deciden qué snippets y paneles trae DotCode aquí. Tus archivos no cambian: solo se
          guarda en .dotcode/project.json.
        </p>
        <Actions error={error}>
          <button type="button" className={styles.secondary} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className={viewStyles.primaryButton}>
            Guardar
          </button>
        </Actions>
      </form>
    </Dialog>
  );
}

/** Cambiar de perfil, crearlos, renombrarlos y borrarlos. */
function ProfilesDialog({ onClose }: { onClose: () => void }) {
  const { active, list } = useProfiles();
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);

  return (
    <Dialog title="Perfiles" onClose={onClose}>
      <p className={viewStyles.note}>
        Cada perfil tiene sus ajustes, atajos, snippets y paneles. Los proyectos y los temas
        importados son los mismos en todos.
      </p>
      <ul className={styles.profiles}>
        {list.map((profile) => (
          <li key={profile.id}>
            <input
              type="radio"
              name="profile"
              aria-label={`Usar ${profile.name}`}
              checked={profile.id === active}
              onChange={() => switchProfile(profile.id)}
            />
            <input
              defaultValue={profile.name}
              aria-label={`Nombre de ${profile.name}`}
              className={viewStyles.input}
              onBlur={(event) => {
                const next = event.target.value.trim();
                if (!next) event.target.value = profile.name;
                else if (next !== profile.name) renameProfile(profile.id, next);
              }}
            />
            {profile.id !== active && (
              <button
                type="button"
                aria-label={`Borrar ${profile.name}`}
                className={styles.secondary}
                onBlur={() => setRemoving(null)}
                onClick={() =>
                  removing === profile.id ? removeProfile(profile.id) : setRemoving(profile.id)
                }
              >
                {removing === profile.id ? "¿Seguro? Borrar" : "Borrar"}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className={styles.location}
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          createProfile(name.trim());
          setName("");
        }}
      >
        <input
          value={name}
          placeholder="Nombre del perfil nuevo"
          aria-label="Nombre del perfil nuevo"
          className={viewStyles.input}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" disabled={!name.trim()} className={viewStyles.primaryButton}>
          Crear como el actual
        </button>
      </form>
      <Actions>
        <button type="button" className={styles.secondary} onClick={onClose}>
          Cerrar
        </button>
      </Actions>
    </Dialog>
  );
}
