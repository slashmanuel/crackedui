import { useEffect, useRef, type KeyboardEvent } from "react";
import type { Anchor, Theme } from "./schema/theme";
import { MAX_WIDGETS, WIDGET_NAME } from "./schema/widgets";
import { nameChange } from "./change-words";
import { dockAt, dockOf, moveDock, type DockAt } from "./preview";
import { partOf } from "./shell-draw";
import { moveTaskbar } from "./taskbar-edge";

/*
 * The menu a right-click (or Shift+F10, or the menu key) opens on a part of the Studio preview: the few things people do to
 * one part without hunting for the setting. Every action is one undo step, worded for the Undo note.
 */
export type Target = { kind: "clock" | "widget" | "dock" | "taskbar"; id?: string };
export type Item = { label: string; disabled?: string; run: (d: Theme) => string | void }; // run may return a widget id to pick

const across = (a: Anchor): Anchor => { const v = a.split("-")[0]; return (v === "center" ? "center" : `${v}-center`) as Anchor; };

/** What the menu offers for this part, or nothing when the part isn't in the theme. */
export function menuItems(t: Theme, at: Target): Item[] {
  const named = (fn: (d: Theme) => string | void, words: string) => (d: Theme) => { const before = structuredClone(d), r = fn(d); nameChange(before, d, words); return r; };
  if (at.kind === "widget") {
    const w = t.components.find((c) => c.type === "widget" && c.id === at.id);
    if (!w || w.type !== "widget") return [];
    const name = `the ${WIDGET_NAME[w.props.kind].toLowerCase()} widget`, count = t.components.filter((c) => c.type === "widget").length;
    return [
      { label: "Centre across the screen", run: named((d) => { const c = d.components.find((x) => x.id === w.id)!; c.frame = { ...c.frame, anchor: across(c.frame.anchor), x: 0 }; }, `Centred ${name}`) },
      { label: "Duplicate", disabled: count >= MAX_WIDGETS ? `A theme holds up to ${MAX_WIDGETS} widgets` : undefined, run: named((d) => {
        const used = new Set(d.components.map((c) => c.id));
        let id = `widget-${w.props.kind}-2`;
        for (let n = 3; used.has(id); n++) id = `widget-${w.props.kind}-${n}`;
        const copy = { ...structuredClone(w), id, frame: { ...w.frame, y: w.frame.y + (w.frame.anchor.startsWith("bottom") ? -24 : 24) } }; // just below it, so both show
        d.components.splice(d.components.findIndex((c) => c.id === w.id) + 1, 0, copy);
        return id;
      }, `Duplicated ${name}`) },
      { label: "Remove from desktop", run: named((d) => { d.components = d.components.filter((c) => c.id !== w.id); }, `Removed ${name}`) },
    ];
  }
  if (at.kind === "clock") {
    const c = t.components.find((x) => x.type === "clock");
    if (!c) return [];
    return [{ label: "Centre across the screen", run: named((d) => { const k = d.components.find((x) => x.type === "clock")!; k.frame = { ...k.frame, anchor: across(k.frame.anchor), x: 0 }; }, "Centred the clock") }];
  }
  if (at.kind === "dock") {
    if (!t.components.some((c) => c.type === "dock")) return [];
    const now = dockAt(dockOf(t).frame);
    return (["left", "bottom", "right"] as DockAt[]).filter((s) => s !== now).map((s) => ({ label: `Move to the ${s}`, run: named((d) => { moveDock(d, s); }, `Moved the dock to the ${s}`) }));
  }
  const bar = partOf(t, "taskbar");
  if (!bar) return [];
  const to = bar.props.position === "top" ? "bottom" : "top";
  return [{ label: `Move to the ${to}`, run: named((d) => { moveTaskbar(d, to); }, `Moved the taskbar to the ${to}`) }];
}

/** Which parts have a menu in this theme, in words, for the hint under the preview. */
export function menuHint(t: Theme) {
  const has = (type: string) => t.components.some((c) => c.type === type);
  const what = [...(has("clock") ? ["the clock"] : []), ...(has("widget") ? ["a widget"] : []), ...(has("dock") ? ["the dock"] : []), ...(has("taskbar") ? ["the taskbar"] : [])];
  if (!what.length) return "";
  return `Right-click ${what.length > 1 ? `${what.slice(0, -1).join(", ")} or ` : ""}${what[what.length - 1]} for quick actions.`;
}

/**
 * The menu itself, placed at (x, y) inside its positioned box of size (w, h) and kept inside it. Focus goes to the first item;
 * arrow keys, Home and End move, Enter or Space picks, Escape closes and hands focus back, and a press outside closes it.
 */
export function PartMenu({ label, items, x, y, w, h, pick, close }: { label: string; items: Item[]; x: number; y: number; w: number; h: number; pick: (i: Item) => void; close: (refocus: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // a disabled item can still be reached, so its reason is heard (WAI-ARIA menu pattern); picking it does nothing
  const live = () => [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  useEffect(() => {
    live()[0]?.focus();
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) close(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const keys = (e: KeyboardEvent) => {
    const all = live(), at = all.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => { e.preventDefault(); all[(n + all.length) % all.length]?.focus(); };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close(false);
    if (/^(Arrow|Home$|End$|Enter$| $)/.test(e.key)) e.stopPropagation(); // the canvas's arrow keys would move the part underneath
  };
  const W = 228, H = items.length * 36 + 10; // its size, to keep it inside the box
  return (
    <div ref={ref} role="menu" aria-label={label} onKeyDown={keys} onContextMenu={(e) => e.preventDefault()}
      className="absolute z-20 flex w-[228px] flex-col rounded-xl border border-line bg-surface p-1 backdrop-blur-2xl shadow-[var(--edge),0_20px_50px_-12px_rgba(0,0,0,.55)]"
      style={{ left: Math.max(4, Math.min(x, w - W - 4)), top: Math.max(4, y + H > h - 4 ? y - H : y) }}>
      {items.map((i, n) => (
        <button key={n /* a label that changes underneath keeps its button, and focus */} type="button" role="menuitem" tabIndex={-1} aria-disabled={i.disabled ? true : undefined} title={i.disabled}
          onClick={() => { if (!i.disabled) pick(i); }}
          className="flex min-h-8 items-center rounded-lg px-2.5 text-left text-[13px] text-ink outline-none hover:bg-surface-2 focus:bg-surface-2 aria-disabled:cursor-not-allowed aria-disabled:text-ink-3">
          {i.label}{i.disabled && <span className="sr-only">, {i.disabled}</span>}
        </button>
      ))}
    </div>
  );
}
