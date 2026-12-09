import { create } from "zustand";
import type { Theme, WidgetComponent } from "./schema/theme";
import { SCREEN, type Frame, type Screen } from "./frame";
import { dockRect, type Rect } from "./dock-fit";
import { clockRect, taskbarRect } from "./look-check";
import { shortcutRects } from "./desktop-draw";

/*
 * Screen fit: the preview drawn at the shape and scaling of a real screen, and what stops fitting there.
 * Windows sizes parts in logical pixels, the screen's pixels divided by its scaling, so a 1920 × 1080 screen at 125% is 1536 × 864
 * to the theme and every part looks smaller on it than at 150%. Preview only: the theme format has one layout for every display.
 */
export type Shape = "yours" | "16:9" | "16:10" | "3:2" | "21:9" | "air13" | "pro14" | "imac24" | "studio27";
/** Mac screens: native pixels from apple.com/macbook-air/specs, /macbook-pro/specs, /imac/specs and /studio-display/specs (seen 9 Dec 2026),
 *  drawn at 2×, the Retina setting (the 13-inch Air's default fits a little more, and the card says so). */
export const SHAPES: Record<Exclude<Shape, "yours">, { label: string; w: number; h: number; mac?: true }> = {
  "16:9": { label: "16:9 widescreen", w: 1920, h: 1080 },
  "16:10": { label: "16:10 laptop", w: 1920, h: 1200 },
  "3:2": { label: "3:2 Surface-style", w: 2256, h: 1504 },
  "21:9": { label: "21:9 ultrawide", w: 3440, h: 1440 },
  air13: { label: "13-inch MacBook Air", w: 2560, h: 1664, mac: true },
  pro14: { label: "14-inch MacBook Pro", w: 3024, h: 1964, mac: true },
  imac24: { label: "24-inch iMac", w: 4480, h: 2520, mac: true },
  studio27: { label: "27-inch Studio Display", w: 5120, h: 2880, mac: true },
};
export const isMacShape = (shape: Shape) => shape !== "yours" && !!SHAPES[shape]?.mac;
export const SCALES = [1, 1.25, 1.5];

/** This computer's screen in real pixels and its scaling, or null where the browser doesn't say. */
export function yourScreen(): { w: number; h: number; scale: number } | null {
  const k = globalThis.devicePixelRatio || 1, w = globalThis.screen?.width ?? 0, h = globalThis.screen?.height ?? 0;
  return w > 0 && h > 0 ? { w: Math.round(w * k), h: Math.round(h * k), scale: Math.round(k * 100) / 100 } : null;
}

/** The screen a choice stands for, in logical px. 16:9 at 150% is 1280 × 720, the size every preview is drawn at by default. */
export function screenOf(shape: Shape, scale: number): Screen {
  const p = (shape === "yours" ? yourScreen() : SHAPES[shape]) ?? SHAPES["16:9"], k = isMacShape(shape) ? 2 : Number.isFinite(scale) && scale >= 0.5 ? scale : 1.5; // a bad value from storage or a phrase: the default
  return { w: Math.round(p.w / k), h: Math.round(p.h / k) };
}

/** Starts at 16:9 and 150%, so every preview looks as it always has. Picking Your screen also takes its scaling, read then, so it
 *  follows the window to another monitor. */
export const useScreenFit = create<{ shape: Shape; scale: number; pick: (p: { shape?: Shape; scale?: number }) => void }>((set) => ({
  shape: "16:9", scale: 1.5,
  pick: (p) => set((now) => {
    if (p.scale) return p;
    if (p.shape === "yours") return { ...p, scale: yourScreen()?.scale ?? 1.5 };
    // leaving Your screen: a scaling only it offers (200% on a Retina laptop) would draw 16:9 at 960 × 540, so take the usual 150%
    if (p.shape && now.shape === "yours" && !SCALES.includes(now.scale)) return { ...p, scale: 1.5 };
    return p;
  }),
}));

/* ---------- what stops fitting ---------- */
type Spot = { id: string; name: string; moves: boolean; r: Rect };
const EDGE = 4, GAP = 16; // px a part may cross before it counts, and the room a fix leaves

/** Every part that sits somewhere on the screen, with its box at screen `s`. Only the clock and widgets can be moved by a fix:
 *  the dock and taskbar sit on their edge by design. A hidden taskbar is left out, as it only shows when you point at it. */
