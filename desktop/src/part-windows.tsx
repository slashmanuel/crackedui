import { useState, type CSSProperties } from "react";
import { invoke } from "@tauri-apps/api/core";
import { FONT, place } from "./frame";
import { ISLAND_MAX, IslandView } from "./island-draw";
import { ClockFace } from "./clock-faces";
import { clockOf, useNow } from "./preview";
import { partOf, WidgetsLayer } from "./shell-draw";
import { checkTheme, resolve, type Anchor, type IslandComponent, type LauncherComponent, type Theme, type UiFont, type WidgetComponent } from "./schema/theme";
import { goLive } from "./system-media";
import type { Rect } from "./dock-fit";

/*
 * The island, the desktop clock and the widgets on the real screen (docs/plans/native-apply.md, order of work, step 3), drawn the
 * same way as the dock (src/dock-window.tsx): Apply saves the theme, the Rust side (src-tauri/src/dock.rs, show_part) opens a
 * see-through window, and the page in it draws with the preview's own code at real size (--u: 1px makes the preview's units pixels).
 * The island stays on top and takes the pointer only over its resting pill. The desk (clock and widgets) sits under every window
 * and takes the pointer only over a music widget, so the desktop's own icons still work. Both may read what's playing and the
 * volume from Windows and press the music buttons (capabilities/parts.json, system-media.ts), and nothing else.
 */
export const PARTS_KEY = "crackedui.parts";
const AREA_KEY = "crackedui.parts.area";
type Area = { w: number; h: number };
const MARGIN = 24; // room for the island's shadow
const REST_H = 28, GLYPH_W = 22;

const axes = (a: Anchor) => (a === "center" ? ["center", "center"] : a.split("-")) as [string, string];

/** A w × h box at a frame's anchor on the work area, plus room for a shadow, as the window that holds a part. */
export function anchored(f: { anchor: Anchor; x: number; y: number }, w: number, hh: number, area: Area): Rect {
  const [v, h] = axes(f.anchor);
  const x = h === "left" ? f.x : h === "right" ? area.w + f.x - w : area.w / 2 + f.x - w / 2;
  const y = v === "top" ? f.y : v === "bottom" ? area.h + f.y - hh : area.h / 2 + f.y - hh / 2;
  return { x: Math.round(x - MARGIN), y: Math.round(y - MARGIN), w: w + 2 * MARGIN, h: hh + 2 * MARGIN };
}
/** The same anchor inside such a window, so the part sits in it as it does on the screen. */
export const inWindow = <F extends { anchor: Anchor; x: number; y: number }>(f: F): F => {
  const [v, h] = axes(f.anchor);
  return { ...f, x: h === "left" ? MARGIN : h === "right" ? -MARGIN : 0, y: v === "top" ? MARGIN : v === "bottom" ? -MARGIN : 0 };
};

/** The island's window: the biggest it grows, at its anchor, plus room for its shadow; and its resting pill inside that window. */
export function islandWindow(p: IslandComponent, area: Area): { place: Rect; inside: Rect; frame: IslandComponent["frame"] } {
  const [v, h] = axes(p.frame.anchor), { w, h: hh } = ISLAND_MAX, f = p.frame, box = anchored(f, w, hh, area);
  // the pill at rest: one glyph for each thing it watches (island-draw.tsx draws it 22 px plus 22 a glyph wide, 28 tall)
  const rw = 22 + Math.max(1, p.props.shows.length) * GLYPH_W;
  const rx = h === "left" ? MARGIN : h === "right" ? MARGIN + w - rw : MARGIN + (w - rw) / 2;
  const ry = v === "top" ? MARGIN : v === "bottom" ? MARGIN + hh - REST_H : MARGIN + (hh - REST_H) / 2;
  const inside = { x: Math.round(rx), y: Math.round(ry), w: rw, h: REST_H };
  return { place: box, inside, frame: inWindow(f) }; // the same anchor inside the window, so it grows the way it does on the preview
}

/** Where the desk takes the pointer: over the first music widget, so its buttons can be pressed. The desk window covers the work area. */
export function deskHot(t: Theme, area: Area): { inside?: Rect } {
  const m = t.components.find((c): c is WidgetComponent => c.type === "widget" && c.props.kind === "media");
  const f = m?.frame;
  if (!f || f.width === "auto" || f.height === "auto") return {};
  const r = anchored(f, f.width, f.height, area);
  return { inside: { x: r.x + MARGIN, y: r.y + MARGIN, w: f.width, h: f.height } };
}

