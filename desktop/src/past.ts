import { create } from "zustand";
import { checkTheme, type Theme } from "./schema/theme";

/*
 * The themes you applied to this computer, newest first, for Desktops you loved.
 * The newest is the one on your desktop, unless own is true: then your look from before QloudUI is back.
 * Kept in localStorage; everything read back is checked again, and anything that fails is dropped.
 */
export type Applied = { at: number; theme: Theme };
type Past = { items: Applied[]; own: boolean };

const KEY = "applied-themes", MAX = 4; // the one on screen and the 3 before it
const valid = (a: unknown): a is Applied => {
  try { return !!a && Number.isFinite((a as Applied).at) && checkTheme((a as Applied).theme).ok; } catch { return false; }
};

function load(): Past {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const items = (Array.isArray(raw?.items) ? raw.items : []).filter(valid).slice(0, MAX);
    return { items, own: raw?.own === true };
  } catch { return { items: [], own: false }; }
}
const keep = (p: Past) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* blocked: still works until the app closes */ } };

export const usePast = create<Past & { applied: (t: Theme) => void; ownBack: () => void }>((set, get) => ({
  ...load(),
  /** A theme reached the desktop: it moves to the front. The very same theme applied again isn't listed twice; an edited one is its own entry. */
  applied: (t) => {
    const same = JSON.stringify(t);
    const items = [{ at: Date.now(), theme: structuredClone(t) }, ...get().items.filter((a) => JSON.stringify(a.theme) !== same)].slice(0, MAX);
    const p = { items, own: false }; set(p); keep(p);
  },
  /** The look from before QloudUI is back, so every applied theme is a past one. */
  ownBack: () => { const p = { items: get().items, own: true }; set(p); keep(p); },
}));

/** The theme on your desktop now, or null when it's your own look (or nothing was applied). */
export const onScreen = ({ items, own }: Past) => (own ? null : items[0] ?? null);
/** Up to 3 themes to switch back to, newest first, without the one on your desktop. */
export const earlier = ({ items, own }: Past) => items.slice(own ? 0 : 1, own ? 3 : 4);