function spots(t: Theme, s: Screen): Spot[] {
  const out: Spot[] = [], cr = clockRect(t, s), bar = taskbarRect(t, s);
  if (cr) out.push({ id: t.components.find((c) => c.type === "clock")!.id, name: "the clock", moves: true, r: cr });
  if (t.components.some((c) => c.type === "dock")) out.push({ id: "dock", name: "the dock", moves: false, r: dockRect(t, s) });
  if (bar && !t.components.some((c) => c.type === "taskbar" && c.props.autoHide)) out.push({ id: "taskbar", name: "the taskbar", moves: false, r: bar });
  for (const w of t.components.filter((c): c is WidgetComponent => c.type === "widget"))
    out.push({ id: w.id, name: `the ${w.props.kind} widget`, moves: true, r: widgetRect(w, s) });
  // shortcuts keep their grid place (moving one is a drag on the Desktop page), so a widget on top of one is what steps aside
  for (const c of shortcutRects(t, s)) out.push({ id: `shortcut:${c.id}`, name: /shortcut$/i.test(c.label) ? `the ${c.label}` : `the ${c.label} shortcut`, moves: false, r: c.r });
  return out;
}

/** A widget's box: its frame pinned to its corner. An "auto" size is taken as the Widgets page's 300 × 160.
 *  shortcut: the drawn size of an "auto" widget depends on its text; measure it if themes start to use auto. */
export function widgetRect(w: WidgetComponent, s: Screen): Rect {
  const f = w.frame, ww = f.width === "auto" ? 300 : f.width, hh = f.height === "auto" ? 160 : f.height;
  const [v, h] = f.anchor === "center" ? ["center", "center"] : f.anchor.split("-");
  return { x: h === "left" ? f.x : h === "right" ? s.w + f.x - ww : s.w / 2 + f.x - ww / 2, y: v === "top" ? f.y : v === "bottom" ? s.h + f.y - hh : s.h / 2 + f.y - hh / 2, w: ww, h: hh };
}

const overlap = (a: Rect, b: Rect) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > EDGE && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > EDGE;
const outside = (r: Rect, s: Screen) => ({ left: -r.x, right: r.x + r.w - s.w, top: -r.y, bottom: r.y + r.h - s.h });

