import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../design/ui.css";
import { App } from "./App";
import "./v2.css";

const rootEl = document.getElementById("root");
if (rootEl) {
  const root = createRoot(rootEl);
  // Synchronous initial mount ensures harness preview scripts and browser checks see ready DOM immediately.
  flushSync(() => {
    root.render(<App />);
  });
}
