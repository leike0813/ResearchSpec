import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../design/ui.css";
import { App } from "./App";
import "./revision-master.css";

const rootEl = document.getElementById("root");
if (rootEl) {
  const root = createRoot(rootEl);
  flushSync(() => {
    root.render(<App />);
  });
}
