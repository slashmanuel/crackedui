import { resolve, type ClockComponent, type DockComponent, type Theme } from "./schema/theme";
import { ratio } from "./dock-fit";

/*
 * Moods: change the whole theme by intent ("calmer", "less busy") instead of one setting at a time.
 * Each mood is a small, fixed change to parts the theme already has (it never adds a part, so the file format stays the same), so the result always passes the theme check,
 * one press is one undo step, and pressing again goes a little further until a limit.
 * From the user research: people want to say how it should feel, with a door to the detailed settings kept open.
 */
export type MoodId = "calmer" | "cosier" | "bolder" | "darker" | "lighter" | "quieter";
export const MOODS: { id: MoodId; name: string; did: string }[] = [
  { id: "calmer", name: "Calmer", did: "Made it calmer" },
  { id: "cosier", name: "Cosier", did: "Made it cosier" },
  { id: "bolder", name: "Bolder", did: "Made it bolder" },
  { id: "darker", name: "Darker", did: "Made the colours darker" },
  { id: "lighter", name: "Lighter", did: "Made the colours lighter" },
  { id: "quieter", name: "Less busy", did: "Made it less busy" },
];

/* ---------- colour ---------- */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c: number[]) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
export function toHsl(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hue * 60 + 360) % 360, s, l];
}
export function fromHsl([h, s, l]: [number, number, number]): string {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return hex([r, g, b].map((v) => (v + m) * 255));
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Part of the way toward a warm honey colour. Cyan goes muted teal, sage, sand, honey; violet goes pink, peach.
 *  Turning the hue, or a warmth filter, would take cyan through green instead. */
const HONEY = rgb("#ffb35c");
const warm = (h: string, part: number) => hex(rgb(h).map((v, i) => v + (HONEY[i] - v) * part));

/** Keep the accent readable on the dock: if the change took it under 3:1 and it was at 3:1 or more before, walk its lightness away from the dock colour. */
function keepReadable(next: string, before: string, dock: string): string {
  const need = 3, bg = rgb(dock);
  if (ratio(rgb(next), bg) >= need || ratio(rgb(before), bg) < need) return next;
  const [h, s, l] = toHsl(next), dir = toHsl(dock)[2] > 0.5 ? -1 : 1;
  for (let k = 1; k <= 30; k++) { const c = fromHsl([h, s, clamp(l + dir * k * 0.02, 0, 1)]); if (ratio(rgb(c), bg) >= need) return c; }
  return before;
}

/* ---------- the parts a mood touches ---------- */
const dockOf = (t: Theme) => t.components.find((c): c is DockComponent => c.type === "dock");
const clockOf = (t: Theme) => t.components.find((c): c is ClockComponent => c.type === "clock");
/** Every colour that follows the accent changes with it: the token, and any part that holds the old accent as a plain value. */
/** The colour the accent sits on: the dock's background, or the surface when there is no dock or it isn't a plain colour. */
function dockColour(t: Theme) {
  const dock = dockOf(t), bg = dock ? resolve(t, dock.style.background) : t.designTokens.color.surface;
  return /^#[0-9a-f]{6}$/i.test(bg) ? bg : t.designTokens.color.surface;
}
function setAccent(t: Theme, fn: (hsl: [number, number, number]) => [number, number, number]) {
  const before = t.designTokens.color.accent;
  const next = keepReadable(fromHsl(fn(toHsl(before))), before, dockColour(t));
  t.designTokens.color.accent = next;
  for (const c of t.components) for (const [k, v] of Object.entries(c.style)) if (typeof v === "string" && v.toLowerCase() === before.toLowerCase()) (c.style as Record<string, unknown>)[k] = next;
}
const setRadius = (t: Theme, by: number) => { const r = t.designTokens.radius; for (const k of Object.keys(r)) r[k] = clamp(r[k] + by, 0, 48); }; // the theme check allows 0..48

/** Darker or lighter theme colours (background and surface, so the dock and panels follow), one step a press.
 *  It refuses a step that would make text harder to read under 4.5:1, or take an accent that was 3:1 on the dock under it. */
const SHADE_STEP = 0.04;
function shade(t: Theme, dir: -1 | 1) {
  const c = t.designTokens.color, text = rgb(c.text), accent = rgb(c.accent);
  const [bgL, sfL] = [toHsl(c.background)[2], toHsl(c.surface)[2]].map((l) => l + dir * SHADE_STEP);
  if ([bgL, sfL].some((l) => l <= 0 || l >= 1)) return; // pure black or white loses the hue, so Darker then Lighter would not land back
  const next = (h: string, l: number) => { const [hu, sa] = toHsl(h); return fromHsl([hu, sa, l]); };
  const bg = next(c.background, bgL), surface = next(c.surface, sfL);
  // a theme that was already low on contrast may still move toward readable, never away from it
  const worse = (now: string, was: string) => { const r = ratio(rgb(now), text); return r < 4.5 && r < ratio(rgb(was), text); };
  if (worse(bg, c.background) || worse(surface, c.surface)) return;
  const was = { background: c.background, surface: c.surface }, onDock = ratio(accent, rgb(dockColour(t)));
  c.background = bg; c.surface = surface;
  if (onDock >= 3 && ratio(accent, rgb(dockColour(t))) < 3) Object.assign(c, was); // at the limit nothing changes, so there's no undo step
}

/** Apply a mood to a theme in place. Used inside the draft's edit(), so it is one undo step. */
export function applyMood(t: Theme, id: MoodId) {
  switch (id) {
    case "calmer": // softer accent, rounder corners
      setAccent(t, ([h, s, l]) => [h, s * 0.72, l]);
      setRadius(t, 4);
      break;
    case "cosier": // a warmer accent and rounder corners
      setAccent(t, (hsl) => toHsl(warm(fromHsl(hsl), 0.3)));
      setRadius(t, 6);
      break;
    case "bolder": // a stronger accent, crisper corners, bigger dock icons
      setAccent(t, ([h, s, l]) => [h, clamp(s * 1.25 + 0.05, 0, 1), l]);
      setRadius(t, -4);
      { const d = dockOf(t); if (d) d.props.iconSize = clamp(d.props.iconSize + 8, 32, 80); }
      break;
    case "darker": shade(t, -1); break;
    case "lighter": shade(t, 1); break;
    case "quieter": { // fewer things asking for attention: the dock waits until pointed at, the date goes
      const d = dockOf(t), c = clockOf(t);
      if (d) d.props.autoHide = true;
      if (c) c.props.showDate = false;
      break;
    }
  }
}
