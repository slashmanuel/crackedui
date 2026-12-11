import { create } from "zustand";
import "./zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { TEMPLATES, type Theme } from "./schema/theme";
import { BUILT_IN, setWallpaperTo } from "./pictures";

/*
 * The wallpaper by time of day: up to four slots, each with the time it starts and a picture. An app setting kept on this
 * computer, like the window layouts; the theme file doesn't carry it, so a shared theme never changes someone else's desktop.
 * For now it only changes the previews. Applying it to the desktop comes with the native app.
 * Everything read back is checked again, and anything that fails starts the schedule off.
 */
type Asset = Theme["assets"][number];
export const SLOT_NAMES = ["Morning", "Day", "Evening", "Night"] as const;
/** `at` is minutes after midnight, local time. `sha` is a picture's sha256, as in a theme file. */
export type Slot = { at: number; sha: string };
export type Plan = { on: boolean; slots: Slot[] };

// the first picture of each of these templates: a sunrise, open sky, a lamp-lit room, a neon city
const SHIPPED = ["study-os", "cloud-nine", "lofi-room", "midnight-city"];
const shaOf = (id: string, i: number) => {
  const t = TEMPLATES.find((x) => x.metadata.id === id);
  return t?.assets.find((a) => a.id === t.displays[0].wallpaper.asset)?.sha256 ?? BUILT_IN[i % BUILT_IN.length].asset.sha256;
};
export const defaultPlan = (): Plan => ({ on: false, slots: [6 * 60, 11 * 60, 18 * 60, 22 * 60].map((at, i) => ({ at, sha: shaOf(SHIPPED[i], i) })) });

const PlanSchema = z.object({
  on: z.boolean(),
  slots: z.array(z.object({ at: z.number().int().min(0).max(1439), sha: z.string().regex(/^[0-9a-f]{64}$/) })).length(SLOT_NAMES.length),
}).refine((p) => new Set(p.slots.map((s) => s.at)).size === p.slots.length); // two slots at one time: the later one could never show
/** What was stored, or a schedule that is off when it is missing, damaged or from an older version. */
export function parsePlan(raw: unknown): Plan {
  const r = PlanSchema.safeParse(raw);
  return r.success ? r.data : defaultPlan();
}

/** Which slot is showing at `now`, which comes next, and when. The last slot of the day runs on past midnight until the first starts. */
export function slotsNow(slots: Slot[], now: Date) {
  const order = slots.map((_, i) => i).sort((a, b) => slots[a].at - slots[b].at), m = now.getHours() * 60 + now.getMinutes();
  const started = order.filter((i) => slots[i].at <= m);
  const cur = started.length ? started[started.length - 1] : order[order.length - 1];
  const upcoming = order.find((i) => slots[i].at > m), next = upcoming ?? order[0];
  // built from the calendar date, not by adding 24 hours, so a clock change doesn't move the boundary
  const nextAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (upcoming === undefined ? 1 : 0), Math.floor(slots[next].at / 60), slots[next].at % 60);
  return { now: cur, next, nextAt };
}

/** The same theme with another picture as its wallpaper. The scene of a living wallpaper is keyed to the picture, so it follows. */
export function withPicture(t: Theme, a: Asset): Theme {
  const c = structuredClone(t);
  setWallpaperTo(c, a); // keeps the lock screen's picture, which can share the id "wall" with a shipped one
  return c;
}

const KEY = "wall-schedule";
const saved = (): Plan => { try { return parsePlan(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return defaultPlan(); } };
export const useSchedule = create<Plan & {
  setOn: (on: boolean) => void;
  /** False, and nothing changes, when the time isn't a time of day or another slot already starts then. */
  setTime: (i: number, at: number) => boolean;
  setPicture: (i: number, sha: string) => void;
}>((set, get) => {
  const keep = (p: Partial<Plan>) => {
    set(p);
    try { localStorage.setItem(KEY, JSON.stringify({ on: get().on, slots: get().slots })); } catch { /* blocked storage: it still applies now */ }
  };
  const edit = (i: number, f: (s: Slot) => Slot) => keep({ slots: get().slots.map((s, j) => (j === i ? f(s) : s)) });
  return {
    ...saved(),
    setOn: (on) => keep({ on }),
    setTime: (i, at) => {
      if (!Number.isInteger(at) || at < 0 || at > 1439 || get().slots.some((s, j) => j !== i && s.at === at)) return false;
      edit(i, (s) => ({ ...s, at }));
      return true;
    },
    setPicture: (i, sha) => edit(i, (s) => ({ ...s, sha })),
  };
});
