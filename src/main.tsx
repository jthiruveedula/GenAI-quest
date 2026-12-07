import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/index.css";

// App shell entry (M1-T7). SW registration is injected by vite-plugin-pwa;
// the update *prompt* UI lives in components/SwUpdatePrompt.tsx
// (registerType "prompt" — never autoUpdate, architecture §8.1).
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
