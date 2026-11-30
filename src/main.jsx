import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { applyVisual } from "./lib/useVisual";

import "./index.css";
import "./ui.css";

import App from "./App.jsx";

applyVisual(); // before the first render, so the page never flashes the other theme

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
