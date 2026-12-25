import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { StyleProvider } from "./feature/style/style-context";
import { OsProvider } from "./feature/window/os-context";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <OsProvider>
      <StyleProvider>
        <App />
      </StyleProvider>
    </OsProvider>
  </React.StrictMode>,
);
