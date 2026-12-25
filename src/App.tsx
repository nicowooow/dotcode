import "./App.css";
import rightOption from "./assets/data/right-options.json";
import leftOption from "./assets/data/left-options.json";
import { DetachedWindow } from "./components/layout/detached-window";
import { HeaderTools } from "./components/layout/header-tools";
import { Workbench } from "./components/layout/workbench";
import { SettingsDialog } from "./components/ui/settings-dialog";
import { WindowHeader } from "./components/ui/window-header";
import { isMainWindow } from "./feature/window/native-window";
import { PartDragProvider } from "./feature/workbench/part-drag";
import {
  WorkbenchProvider,
  useWorkbench,
} from "./feature/workbench/workbench-context";

/** Ventana principal: cabecera y zona de trabajo. */
function MainWindow() {
  const { commands } = useWorkbench();
  return (
    <>
      <WindowHeader rOptions={rightOption} lOptions={leftOption} commands={commands}>
        <HeaderTools />
      </WindowHeader>
      <Workbench />
    </>
  );
}

/** Ajustes, en cualquiera de las ventanas. */
function Settings() {
  const { isSettingsOpen, closeSettings } = useWorkbench();
  return isSettingsOpen && <SettingsDialog onClose={closeSettings} />;
}

function App() {
  return (
    <WorkbenchProvider>
      <PartDragProvider>
        {isMainWindow ? <MainWindow /> : <DetachedWindow />}
      </PartDragProvider>
      <Settings />
    </WorkbenchProvider>
  );
}

export default App;
