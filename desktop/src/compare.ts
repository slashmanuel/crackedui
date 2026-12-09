import type { Theme, UiFont } from "./schema/theme";
import { CLOCK } from "./preview";
import { PART_NAME } from "./inside";
import { CORNER, HOTKEY, TASKBAR_ITEM, taskbarItems, TOGGLE, trayIconsOf } from "./shell-draw";
import { EVENTS, ROLES } from "./cursor-sounds";

/*
 * What changed between two versions of a theme, in plain words: "Theme accent colour #5cd2ff to #ff7a59", "Dock position bottom to left".
 * Each theme is flattened to label → readable value, then the two are compared, so a field can't change silently.
 * Left out on purpose: the version number (it always differs), ids, file fingerprints, and which display a part is on (there's one).
 */
const WORD: Record<string, string> = {
  hour12: "12-hour time", showDate: "date", autoHide: "hiding by itself", centered: "centred icons", labels: "app names", webSearch: "web search",
  showRecent: "recent files", showMedia: "media controls", iconSize: "icon size", position: "edge", results: "number of results", hotkey: "shortcut",
  columns: "columns", toggles: "buttons", pinned: "pinned apps", background: "background", accent: "accent", radius: "corners", text: "text colour",
  color: "colour", font: "font", border: "border", corners: "corners", height: "height", width: "width",
};
const PX = new Set(["radius", "iconSize", "height", "width"]);
const FONT: Record<UiFont, string> = { system: "Segoe UI", rounded: "Rounded", serif: "Serif", mono: "Cascadia Code", tech: "Bahnschrift", display: "Display", handwritten: "Handwritten", condensed: "Condensed", modern: "Modern", geometric: "Geometric" };
const TOKEN = /^\{(color|typography|radius)\.(.+)\}$/;
const words = (k: string) => WORD[k] ?? k.replace(/([A-Z])/g, " $1").replace(/-/g, " ").toLowerCase();
const anchor = (a: string) => a.replace("-", " ").replace("center", "centre");

type Kind = "part" | "on-off" | "spot" | "pins";
type Entry = { v: string; kind?: Kind; hash?: string }; // hash: the same file name can hold a different picture
type Part = Theme["components"][number];

function val(k: string, v: unknown): string {
  if (typeof v === "boolean") return v ? "on" : "off";
  if (typeof v === "number") return PX.has(k) ? `${v} px` : String(v);
  if (typeof v !== "string") return String(v);
  const m = TOKEN.exec(v);
  if (m) return `the theme's ${m[2]}`;
  if (k === "font") return FONT[v as UiFont] ?? v;
  if (k === "hotkey") return HOTKEY[v as keyof typeof HOTKEY] ?? v;
  if (k === "corners") return CORNER[v as keyof typeof CORNER]?.label ?? v;
  return v;
}
const where = (c: Part) =>
  c.type === "dock" ? (c.frame.anchor.endsWith("left") ? "left" : c.frame.anchor.endsWith("right") ? "right" : c.frame.anchor.startsWith("top") ? "top" : "bottom")
  : c.type === "clock" ? (CLOCK[c.frame.anchor as keyof typeof CLOCK]?.label.toLowerCase() ?? anchor(c.frame.anchor)) : anchor(c.frame.anchor);

