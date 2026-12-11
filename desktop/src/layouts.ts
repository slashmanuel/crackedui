import { create } from "zustand";
import type { Theme } from "./schema/theme";
import type { Screen } from "./frame";
import { dockRect, type Rect } from "./dock-fit";
import { partOf } from "./shell-draw";
import { edgeInsets } from "./edge-draw";

/*
 * Layouts: ways to arrange windows side by side, named by what you do with them, for people who keep several things open.
 * Each zone is a share of the work area: the screen less the taskbar and the dock, which windows don't cover.
 * The pick is a local app setting; a theme can also carry it (format 6 `layout`). While a theme carries one, it wins over the local pick, which stays as it was.
 */
export type Body = "video" | "lines" | "code" | "browser" | "terminal" | "chat";
/** x, y, width and height as shares of the work area, then what the sample window in it shows. */
export type Zone = { x: number; y: number; w: number; h: number; body: Body; app: string };
export type Layout = { id: string; name: string; for: string; zones: Zone[] };

const z = (x: number, y: number, w: number, h: number, body: Body, app: string): Zone => ({ x, y, w, h, body, app });
export const LAYOUTS: Layout[] = [
  { id: "side", name: "Side by side", for: "Compare two things, or copy from one into the other.", zones: [z(0, 0, 1 / 2, 1, "browser", "Browser"), z(1 / 2, 0, 1 / 2, 1, "lines", "Document")] },
  { id: "main-notes", name: "Main and notes", for: "A lecture or a meeting, with your notes beside it.", zones: [z(0, 0, 2 / 3, 1, "video", "Lecture"), z(2 / 3, 0, 1 / 3, 1, "lines", "Notes")] },
  { id: "stack", name: "Main and a stack", for: "Code with a browser and a terminal, or a game with chat and music.", zones: [z(0, 0, 1 / 2, 1, "code", "Code"), z(1 / 2, 0, 1 / 2, 1 / 2, "browser", "Browser"), z(1 / 2, 1 / 2, 1 / 2, 1 / 2, "terminal", "Terminal")] },
  { id: "three", name: "Three columns", for: "Research on the left, your writing in the middle, chat on the right. Best on wide screens.", zones: [z(0, 0, 1 / 3, 1, "browser", "Sources"), z(1 / 3, 0, 1 / 3, 1, "lines", "Writing"), z(2 / 3, 0, 1 / 3, 1, "chat", "Chat")] },
  { id: "wide-centre", name: "Wide centre", for: "One main window between two side panels. Made for ultrawide screens.", zones: [z(0, 0, 1 / 4, 1, "chat", "Chat"), z(1 / 4, 0, 1 / 2, 1, "video", "Stream"), z(3 / 4, 0, 1 / 4, 1, "lines", "Notes")] },
  { id: "grid", name: "Grid of four", for: "Four things in view, like dashboards, logs or calls.", zones: [z(0, 0, 1 / 2, 1 / 2, "browser", "Dashboard"), z(1 / 2, 0, 1 / 2, 1 / 2, "chat", "Call"), z(0, 1 / 2, 1 / 2, 1 / 2, "terminal", "Logs"), z(1 / 2, 1 / 2, 1 / 2, 1 / 2, "lines", "Notes")] },
  { id: "focus", name: "Focus", for: "One window in the middle and nothing else, for writing or reading.", zones: [z(0.15, 0, 0.7, 1, "lines", "Document")] },
];
export const GAPS = [{ v: 0, label: "None" }, { v: 8, label: "Small" }, { v: 16, label: "Roomy" }] as const;
/** Below these, many apps start to squeeze their content or hide parts of it. */
export const NARROW = 500, SHORT = 360;

/** The part of the screen windows can use: all of it less the screen frame and side rail (format 4), a taskbar that stays
 *  shown and the dock, with the dock's gap. Each one trims the edge it sits on, and the deepest one wins. */
export function workArea(t: Theme, s: Screen): Rect {
  const e = edgeInsets(t), bar = partOf(t, "taskbar"), dock = partOf(t, "dock");
  let l = e.left, top = e.top, r = s.w - e.right, b = s.h - e.bottom;
  if (bar && !bar.props.autoHide) { if (bar.props.position === "top") top = Math.max(top, bar.props.height); else b = Math.min(b, s.h - bar.props.height); }
  if (dock && !dock.props.autoHide) {
    const d = dockRect(t, s);
    if (dock.frame.anchor.endsWith("left")) l = Math.max(l, d.x + d.w);
    else if (dock.frame.anchor.endsWith("right")) r = Math.min(r, d.x);
    else b = Math.min(b, d.y);
  }
  return { x: l, y: top, w: Math.max(0, r - l), h: Math.max(0, b - top) };
}

/** Each zone's box on screen `s`, with `gap` px between windows and around them. */
export function zoneRects(l: Layout, area: Rect, gap: number): (Rect & { zone: Zone })[] {
  const ix = area.x + gap / 2, iy = area.y + gap / 2, iw = area.w - gap, ih = area.h - gap;
  return l.zones.map((zone) => ({ zone, x: ix + zone.x * iw + gap / 2, y: iy + zone.y * ih + gap / 2, w: zone.w * iw - gap, h: zone.h * ih - gap }));
}

/** What gets cramped on this screen: "too narrow" below 500 px wide, "too short" below 360 px high. */
export function cramped(l: Layout, area: Rect, gap: number) {
  const r = zoneRects(l, area, gap), w = Math.min(...r.map((x) => x.w)), h = Math.min(...r.map((x) => x.h));
  return { narrow: w < NARROW, short: h < SHORT, w: Math.round(w), h: Math.round(h) };
}

/** The layouts that suit a screen's shape: wide ones for ultrawide, stacked ones for taller screens, halves and two-thirds otherwise. */
export function suits(s: Screen): string[] {
  const r = s.w / s.h;
  return r >= 2.1 ? ["three", "wide-centre"] : r <= 1.55 ? ["stack", "main-notes"] : ["side", "main-notes"];
}
/** The suited layouts that also have room on this work area, so a card never says "suits" and "cramped" at once. */
export const suitsHere = (s: Screen, area: Rect, gap: number) => suits(s).filter((id) => { const c = cramped(layoutById(id), area, gap); return !c.narrow && !c.short; });

const KEY = "window-layout";
const saved = (): { id: string; gap: number } => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (LAYOUTS.some((l) => l.id === v?.id) && GAPS.some((g) => g.v === v?.gap)) return v; } catch { /* unreadable: start fresh */ }
  return { id: "side", gap: 8 };
};
export const useLayout = create<{ id: string; gap: number; set: (p: Partial<{ id: string; gap: number }>) => void }>((set, get) => ({
  ...saved(),
  set: (p) => { set(p); try { localStorage.setItem(KEY, JSON.stringify({ id: get().id, gap: get().gap })); } catch { /* blocked storage: it still applies now */ } },
}));
/** The pick shown now: the theme's own layout if it has one, else the local pick. */
export const pickOf = (t: Theme, local: { id: string; gap: number }) => t.layout ?? local;
export const layoutById = (id: string) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
