import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App";
import { SettingsProvider } from "@/lib/settings";
import { initAppearance } from "@/lib/appearance";
import "@/styles/globals.css";

initAppearance();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </React.StrictMode>,
);
