import "@fontsource-variable/figtree"; // the app's own text (look A), served from the app itself (OFL, see public/licenses)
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

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
