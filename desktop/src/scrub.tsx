import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { useDraft } from "./theme-state";

/*
 * Two ways to change a number by dragging, each a single undo step however long the drag:
 * - a label you can drag sideways (4 px a step, Shift for steps of 10), next to its number field;
 * - a slider that shows its value in a small bubble above the thumb while you drag.
 * Arrow keys on a slider make one undo step each, so each one gets its own note.
 */
export type Num = { value: number; min: number; max: number; onChange: (v: number) => void };

/** Remembers where the undo pile was when a drag started, and folds everything since into one step when it ends. */
function useOneStep() {
  const from = useRef<number | null>(null);
  return {
    start: () => { from.current ??= useDraft.getState().past.length; },
    end: () => { if (from.current !== null) useDraft.getState().squash(from.current); from.current = null; },
  };
}

export function ScrubLabel({ value, min, max, onChange, children }: Num & { children: ReactNode }) {
  const drag = useRef<{ x: number; v: number; shift: boolean; moved: boolean } | null>(null), step = useOneStep();
  const down = (e: PointerEvent<HTMLElement>) => { if (e.button !== 0) return; drag.current = { x: e.clientX, v: value, shift: e.shiftKey, moved: false }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.x) >= 4) d.moved = true;
    if (!d.moved) return; // a click's wobble isn't a drag
    if (e.shiftKey !== d.shift) Object.assign(d, { x: e.clientX, v: value, shift: e.shiftKey }); // Shift changes the steps from here on, not the whole drag
    const v = Math.min(max, Math.max(min, d.v + Math.round((e.clientX - d.x) / 4) * (d.shift ? 10 : 1)));
    if (v !== value) { step.start(); onChange(v); }
  };
  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current; drag.current = null; step.end();
    // a click that didn't drag goes to the row's number field, as a label's click would
    const f = e.currentTarget.parentElement?.nextElementSibling;
    if (d && !d.moved) (f?.matches("input") ? (f as HTMLInputElement) : f?.querySelector("input"))?.focus();
  };
  return (
    <div data-scrub onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; step.end(); }} title="Drag sideways to change. Hold Shift for steps of 10."
      className="cursor-ew-resize touch-none select-none text-[13px] text-ink decoration-ink-3 decoration-dotted underline-offset-4 hover:underline">{children}</div>
  );
}

export function Slider({ label, value, min, max, step, onChange, className = "w-36", disabled }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number, merge?: string) => void; className?: string; disabled?: boolean }) {
  const [dragging, setDragging] = useState(false), [keys, setKeys] = useState(false), one = useOneStep(), drag = useRef(0);
  // a row too narrow for both puts the slider under its label: then the value shows beside the slider, not over the label's hint.
  // Measured only when the value starts showing, never while the page draws.
  const box = useRef<HTMLDivElement>(null), [beside, setBeside] = useState(false);
  const place = () => { const me = box.current, label = me?.closest("[data-row]")?.firstElementChild; setBeside(!!me && !!label && label !== me && me.getBoundingClientRect().top >= label.getBoundingClientRect().bottom - 1); };
  const f = Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
  const stop = () => { setDragging(false); one.end(); };
  return (
    <div ref={box} className={`relative ${className}`}>
      {(dragging || keys) && <span aria-hidden data-bubble data-beside={beside || undefined} className={`slider-pill pointer-events-none absolute ${beside ? "top-1/2 left-full ml-2 -translate-y-1/2" : "-top-7 -translate-x-1/2"} rounded-full bg-ink px-2 py-0.5 text-[12px] font-semibold tabular-nums text-bg shadow-[0_4px_12px_-4px_rgba(0,0,0,.5)]`}
        style={beside ? undefined : { left: `calc(${f * 100}% + ${8 - f * 16}px)` }}>{value}</span>}
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled} style={{ "--f": f } as CSSProperties}
        onPointerDown={(e) => { if (e.button !== 0 || disabled) return; drag.current++; place(); setDragging(true); setKeys(false); one.start(); }} onPointerUp={stop} onPointerCancel={stop} onBlur={() => { setKeys(false); if (dragging) stop(); }}
        onKeyDown={(e) => { if (!keys && (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End" || e.key.startsWith("Page"))) { place(); setKeys(true); } }}
        onChange={(e) => onChange(+e.target.value, dragging ? `slider-${label}-${drag.current}` : undefined)} className="slider w-full" />
    </div>
  );
}
