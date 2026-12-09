// Scratch page (gitignored, *.local): shows Edge shell previews side by side for screenshots.
import "./App.css";
import ReactDOM from "react-dom/client";
import { Preview } from "./preview";
import { ThemeSchema } from "./schema/theme";
import base from "../resources/theme-fixtures/valid/format-4-every-part.json";

const t = ThemeSchema.parse(base);
const right = { ...t, components: t.components.map((c) => (c.type === "rail" ? { ...c, props: { ...c.props, side: "right" as const } } : c)) };
const bare = { ...t, edge: undefined, components: t.components.map((c) => (c.type === "dashboard" ? { ...c, props: { ...c.props, edge: "right" as const, tabs: ["performance", "media"] as ("performance" | "media")[] } } : c)) };
ReactDOM.createRoot(document.getElementById("root")!).render(
  <div style={{ display: "grid", gap: 16 }}>
    {[t, right, bare].map((x, i) => <Preview key={i} t={x as typeof t} dashboard={i !== 1} />)}
  </div>,
);
