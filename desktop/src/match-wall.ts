import { create } from "zustand";
import { editCount, useDraft } from "./theme-state";
import { wallOf } from "./preview";
import { BUILT_IN, pictureUrl } from "./pictures";
import { SUITS } from "./swatches";
import { TEMPLATES, type Theme } from "./schema/theme";
import { wallColours } from "./wall-colours";
import { nameChange } from "./change-words";

/*
 * "Match the wallpaper": while it's on, a new wallpaper brings its own accent, in the same undo step as the wallpaper.
 * It's a setting of this app, not part of the theme, so a theme you share carries a plain colour and the file format stays as it is.
 * Picking an accent yourself (a swatch, the colour field, "make it pink") turns it off. Undo and redo never recolour anything.
 */
const KEY = "crackedui.match-wall";
const saved = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };

export const useMatchWall = create<{ on: boolean; set: (on: boolean) => void }>((set) => ({
  on: saved(),
  set: (on) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* blocked storage: it lasts until the app closes */ } set({ on }); },
}));

/** A template's own picture comes with colours picked by eye, which beat any worked out from pixels. */
export function handPicked(t: Theme): string[] | undefined {
  const i = BUILT_IN.findIndex((b) => b.asset.sha256 === wallOf(t)?.sha256);
  return i < 0 ? undefined : SUITS[TEMPLATES[i].metadata.id]?.map(([hex]) => hex);
}
const wallKey = (t: Theme) => { const w = wallOf(t); return JSON.stringify([w?.sha256, w?.file, t.displays[0].wallpaper.fit]); };
let writing = false, trip = 0, seen = editCount();

/** Works out the wallpaper's accent and sets it, folded into the undo step that changed the wallpaper. */
export async function matchNow(fold = true) {
  const s = useDraft.getState(), mine = ++trip, key = wallKey(s.draft), anchor = s.past[s.past.length - 1];
  const got = await wallColours(s.draft, pictureUrl(wallOf(s.draft), undefined, true), handPicked(s.draft)).catch(() => null);
  const now = useDraft.getState();
  if (!got || mine !== trip || wallKey(now.draft) !== key) return null; // the wallpaper changed again meanwhile: that change wins
  // switched off, or a colour picked, while the picture was being read: what you did wins
  if (!useMatchWall.getState().on || now.draft.designTokens.color.accent !== s.draft.designTokens.color.accent) return null;
  if (now.draft.designTokens.color.accent === got.accent) return got.accent;
  const alone = now.draft === s.draft; // nothing else was changed meanwhile, so folding can't take another change with it
  const words = fold && alone ? "Wallpaper changed, accent matched" : "Accent matched to the wallpaper";
  writing = true;
  // the change note names the pair, since the wallpaper's own note is replaced a moment later by this one
  try { now.edit((d) => { const before = structuredClone(d); d.designTokens.color.accent = got.accent; nameChange(before, d, words); }); } finally { writing = false; }
  const at = useDraft.getState().past.indexOf(anchor); // found by identity: a full undo pile drops its oldest step and shifts the rest
  if (fold && alone && anchor && at >= 0) {
    useDraft.getState().squash(at);
    nameChange(anchor.draft, useDraft.getState().draft, words); // what Undo and Redo of the folded step say
  }
  return got.accent;
}

/** Starts following. Call once; returns the way to stop. */
export function followWallpaper() {
  return useDraft.subscribe((s, p) => {
    const n = editCount(), byEdit = n !== seen; seen = n;
    // only an edit counts: Undo, Redo, a template, Reset, Undo reset and an opened theme each bring their own accent
    if (!useMatchWall.getState().on || writing || !byEdit || s.draft === p.draft) return;
    if (s.draft.designTokens.color.accent !== p.draft.designTokens.color.accent) { useMatchWall.getState().set(false); return; } // picked by hand
    if (wallKey(s.draft) !== wallKey(p.draft)) void matchNow();
  });
}