/** Puts the theme's island, clock and widgets on the screen, or takes away the ones it has none of. A part's failure is said, not thrown. */
export async function showParts(t: Theme): Promise<string> {
  const area = await invoke<Area>("work_area");
  const kept: Theme = structuredClone(t);
  const dock = kept.components.find((c) => c.type === "dock");
  if (dock?.type === "dock") dock.props.pinned = []; // these windows never open apps
  localStorage.setItem(PARTS_KEY, JSON.stringify(kept));
  localStorage.setItem(AREA_KEY, JSON.stringify(area));
  const isle = partOf(kept, "island"), desk = !!clockOf(kept) || kept.components.some((c) => c.type === "widget");
  const said: string[] = [];
  const run = (name: string, p: Promise<unknown>) => p.catch((e) => { said.push(`The ${name} didn't show: ${String(e)}.`); });
  const iw = isle && islandWindow(isle, area);
  // an island takes the pointer over its pill when it grows on hover, or when a click there plays or pauses the music
  await run("island", iw ? invoke("show_part", { part: "island", place: iw.place, ...((isle.props.expandOnHover || isle.props.shows.includes("media")) && { inside: iw.inside }) }) : invoke("hide_part", { part: "island" }));
  await run("clock and widgets", desk ? invoke("show_part", { part: "desk", place: { x: 0, y: 0, w: area.w, h: area.h }, ...deskHot(kept, area) }) : invoke("hide_part", { part: "desk" }));
  const l = partOf(kept, "launcher");
  await run("launcher", invoke("set_launcher", l ? { hotkey: l.props.hotkey, place: launcherWindow(l, area) } : {}));
  return said.map((s) => ` ${s}`).join("");
}

/** The launcher's window: the panel at its full height, at its anchor. Its look is the preview's (shell-draw.tsx, Launcher). */
export function launcherWindow(l: LauncherComponent, area: Area): Rect {
  return anchored(l.frame, l.props.width, launcherHeight(l), area);
}
// padding, the search box, the gap, the rows, the web row (40 + 4 margin + 1 line), one status line, padding
export const launcherHeight = (l: LauncherComponent) => 10 + 48 + 8 + l.props.results * 40 + (l.props.webSearch ? 45 : 0) + 28 + 10;
export async function hideParts() {
  localStorage.removeItem(PARTS_KEY);
  localStorage.removeItem(AREA_KEY);
  await Promise.all([invoke("hide_part", { part: "island" }), invoke("hide_part", { part: "desk" }), invoke("set_launcher", {})]);
}
/** The theme the part windows draw; one that no longer passes the rules draws nothing. */
export function savedParts(): Theme | null {
  try { const r = checkTheme(JSON.parse(localStorage.getItem(PARTS_KEY) ?? "null")); return r.ok ? r.theme : null; } catch { return null; }
}
export function savedArea(): Area {
  try { const a = JSON.parse(localStorage.getItem(AREA_KEY) ?? "null"); if (a && a.w > 0 && a.h > 0) return { w: a.w, h: a.h }; } catch { /* the screen's own size below */ }
  return { w: window.screen.availWidth, h: window.screen.availHeight };
}
export const restoreParts = () => { const t = savedParts(); return t ? showParts(t) : Promise.resolve(""); };

// the preview sets one font for the whole screen, the clock's, and the island and widgets measure their words in it
export const stage = (t: Theme): CSSProperties => {
  const clock = clockOf(t);
  return { position: "fixed", inset: 0, overflow: "hidden", ["--u" as string]: "1px", fontFamily: FONT[clock ? (resolve(t, clock.style.font) as UiFont) : "system"] };
};

/** The page inside the island's window. */
export function IslandWindow() {
  goLive();
  const [t] = useState(savedParts), p = t && partOf(t, "island");
  if (!t || !p) return null;
  const { frame } = islandWindow(p, savedArea());
  return <div data-stage style={stage(t)}><IslandView t={t} p={{ ...p, frame }} /></div>;
}

/** The page inside the desk's window: the clock and the widgets, under every window. */
export function DeskWindow() {
  goLive();
  const [t] = useState(savedParts), now = useNow();
  if (!t) return null;
  const clock = clockOf(t), size = clock ? Math.max(1, clock.frame.height === "auto" ? 44 : clock.frame.height * 0.46) : 1;
  return (
    <div data-stage style={stage(t)}>
      {clock && (
        <div data-part="clock" aria-hidden style={{ ...place(clock.frame), color: resolve(t, clock.style.color), textShadow: "0 1px 6px rgba(0,0,0,.35)" }}>
          <ClockFace face={clock.props.face} now={now} hour12={clock.props.hour12} size={size} />
          {clock.props.showDate && <div style={{ fontSize: Math.max(9, size * 0.34), marginTop: size * 0.14, opacity: 0.85, whiteSpace: "nowrap" }}>{now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</div>}
        </div>
      )}
      <WidgetsLayer t={t} now={now} />
    </div>
  );
}