/** A theme as label → readable value. A part's presence is its own entry, so "added" and "removed" can be told apart. */
function flat(t: Theme) {
  const m = new Map<string, Entry>(), set = (k: string, v: string, kind?: Kind, hash?: string) => m.set(k, { v, kind, hash });
  const setFile = (k: string, id: string) => { const a = t.assets.find((x) => x.id === id); set(k, a?.file ?? "a missing file", undefined, a?.sha256); };
  set("Name", t.metadata.name);
  set("Description", t.metadata.description ?? "none");
  set("Author", t.metadata.author ?? "none");
  for (const [n, v] of Object.entries(t.designTokens.color)) set(`Theme ${n} colour`, v);
  for (const [n, v] of Object.entries(t.designTokens.typography)) set(`Theme ${n} font`, FONT[v]);
  for (const [n, v] of Object.entries(t.designTokens.radius)) set(`Theme ${n} corners`, `${v} px`);
  setFile("Wallpaper picture", t.displays[0].wallpaper.asset);
  set("Wallpaper fit", t.displays[0].wallpaper.fit);
  const seen: Record<string, number> = {};
  for (const c of t.components) {
    const n = (seen[c.type] = (seen[c.type] ?? 0) + 1), P = n > 1 ? `${PART_NAME[c.type]} ${n}` : PART_NAME[c.type]; // two docks are allowed: keep them apart
    set(P, "on", "part");
    if (c.type === "dock" || c.type === "clock") { // the other parts take their place from the taskbar's edge, which has its own line
      set(`${P} position`, where(c));
      set(`${P} spot`, `${c.frame.x},${c.frame.y}`, "spot"); // shortcut: frame width and height follow other settings (icon size), so they aren't listed
    }
    set(`${P} shows`, c.layer === "desktop" ? "on the desktop" : "above windows");
    if (c.type === "taskbar") {
      set(`${P} items`, taskbarItems(c).map((k) => (TASKBAR_ITEM[k]?.label ?? k)).join(", ") || "none");
      if (taskbarItems(c).includes("tray")) set(`${P} icons`, trayIconsOf(t, c).map((k) => (TOGGLE[k]?.label ?? k)).join(", ") || "none");
    }
    for (const [k, v] of Object.entries(c.style)) set(`${P} ${words(k)}`, val(k, v));
    for (const [k, v] of Object.entries(c.props)) {
      if (typeof v === "boolean") set(`${P} ${words(k)}`, val(k, v), "on-off");
      else if (k === "items" || k === "trayIcons") continue; // listed below, the same way whether the theme names them or not
      else if (k === "toggles") set(`${P} buttons`, (v as (keyof typeof TOGGLE)[]).map((x) => TOGGLE[x]?.label ?? x).join(", ") || "none");
      else if (k === "pinned") {
        set(`${P} pinned apps`, JSON.stringify((v as { name: string; path: string }[]).map((p) => [p.name, p.path])), "pins");
      } else set(`${P} ${words(k)}`, val(k, v));
    }
  }
  if (t.windows) {
    set(PART_NAME.windows, "on", "part");
    for (const [k, v] of Object.entries(t.windows)) set(`${PART_NAME.windows} ${words(k)}`, val(k, v));
  }
  for (const r of ROLES) { const id = t.cursor?.[r.id as keyof NonNullable<Theme["cursor"]>]; if (id) setFile(`Cursor for ${r.label}`, id); }
  for (const e of EVENTS) { const id = t.sounds?.[e.id as keyof NonNullable<Theme["sounds"]>]; if (id) setFile(`Sound for ${e.label}`, id); }
  return m;
}

/** "Dock pinned apps: added Notes; took out Paint", or reordered, or pointed at other programs under the same names. */
function pinLine(k: string, a: string, b: string) {
  const A: [string, string][] = JSON.parse(a), B: [string, string][] = JSON.parse(b), names = (l: [string, string][]) => l.map((p) => p[0]);
  const added = names(B).filter((n) => !names(A).includes(n)), gone = names(A).filter((n) => !names(B).includes(n));
  if (added.length || gone.length) return `${k}: ${[added.length && `added ${added.join(", ")}`, gone.length && `took out ${gone.join(", ")}`].filter(Boolean).join("; ")}`;
  if (names(A).join() !== names(B).join()) return `${k} put in a new order`;
  return `${k} now open different programs`;
}

/** The changes from `a` to `b`, one plain sentence each, in the order the newer theme lists them. */
export function changes(a: Theme, b: Theme): string[] {
  const A = flat(a), B = flat(b), out: string[] = [];
  const parts = [...A, ...B].filter(([, e]) => e.kind === "part").map(([k]) => k);
  const owner = (k: string) => parts.filter((p) => k.startsWith(p + " ")).sort((x, y) => y.length - x.length)[0];
  for (const k of new Set([...B.keys(), ...A.keys()])) {
    const x = A.get(k), y = B.get(k), kind = (x ?? y)!.kind;
    if (x?.v === y?.v && x?.hash === y?.hash) continue;
    if (kind === "part") { out.push(`${k} ${y ? "added" : "removed"}`); continue; }
    const P = owner(k);
    if (P && (!A.has(P) || !B.has(P))) continue; // inside a part that was added or removed: that line says it
    if (kind === "spot") { if (A.get(`${P} position`)?.v === B.get(`${P} position`)?.v) out.push(`${P} moved to a new spot`); continue; }
    if (kind === "pins") { out.push(pinLine(k, x?.v ?? "[]", y?.v ?? "[]")); continue; }
    if (x && y && x.v === y.v) { out.push(`${k} replaced with a different ${y.v}`); continue; } // same name, other file
    if (kind === "on-off" && x && y) { out.push(`${k} turned ${y.v}`); continue; }
    if (k.startsWith("Cursor for ") || k.startsWith("Sound for ")) { out.push(`${k}: ${x?.v ?? "Windows default"} to ${y?.v ?? "Windows default"}`); continue; }
    out.push(!x ? `${k} set to ${y!.v}` : !y ? `${k} ${x.v} taken out` : `${k} ${x.v} to ${y.v}`);
  }
  return out;
}
