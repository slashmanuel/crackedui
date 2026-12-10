import "@fontsource-variable/nunito"; // the Rounded theme font, served from the app itself (OFL, see public/licenses)
// the format 3 text styles, bundled too so a theme looks the same on every PC (OFL, see public/licenses)
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/caveat";
import "@fontsource-variable/oswald";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/outfit";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { startCloudCursor } from "./cloud-cursor";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
const label = isTauri() ? getCurrentWindow().label : "main";
if (label === "dock" || label === "island" || label === "desk" || label === "launcher") {
  // a part's own see-through window (src-tauri/src/dock.rs): just that part, none of the app around it
  // App.css paints the page's background, and App is imported above, so the window is made see-through here
  document.documentElement.style.background = document.body.style.background = "transparent";
  const page = label === "dock" ? import("./dock-window").then((m) => m.DockWindow)
    : label === "launcher" ? import("./launcher-window").then((m) => m.LauncherWindow)
    : import("./part-windows").then((m) => (label === "island" ? m.IslandWindow : m.DeskWindow));
  page.then((Page) => root.render(<React.StrictMode><Page /></React.StrictMode>));
} else {
  startCloudCursor(); // the main window only: the dock, island and desk windows keep the real pointer
  if (isTauri()) {
    // a theme file Windows opened the app with goes straight to Apply to this PC; the dock, island, clock and widgets you applied last come back
    import("./apply-here").then((m) => m.goIfOpened()).catch(() => {});
    import("./dock-window").then((m) => m.restoreDock()).catch(() => {});
    import("./part-windows").then((m) => m.restoreParts()).catch(() => {});
  }
  import("./community").then((m) => m.startCommunity()).catch(() => {}); // who is signed in, on the website and in the app
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