type Clash = { a: Spot; b?: Spot; side?: keyof ReturnType<typeof outside> };
/** Parts that run off screen `s`, then pairs that overlap on it. */
function clashes(t: Theme, s: Screen): Clash[] {
  const all = spots(t, s), out: Clash[] = [];
  for (const a of all) {
    if (a.name === "the taskbar" || a.id.startsWith("shortcut:")) continue; // the taskbar spans its edge by design; the grid fills the screen it has
    const o = outside(a.r, s), side = (Object.keys(o) as (keyof typeof o)[]).find((k) => o[k] > EDGE);
    if (side) out.push({ a, side });
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (overlap(all[i].r, all[j].r)) out.push({ a: all[i], b: all[j] });
  return out;
}
const involves = (c: Clash, id: string) => c.a.id === id || c.b?.id === id;

/** Move a part by (dx, dy) on every screen: x and y grow right and down whichever corner the part is pinned to. */
const shift = (t: Theme, id: string, dx: number, dy: number) => {
  const c = t.components.find((x) => x.id === id);
  if (c) c.frame = { ...c.frame, x: Math.round(c.frame.x + dx), y: Math.round(c.frame.y + dy) };
};

/** The smallest move that leaves the part clear of everything, on screen `s` and on the default screen, or null if none does. */
function clearMove(t: Theme, s: Screen, id: string, moves: [number, number][]) {
  const fine = (dx: number, dy: number) => {
    const d = structuredClone(t);
    shift(d, id, dx, dy);
    return [s, SCREEN].every((x) => !clashes(d, x).some((c) => involves(c, id)));
  };
  return moves.sort((p, q) => Math.hypot(...p) - Math.hypot(...q)).find(([dx, dy]) => fine(dx, dy)) ?? null;
}

export type FitProblem = { key: string; say: string; fix?: { label: string; did: string; apply: (t: Theme) => void } };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const where = (spot: Spot) => (spot.id === "dock" || spot.name === "the clock" ? "in Studio" : "on the Widgets page");

/** What doesn't fit at screen `s`, each with the one move that fixes it where there is one. */
export function fitProblems(t: Theme, s: Screen): FitProblem[] {
  return clashes(t, s).map((c): FitProblem => {
    const key = c.b ? `${c.a.id}+${c.b.id}` : `${c.a.id}-${c.side}`;
    if (!c.b) { // off an edge: pulled back in with a little room, if it fits at all
      const o = outside(c.a.r, s), dx = o.left > 0 ? o.left + GAP : o.right > 0 ? -(o.right + GAP) : 0, dy = o.top > 0 ? o.top + GAP : o.bottom > 0 ? -(o.bottom + GAP) : 0;
      const say = `${cap(c.a.name)} runs off the ${c.side} edge.`;
      const m = c.a.moves && c.a.r.w <= s.w - 2 * GAP && c.a.r.h <= s.h - 2 * GAP ? clearMove(t, s, c.a.id, [[dx, dy]]) : null;
      return m ? { key, say, fix: { label: `Move ${c.a.name} onto the screen`, did: `Moved ${c.a.name} onto the screen`, apply: (d) => shift(d, c.a.id, ...m) } }
        : { key, say: `${say} ${c.a.id === "dock" ? "Smaller icons in Quick edit make it fit." : `Move it ${where(c.a)}.`}` };
    }
    // two parts on top of each other: the one that can move steps clear, to whichever side is nearest; a widget before the clock
    const [mover, still] = c.b.moves && (!c.a.moves || c.a.name === "the clock") ? [c.b, c.a] : [c.a, c.b];
    const say = `${cap(c.a.name)} and ${c.b.name} overlap.`;
    // two parts that keep their place: a shortcut is the one a person can drag somewhere else
    const cut = [c.a, c.b].find((x) => x.id.startsWith("shortcut:"));
    if (!mover.moves) return { key, say: cut ? `${say} Drag ${cut.name} to a free place on the Desktop page.` : say };
    const r = mover.r, o = still.r;
    const m = clearMove(t, s, mover.id, [[o.x - GAP - (r.x + r.w), 0], [o.x + o.w + GAP - r.x, 0], [0, o.y - GAP - (r.y + r.h)], [0, o.y + o.h + GAP - r.y]]);
    return m ? { key, say, fix: { label: `Move ${mover.name}`, did: `Moved ${mover.name} clear of ${still.name}`, apply: (d) => shift(d, mover.id, ...m) } }
      : { key, say: `${say} There's no free space nearby, so move ${mover.name} ${where(mover)}.` };
  });
}

/** How a screen choice reads: "16:10 laptop at 125%, 1536 × 960". */
export const screenWords = (shape: Shape, scale: number, s: Screen) =>
  `${shape === "yours" ? "your screen" : `a ${SHAPES[shape].label}`} ${isMacShape(shape) ? "at Retina 2×" : `at ${Math.round(scale * 100)}%`}, ${s.w} × ${s.h}`;

/* ---------- dragging a part in the preview ---------- */
const sides = (f: Frame) => (f.anchor === "center" ? ["center", "center"] : f.anchor.split("-")) as [string, string];
/** The x and y that put a part's box at `box` on screen `s`, for the corner it is pinned to (the way place() draws a frame). */
export function frameAt(f: Frame, box: Rect, s: Screen) {
  const [v, h] = sides(f), at = (side: string, pos: number, len: number, room: number) => Math.round(side === "left" || side === "top" ? pos : side === "center" ? pos + len / 2 - room / 2 : pos + len - room);
  return { x: at(h, box.x, box.w, s.w), y: at(v, box.y, box.h, s.h) };
}
/** The box moved as little as it takes to be wholly on the screen. */
export const keepOn = (r: Rect, s: Screen): Rect => ({ ...r, x: Math.min(Math.max(r.x, 0), Math.max(0, s.w - r.w)), y: Math.min(Math.max(r.y, 0), Math.max(0, s.h - r.h)) });
/** Pinned to the third of the screen its middle sits in, so a part dropped near a corner stays near it on every screen size. */
export function pinNearest(f: Frame, box: Rect, s: Screen): Pick<Frame, "anchor" | "x" | "y"> {
  const third = (mid: number, len: number, lo: string, hi: string) => (mid < len / 3 ? lo : mid > (2 * len) / 3 ? hi : "center");
  const h = third(box.x + box.w / 2, s.w, "left", "right"), v = third(box.y + box.h / 2, s.h, "top", "bottom");
  const anchor = (h === "center" && v === "center" ? "center" : `${v}-${h}`) as Frame["anchor"];
  return { anchor, ...frameAt({ ...f, anchor }, box, s) };
}
