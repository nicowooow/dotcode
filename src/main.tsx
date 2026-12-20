import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { StyleProvider } from "./feature/style/style-context";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <StyleProvider>
      <App />
    </StyleProvider>
  </React.StrictMode>,
);
