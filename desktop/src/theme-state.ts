import { create } from "zustand";
import { checkTheme, resolve, settleVersion, TEMPLATES, type ClockComponent, type DockComponent, type Theme } from "./schema/theme";

/*
 * The theme being worked on: the template it started from and the edited copy (the draft).
 * Shared by the Dashboard and Quick edit, and kept in localStorage so edits survive leaving the page or restarting.
 * Saved data goes through checkTheme like any imported file; anything that fails starts fresh from Midnight City.
 */
const KEY = "draft-theme";
export const START = TEMPLATES.find((t) => t.metadata.id === "midnight-city") ?? TEMPLATES[0];
export const templateById = (id: string) => TEMPLATES.find((t) => t.metadata.id === id) ?? START;

/** Every screen in this version edits a dock, so a valid theme without one (allowed by the format) gets the standard dock.
 *  Its colours are copied in as plain values, because the theme may not have the shared styles the template dock links to. */
export function ensureDock(t: Theme): { theme: Theme; added: boolean } {
  if (t.components.some((c) => c.type === "dock")) return { theme: t, added: false };
  const d = START.components.find((c): c is DockComponent => c.type === "dock")!;
  const ids = t.components.map((c) => c.id);
  let id = "dock"; for (let n = 2; ids.includes(id); n++) id = `dock-${n}`;
  const dock: DockComponent = { ...structuredClone(d), id, display: t.displays[0].id,
    style: { background: resolve(START, d.style.background), accent: resolve(START, d.style.accent), radius: Number(resolve(START, d.style.radius)) } };
  return { theme: { ...t, components: [...t.components, dock] }, added: true };
}

export function loadDraft(): { baseId: string; draft: Theme } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const draft = checkTheme(saved?.draft);
    if (TEMPLATES.some((t) => t.metadata.id === saved?.baseId) && draft.ok) return { baseId: saved.baseId, draft: ensureDock(draft.theme).theme };
  } catch { /* unreadable: start fresh */ }
  return { baseId: START.metadata.id, draft: START };
}

type Snapshot = { baseId: string; draft: Theme };
/** One undo step: the theme plus a switched-off clock's settings, so undo brings both back together. */
type Step = Snapshot & { parkedClock: ClockComponent | null };
type DraftState = Snapshot & {
  undo: Snapshot | null; // what a template switch replaced, so it can be brought back
  parkedClock: ClockComponent | null; // a switched-off clock, so switching it back on restores its settings
  past: Step[]; // undo history for every page, this session only
  future: Step[];
  /** merge: edits with the same key less than a second apart are one undo step (a slider drag).
   *  A key starting "gesture:" never times out, so a drag stays one step even if the pointer rests mid-way. */
  edit: (fn: (d: Theme) => void, merge?: string) => void;
  back: () => void;
  forward: () => void;
  /** Make everything since the history had `from` steps into one step (a chat reply that did several things). */
  squash: (from: number) => void;
  pick: (id: string) => void;
  /** Work on a saved theme (or one of its versions). What was there goes on the undo pile. */
  open: (baseId: string, draft: Theme) => void;
  /** A saved theme was renamed: the draft and every undo step of that theme take the new name, so undo can't bring the old one back. */
  relabel: (id: string, name: string) => void;
  restore: () => void;
  setClock: (on: boolean) => void;
};
const isEdited = (s: Snapshot) => JSON.stringify(s.draft) !== JSON.stringify(templateById(s.baseId));
const clockIn = (t: Theme) => t.components.find((c): c is ClockComponent => c.type === "clock");
const HISTORY = 100;
let last = { key: "", at: 0 }, edits = 0;
/** How many edits so far: lets a listener tell an edit from Undo, Redo, a template pick or an opened theme, which all replace the draft too. */
export const editCount = () => edits;
/** The history fields for a change away from s: the current state goes on the undo pile, the redo pile empties. */
const snap = (s: Step): Step => ({ baseId: s.baseId, draft: s.draft, parkedClock: s.parkedClock });
function step(s: Step & { past: Step[] }, merge?: string) {
  const now = Date.now(), same = !!merge && merge === last.key && (merge.startsWith("gesture:") || now - last.at < 1000);
  last = { key: merge ?? "", at: now };
  return same ? { future: [] } : { past: [...s.past.slice(1 - HISTORY), snap(s)], future: [] };
}

export const useDraft = create<DraftState>((set, get) => ({
  ...loadDraft(),
  undo: null,
  parkedClock: null,
  past: [],
  future: [],
  edit: (fn, merge) => set((s) => {
    const d = structuredClone(s.draft); fn(d); settleVersion(d); // version 2 only while a version 2 part is used
    if (JSON.stringify(d) === JSON.stringify(s.draft)) return {};
    edits++;
    return { draft: d, undo: null, ...step(s, merge) };
  }),
  back: () => { const s = get(), p = s.past[s.past.length - 1]; if (p) { last.key = ""; set({ ...p, past: s.past.slice(0, -1), future: [snap(s), ...s.future], undo: null }); } },
  forward: () => { const s = get(), f = s.future[0]; if (f) { last.key = ""; set({ ...f, past: [...s.past, snap(s)], future: s.future.slice(1), undo: null }); } },
  squash: (from) => { const s = get(); if (s.past.length > from + 1) set({ past: s.past.slice(0, from + 1) }); },
  pick: (id) => {
    const s = get(), now = { baseId: s.baseId, draft: s.draft };
    // undo keeps edited work first: hopping through unedited templates must not push someone's changes out of the one undo slot
    const undo = isEdited(now) ? now : s.undo && isEdited(s.undo) ? s.undo : s.baseId !== id ? now : null;
    set({ baseId: id, draft: templateById(id), undo, parkedClock: null, ...(id !== s.baseId || isEdited(now) ? step(s) : {}) });
  },
  open: (baseId, draft) => { const s = get(); if (draft !== s.draft) set({ baseId, draft: ensureDock(draft).theme, undo: null, parkedClock: null, ...step(s) }); },
  relabel: (id, name) => {
    const fix = <T extends Snapshot>(x: T): T => (x.draft.metadata.id === id ? { ...x, draft: { ...x.draft, metadata: { ...x.draft.metadata, name } } } : x);
    const s = get();
    set({ draft: fix({ baseId: s.baseId, draft: s.draft }).draft, past: s.past.map(fix), future: s.future.map(fix) });
  },
  restore: () => { const s = get(), u = s.undo; if (u) set({ ...u, undo: null, parkedClock: null, ...step(s) }); },
  setClock: (on) => {
    const s = get(), cur = clockIn(s.draft);
    if (on === !!cur) return;
    const fallback = clockIn(templateById(s.baseId)) ?? clockIn(TEMPLATES.find((t) => clockIn(t))!)!;
    s.edit((d) => { d.components = on ? [...d.components, structuredClone(s.parkedClock ?? fallback)] : d.components.filter((c) => c.type !== "clock"); });
    set({ parkedClock: on ? null : cur! });
  },
}));

/** The draft's wallpaper, shown blurred behind the whole app. */

/** False while the draft can't be written (storage full or blocked): edits then last only until the app closes, and the app says so. */
export const useDraftSaving = create(() => ({ ok: true }));
useDraft.subscribe((s, prev) => {
  if (s.draft === prev.draft && s.baseId === prev.baseId) return;
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify({ baseId: s.baseId, draft: s.draft })); } catch { ok = false; }
  if (useDraftSaving.getState().ok !== ok) useDraftSaving.setState({ ok });
});
