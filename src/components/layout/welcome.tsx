import { useState } from "react";
import viewStyles from "../../assets/css/views.module.css";
import styles from "../../assets/css/welcome.module.css";
import Logo from "../../assets/img/favicon.svg";
import { SAMPLE_PATH, forgetProject, useProjects } from "../../feature/project/projects";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import { folderName } from "../../feature/workspace/workspace-store";
import { ThemePicker } from "../ui/theme-picker";
import UseSvg from "../ux/use-svg";

/** Inicio, cuando no hay ningún proyecto abierto. */
export function Welcome() {
  const { runCommand } = useWorkbench();
  const [view, setView] = useState<"projects" | "customize">("projects");
  const renderTab = (id: typeof view, label: string) => (
    <button
      type="button"
      aria-current={view === id ? "page" : undefined}
      className={viewStyles.row}
      onClick={() => setView(id)}
    >
      {label}
    </button>
  );

  return (
    <main className={styles.welcome}>
      <nav aria-label="Inicio" className={styles.sidebar}>
        <div className={styles.brand}>
          <img src={Logo} alt="" className="size-9" />
          <h1>DotCode</h1>
        </div>
        {renderTab("projects", "Proyectos")}
        {renderTab("customize", "Personalizar")}
      </nav>
      {view === "projects" ? (
        <ProjectList />
      ) : (
        <section aria-label="Personalizar" className={styles.content}>
          <h2>Tema</h2>
          <ThemePicker />
          <button
            type="button"
            className={`${viewStyles.primaryButton} ${styles.more}`}
            onClick={() => runCommand("file.advancedSettings")}
          >
            Todos los ajustes…
          </button>
        </section>
      )}
    </main>
  );
}

function ProjectList() {
  const { runCommand, openProject } = useWorkbench();
  const projects = useProjects();
  const [filter, setFilter] = useState("");
  const recent = projects.filter(({ path }) => path !== SAMPLE_PATH);
  const visible = recent.filter(({ path }) => path.toLowerCase().includes(filter.toLowerCase()));

  return (
    <section aria-label="Proyectos" className={styles.content}>
      <div className={styles.actions}>
        <input
          value={filter}
          placeholder="Buscar proyectos"
          aria-label="Buscar proyectos"
          className={viewStyles.input}
          onChange={(event) => setFilter(event.target.value)}
        />
        <button
          type="button"
          className={viewStyles.primaryButton}
          onClick={() => runCommand("project.new")}
        >
          Nuevo proyecto
        </button>
        <button
          type="button"
          className={viewStyles.primaryButton}
          onClick={() => runCommand("file.openFolder")}
        >
          Abrir
        </button>
      </div>
      {recent.length === 0 && (
        <p className={viewStyles.note}>Aquí aparecerán los proyectos que abras.</p>
      )}
      {recent.length > 0 && visible.length === 0 && (
        <p className={viewStyles.note}>Ningún proyecto coincide con «{filter}».</p>
      )}
      <ul className={styles.projects}>
        {visible.map(({ path }) => {
          const name = folderName(path);
          return (
            <li key={path}>
              <button type="button" className={styles.project} onClick={() => openProject(path)}>
                <span aria-hidden className={styles.initial}>
                  {name.slice(0, 2).toUpperCase()}
                </span>
                <span className={styles.name}>
                  {name}
                  <small>{path}</small>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Quitar ${name} de la lista`}
                className={styles.forget}
                onClick={() => forgetProject(path)}
              >
                <UseSvg icon="close" titleSvg="Quitar de la lista" className="size-3" />
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.sample} onClick={() => openProject(SAMPLE_PATH)}>
        Probar con el proyecto de ejemplo
      </button>
    </section>
  );
}
