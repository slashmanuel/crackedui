import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X } from "lucide-react";
import { useTrial } from "./trial";
import { combo, inOrder, isMac, keyName, keySpoken, keyWords } from "./keys";

/*
 * Every keyboard shortcut the app really handles, in one list: Settings shows it, and ? opens it from anywhere.
 * Adding a shortcut means adding it here, next to where it's wired (App.tsx, palette.tsx, dashboard.tsx, studio.tsx, trial.tsx).
 */
export type Shortcut = { keys: string[][]; where?: string; what: string; only?: "mac" | "pc" }; // only: a key one system has
/** The shortcuts this computer has (a Mac's Ctrl+click, Windows's menu key). */
export const shortcutsHere = () => SHORTCUTS.filter((s) => !s.only || (s.only === "mac") === isMac());
export const SHORTCUTS: Shortcut[] = [
  { keys: [["Ctrl", "K"]], what: "Search pages and actions, or describe a change" },
  { keys: [["Ctrl", "Z"]], what: "Undo the last change to your theme" },
  { keys: [["Ctrl", "Y"], ["Ctrl", "Shift", "Z"]], what: "Redo" },
  { keys: [["?"]], what: "Show this list" },
  { keys: [["Esc"]], what: "Close a dialog, or go back from a theme you're trying" },
  { keys: [["↓"]], where: "Find a page", what: "Jump into the list of pages" },
  { keys: [["↑"], ["↓"], ["Home"], ["End"]], where: "Sidebar", what: "Move through the modules" },
  { keys: [["↑"], ["↓"], ["Enter"]], where: "Search everything", what: "Choose a result and run it" },
  { keys: [["Arrow keys"], ["Home"], ["End"]], where: "Dashboard templates", what: "Preview a template at the top of the page" },
  { keys: [["Enter"]], where: "Dashboard templates", what: "Try that template full size for 15 seconds, or see yours full size" },
  { keys: [["Space"]], where: "Dashboard templates", what: "Switch to that template" },
  { keys: [["Esc"]], where: "Dashboard templates", what: "Stop previewing" },
  { keys: [["Arrow keys"]], where: "Studio canvas", what: "Move the picked part: the clock or a widget 1 pixel, a shortcut one place on its grid, the dock or taskbar to that edge" },
  { keys: [["Shift", "Arrow keys"]], where: "Studio canvas", what: "Move the clock or a widget 10 pixels" },
  { keys: [["Shift", "F10"], ["Menu"]], where: "Studio canvas", what: "Open the picked part's menu", only: "pc" },
  { keys: [["Control", "Click"]], where: "Studio canvas", what: "Open a part's menu, like a right-click", only: "mac" },
  { keys: [["↑"], ["↓"], ["Home"], ["End"], ["Enter"]], where: "A part's menu", what: "Choose an action" },
  { keys: [["Esc"]], where: "A part's menu", what: "Close it and go back to the canvas" },
  { keys: [["Alt"]], where: "Dragging the clock or a widget", what: "Hold to place it freely, without lining up with other parts" },
  { keys: [["Esc"]], where: "Dragging a part or a list item", what: "Put it back where it was" },
];

export const Key = ({ k }: { k: string }) => (
  <kbd className="rounded border border-control bg-bg px-1.5 py-0.5 font-sans text-[12px] text-ink shadow-[0_1px_0_var(--color-line)]" aria-label={keySpoken(k) !== keyName(k) ? keySpoken(k) : undefined}>{keyName(k)}</kbd>
);
const Keys = ({ s }: { s: Shortcut }) => (
  <span className="inline-flex flex-wrap items-center gap-1 text-[12px] text-ink-3">
    {s.keys.map((combo, i) => (
      <Fragment key={i}>
        {i > 0 && <span>{s.keys.length > 2 ? "" : "or"}</span>}
        {inOrder(combo).map((k, j) => <Fragment key={k}>{j > 0 && <span>+</span>}<Key k={k} /></Fragment>)}
      </Fragment>
    ))}
  </span>
);

/** The shortcuts as a list, grouped by where they work. */
export function ShortcutList({ items = shortcutsHere() }: { items?: Shortcut[] }) {
  return (
    <dl className="divide-y divide-line text-[13px]">
      {items.map((s) => (
        <div key={s.what} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 first:pt-0 last:pb-0">
          <dt className="text-ink-2">{s.where && <span className="text-ink-3">{s.where}: </span>}{s.what}</dt>
          <dd><Keys s={s} /></dd>
        </div>
      ))}
    </dl>
  );
}

const typing = (el: EventTarget | null) =>
  !!(el as HTMLElement | null)?.matches?.('input:not([type="radio"]):not([type="checkbox"]):not([type="range"]), textarea, select, [contenteditable="true"]');
export const matches = (s: Shortcut, q: string) => {
  const hay = `${s.where ?? ""} ${s.what} ${s.keys.flat().map(keyWords).join(" ")}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
};

/** ? from anywhere, or the palette's "Keyboard shortcuts": a searchable list. Mounted once, in the app's shell. */
export function ShortcutsDialog() {
  const [open, setOpen] = useState(false), [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null), back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const show = () => { back.current = document.activeElement as HTMLElement; setOpen(true); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || useTrial.getState().open || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault(); show();
    };
    addEventListener("keydown", onKey); addEventListener("open-shortcuts", show);
    return () => { removeEventListener("keydown", onKey); removeEventListener("open-shortcuts", show); };
  }, []);
  useEffect(() => { // Escape works wherever focus is, even after a click on the list
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setOpen(false); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    const page = document.getElementById("root");
    page?.toggleAttribute("inert", open);
    if (open) { setQ(""); requestAnimationFrame(() => input.current?.focus()); }
    else back.current?.focus?.();
    return () => page?.removeAttribute("inert");
  }, [open]);
  if (!open) return null;

  const shown = shortcutsHere().filter((s) => matches(s, q));
  return createPortal(
    <div className="palette scrim fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="keys-h"
        className="palette-panel flex max-h-[min(560px,76vh)] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--edge),0_40px_100px_-20px_rgba(0,0,0,.6)] backdrop-blur-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4 pt-3">
          <h2 id="keys-h" className="flex-1 text-[14px] font-semibold">Keyboard shortcuts</h2>
          <button onClick={() => setOpen(false)} aria-label="Close" className="-mr-1.5 grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"><X size={16} /></button>
        </div>
        <label className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} aria-hidden className="shrink-0 text-ink-3" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a shortcut" placeholder="Find a shortcut, like undo or studio" autoComplete="off" spellCheck={false}
            className="h-12 min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3" />
        </label>
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {shown.length ? <ShortcutList items={shown} /> : <p className="text-[13px] text-ink-3">No shortcut for "{q}". {combo("Ctrl", "K")} searches everything else.</p>}
        </div>
        <p role="status" className="sr-only">{q ? `${shown.length} shortcut${shown.length === 1 ? "" : "s"}` : ""}</p>
      </div>
    </div>,
    document.body,
  );
}
