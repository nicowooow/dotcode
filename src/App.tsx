import "./App.css";
import rightOption from "./assets/data/right-options.json";
import leftOption from "./assets/data/left-options.json";
import { DetachedWindow } from "./components/layout/detached-window";
import { HeaderTools } from "./components/layout/header-tools";
import { SettingsWindow } from "./components/layout/settings-window";
import { Welcome } from "./components/layout/welcome";
import { Workbench } from "./components/layout/workbench";
import { CommandPalette } from "./components/ui/command-palette";
import { Notice } from "./components/ui/notice";
import { Dialogs } from "./components/ui/project-dialogs";
import { WindowHeader } from "./components/ui/window-header";
import { useProfiles } from "./feature/profile/profiles";
import { isMainWindow, isSettingsWindow } from "./feature/window/native-window";
import { PartDragProvider } from "./feature/workbench/part-drag";
import {
  WorkbenchProvider,
  useWorkbench,
} from "./feature/workbench/workbench-context";
import { useWorkspace } from "./feature/workspace/workspace-store";

/** Ventana principal: cabecera y zona de trabajo o, sin proyecto, el inicio. */
function MainWindow() {
  const { commands, paletteQuery } = useWorkbench();
  const { project, isReady } = useWorkspace();
  const { list } = useProfiles();
  const hasProject = project !== null;
  // Con un solo perfil no hay a cuál cambiar.
  const profiles = list.length > 1 ? list.map(({ id }) => `profile.${id}`) : [];
  const logoItems = [
    "window.new",
    "project.new",
    "file.openFolder",
    ...(hasProject ? ["project.technologies", "project.close"] : []),
    "-",
    ...profiles,
    "window.profiles",
    "-",
    "file.advancedSettings",
    "view.reload",
    "window.close",
  ];

  return (
    <>
      <WindowHeader
        logoItems={logoItems}
        rOptions={hasProject ? rightOption : []}
        lOptions={hasProject ? leftOption : []}
        commands={commands}
      >
        {hasProject && <HeaderTools />}
      </WindowHeader>
      {/* Hasta saber si hay proyecto no se pinta el inicio: sería un parpadeo. */}
      {isReady && (hasProject ? <Workbench /> : <Welcome />)}
      {paletteQuery !== null && (
        <CommandPalette key={paletteQuery} initialQuery={paletteQuery} />
      )}
      <Dialogs />
    </>
  );
}

function App() {
  return (
    <WorkbenchProvider>
      <PartDragProvider>
        {isMainWindow ? (
          <MainWindow />
        ) : isSettingsWindow ? (
          <SettingsWindow />
        ) : (
          <DetachedWindow />
        )}
      </PartDragProvider>
      <Notice />
    </WorkbenchProvider>
  );
}

export default App;
