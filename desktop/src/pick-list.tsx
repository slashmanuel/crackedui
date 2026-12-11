import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, GripVertical, type LucideIcon } from "lucide-react";

/*
 * A list to pick from and put in order: what's on the taskbar, its quick settings icons, and the Quick settings buttons.
 * Ticked rows come first, in their order; unticked ones wait below. A ticked row moves by its drag handle or its arrows.
 * Every change is said out loud, and focus stays on the row that moved.
 */
export type PickListProps<K extends string> = {
  id: string; title: string; hint: string;
  all: readonly K[]; names: Record<K, { label: string; icon: LucideIcon }>;
  on: readonly K[]; set: (next: K[]) => void;
  /** Where a newly ticked row joins, in words: "at the end". */
  end: string;
  /** What's said when a row is unticked. */
  gone: (label: string) => string;
  /** Shown when nothing is ticked. */
  empty?: string;
  /** Under the list, such as a way back to the default. */
  children?: ReactNode;
  /** The most rows that may be ticked: at that many, the unticked ones wait. */
  max?: number;
};

export function PickList<K extends string>({ id, title, hint, all, names, on: saved, set, end, gone, empty, children, max }: PickListProps<K>) {
  const [said, setSaid] = useState({ text: "", n: 0 }), [held, setHeld] = useState<K | null>(null), [live, setLive] = useState<K[] | null>(null);
  const say = (text: string) => setSaid((s) => ({ text, n: s.n + 1 })); // a new node each time, so the same words are read out again
  const busy = useRef(false);
  const on = live ?? [...saved], off = all.filter((k) => !on.includes(k));
  const keep = (el: string, other?: string) => requestAnimationFrame(() => { // the row moved in the list, so put focus back on it
    const b = document.getElementById(el) as HTMLButtonElement | null;
    (b && !b.disabled ? b : other ? document.getElementById(other) : null)?.focus();
  });
  const flip = (k: K, want: boolean) => {
    set(want ? [...on, k] : on.filter((o) => o !== k));
    say(want ? `${names[k].label} added, ${end}.` : gone(names[k].label));
    keep(`${id}-${k}`);
  };
  const move = (k: K, by: -1 | 1) => {
    const i = on.indexOf(k), a = [...on], dir = by < 0 ? "up" : "down";
    [a[i], a[i + by]] = [a[i + by], a[i]];
    set(a);
    say(`${names[k].label} moved to ${i + by + 1} of ${on.length}.`);
    keep(`${id}-move-${k}-${dir}`, `${id}-move-${k}-${dir === "up" ? "down" : "up"}`); // at the end of the list: the other arrow
  };
  /**
   * Dragging a row by its handle: it goes past each row whose middle the pointer crosses. The list reorders as you drag;
   * the theme changes once, on letting go, and only if the order ends up different. A wobble can't reach another row's
   * middle, since the held row itself is left out of the count. One drag at a time; Escape puts the list back.
   */
  const grab = (k: K, e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || busy.current) return;
    e.preventDefault();
    busy.current = true;
    const list = e.currentTarget.closest("ul")!, start = on, pid = e.pointerId;
    e.currentTarget.setPointerCapture?.(pid);
    setHeld(k);
    let order = start;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pid) return; // another finger
      const others = [...list.querySelectorAll<HTMLElement>("li[data-on]")].filter((r) => r.dataset.item !== k);
      const at = others.filter((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 < ev.clientY; }).length;
      if (at === order.indexOf(k)) return;
      order = order.filter((o) => o !== k); order.splice(at, 0, k);
      setLive(order);
    };
    const end = (ev: globalThis.PointerEvent | KeyboardEvent) => {
      if ("pointerId" in ev ? ev.pointerId !== pid : ev.key !== "Escape") return;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); window.removeEventListener("keydown", end);
      busy.current = false; setHeld(null); setLive(null);
      if (ev.type !== "pointerup" || order.join() === start.join()) return;
      set(order);
      say(`${names[k].label} moved to ${order.indexOf(k) + 1} of ${order.length}.`);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end); window.addEventListener("keydown", end);
  };
  return (
    <div role="group" aria-labelledby={id} className="border-t border-line py-3">
      <div id={id} className="text-[13px] text-ink">{title}</div>
      <p className="mb-2 text-[12px] text-ink-3">{hint}</p>
      <ul className="space-y-1">
        {[...on, ...off].map((k) => {
          const i = on.indexOf(k), Icon = names[k].icon, label = names[k].label;
          return (
            <li key={k} data-item={k} data-on={i >= 0 ? "" : undefined} className={`flex h-8 items-center gap-2 rounded-md pl-1 text-[13px] text-ink-2 hover:bg-surface-2 ${held === k ? "bg-surface-2 ring-1 ring-accent" : ""}`}>
              {i >= 0
                ? <span aria-hidden onPointerDown={(e) => grab(k, e)} className="flex h-6 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-ink-3 hover:text-ink active:cursor-grabbing"><GripVertical size={14} /></span>
                : <span aria-hidden className="w-6 shrink-0" />}
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input id={`${id}-${k}`} type="checkbox" checked={i >= 0} disabled={i < 0 && max !== undefined && on.length >= max} onChange={(e) => flip(k, e.target.checked)} className="size-4 shrink-0 accent-accent" />
                <Icon size={14} aria-hidden className={`shrink-0 ${i >= 0 ? "text-ink" : "text-ink-3"}`} /><span className="truncate">{label}</span>
              </label>
              {i >= 0 && (
                <span className="flex">
                  <button id={`${id}-move-${k}-up`} onClick={() => move(k, -1)} disabled={i === 0} aria-label={`Move ${label} up`} className="btn btn-ghost btn-icon btn-sm"><ArrowUp size={14} aria-hidden /></button>
                  <button id={`${id}-move-${k}-down`} onClick={() => move(k, 1)} disabled={i === on.length - 1} aria-label={`Move ${label} down`} className="btn btn-ghost btn-icon btn-sm"><ArrowDown size={14} aria-hidden /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {!on.length && empty && <p className="mt-2 text-[12px] text-ink-3">{empty}</p>}
      {children}
      <span role="status" className="sr-only"><span key={said.n}>{said.text}</span></span>
    </div>
  );
}
