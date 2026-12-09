import { create } from "zustand";
import { useDraft } from "./theme-state";
import type { Theme } from "./schema/theme";
import { combo } from "./keys";

// The trial's state on its own, so a page can open the trial without importing the trial's drawing (which draws the
// page's own Preview): customize and trial importing each other made Vite's hot reload bounce between them forever.
/*
 * Try a theme for 15 seconds at the size of the window, then Keep it or Go back. If nobody chooses, it goes back by
 * itself, the way Windows undoes a display change nobody confirms. Apply to Windows will use the same bar, so a theme
 * that breaks your desktop can never stay. "View full size" is the same view with nothing to undo.
 */
export const TRIAL_MS = 15_000;
type Saved = Pick<ReturnType<typeof useDraft.getState>, "baseId" | "draft" | "undo" | "parkedClock" | "past" | "future">;
export type Open =
  | { mode: "view"; name: string }
  | { mode: "trial"; name: string; backTo: string; before: Saved; after: Theme; startedAt: number; endsAt: number; paused: number | null; held?: boolean };

// where focus was before the trial changed anything: the button pressed may be redrawn by the change itself
let returnTo: { el: HTMLElement | null; label: string | null } = { el: null, label: null };
/** Where focus goes back to when the trial closes. */
export const focusBefore = () => returnTo;
const remember = () => { const el = document.activeElement as HTMLElement | null; returnTo = { el, label: el?.getAttribute("aria-label") ?? null }; };

export const useTrial = create<{
  open: Open | null;
  said: { text: string; n: number };
  /** Make the change with `apply`, then show it with a countdown. Everything before it comes back on Go back. */
  start: (name: string, apply: () => void) => void;
  view: () => void;
  keep: () => void;
  goBack: (why?: "timeout") => void;
  close: () => void;
  pause: (on: boolean) => void;
  /** Stop the countdown for good: the trial waits for Keep it or Go back. */
  hold: () => void;
}>((set, get) => {
  const say = (text: string) => set((s) => ({ said: { text, n: s.said.n + 1 } }));
  return {
    open: null, said: { text: "", n: 0 },
    start: (name, apply) => {
      if (get().open) return;
      remember();
      const { baseId, draft, undo, parkedClock, past, future } = useDraft.getState(), before = { baseId, draft, undo, parkedClock, past, future };
      apply();
      set({ open: { mode: "trial", name, backTo: draft.metadata.name, before, after: useDraft.getState().draft, startedAt: Date.now(), endsAt: Date.now() + TRIAL_MS, paused: null } });
      say(`Trying ${name} for 15 seconds. Keep it, or it goes back to ${draft.metadata.name}.`);
    },
    view: () => { if (!get().open) remember(); if (!get().open) set({ open: { mode: "view", name: useDraft.getState().draft.metadata.name } }); },
    keep: () => {
      const o = get().open;
      if (o?.mode !== "trial" || Date.now() - o.startedAt < 400) return; // a held Enter from the Try button mustn't land on Keep
      set({ open: null });
      say(`Kept ${o.name}.${useDraft.getState().past.length > o.before.past.length ? ` ${combo("Ctrl", "Z")} still takes it back.` : ""}`);
    },
    goBack: (why) => {
      const o = get().open;
      if (o?.mode !== "trial") return;
      useDraft.setState(o.before); // as if the trial never happened, undo history included
      set({ open: null });
      say(why === "timeout" ? `Time's up, so it went back to ${o.backTo}.` : `Went back to ${o.backTo}.`);
    },
    close: () => { if (get().open?.mode === "view") set({ open: null }); },
    // pointing at the bar holds the countdown, so reading it never costs the choice
    pause: (on) => set((s) => {
      const o = s.open;
      if (o?.mode !== "trial" || o.held || on === (o.paused !== null)) return {};
      return { open: on ? { ...o, paused: Math.max(0, o.endsAt - Date.now()) } : { ...o, paused: null, endsAt: Date.now() + o.paused! } };
    }),
    // for anyone who can't hover or whose focus doesn't count as keyboard focus: a button that always works.
    // Apply to Windows must not offer it: there the countdown is what saves a desktop that broke
    hold: () => {
      const o = get().open;
      if (o?.mode !== "trial" || o.held) return;
      set({ open: { ...o, held: true, paused: o.paused ?? Math.max(0, o.endsAt - Date.now()) } });
      say(`Countdown stopped. ${o.name} stays until you keep it or go back.`);
    },
  };
});

// closing or reloading the window mid-trial saves what you had, not the theme on trial
addEventListener("pagehide", () => { const o = useTrial.getState().open; if (o?.mode === "trial") useDraft.setState(o.before); });

// an edit made while trying a theme means you're working with it: that counts as Keep
useDraft.subscribe((s) => { const o = useTrial.getState().open; if (o?.mode === "trial" && s.draft !== o.after && s.draft !== o.before.draft) useTrial.getState().keep(); });

