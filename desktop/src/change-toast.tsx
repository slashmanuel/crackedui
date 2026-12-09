import { useLayoutEffect, useRef, useState } from "react";
import { Undo2 } from "lucide-react";
import { useDraft, useDraftSaving } from "./theme-state";
import type { Theme } from "./schema/theme";
import { describe } from "./change-words";
import { afterPress, byKeyboard, canAnimate, EASE_OUT, reduced } from "./motion";

/*
 * A small note at the bottom that names each change ("Dock moved to the left") with an Undo button, and after Ctrl+Z says
 * what was undone. It eases with transitions, not keyframes, so a quick run of changes retargets instead of restarting.
 * Hidden, it is visibility: hidden too, so its button leaves the Tab order. From the keyboard it appears without moving.
 */
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function ChangeToast() {
  const [note, setNote] = useState({ words: "", kind: "", undo: false, shown: false, instant: false, n: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false), box = useRef<HTMLDivElement>(null), from = useRef<Theme | null>(null);
  const hideSoon = () => { clearTimeout(timer.current); if (!held.current) timer.current = setTimeout(() => setNote((x) => ({ ...x, shown: false })), 4500); };

  useLayoutEffect(() => { // subscribed as the note is drawn, so a change made right after a page loads is never missed
    const tell = (words: string | null, kind: "" | "Undid" | "Redid") => {
      if (!words) return; // a save renamed the theme: nothing to say
      setNote((x) => ({ words, kind, undo: kind !== "Undid" && useDraft.getState().past.length > 0, shown: true, instant: byKeyboard(), n: x.n + 1 }));
      hideSoon();
    };
    const off = useDraft.subscribe((s, p) => {
      if (s.draft === p.draft) return;
      // told apart by the history, not by the draft: templates are shared objects, so picking one again can equal an older step
      const undid = s.past.length === p.past.length - 1 && s.future.length === p.future.length + 1;
      const redid = !undid && s.future.length === p.future.length - 1 && s.draft === p.future[0]?.draft;
      if (undid || redid) { from.current = null; return tell(undid ? describe(s.draft, p.draft) : describe(p.draft, s.draft), undid ? "Undid" : "Redid"); }
      from.current ??= p.draft; // a drag is one change: named once, when it is let go
      afterPress(from, () => { const a = from.current; from.current = null; if (a) tell(describe(a, useDraft.getState().draft), ""); });
    });
    return () => { off(); clearTimeout(timer.current); };
  }, []);

  // reduced motion turns transitions off everywhere, so the note gets a short fade of its own
  const wasShown = useRef(false);
  useLayoutEffect(() => {
    const el = box.current, flip = note.shown !== wasShown.current;
    wasShown.current = note.shown;
    if (!flip || note.instant || !reduced() || !canAnimate(el)) return;
    el.animate(note.shown ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE_OUT });
  }, [note.shown, note.n, note.instant]);
  // the storage warning (App.tsx) takes the same spot at the bottom: while it shows, the note sits just above it instead of over its words
  // kept while the note fades out, and measured again when the warning grows (its "Copied." line) or the window changes
  const saving = useDraftSaving((s) => s.ok), [lift, setLift] = useState<number | null>(null);
  useLayoutEffect(() => {
    const warning = saving ? null : document.querySelector<HTMLElement>("[data-not-saving]");
    if (!warning) return setLift(null);
    const measure = () => setLift(innerHeight - warning.getBoundingClientRect().top + 8);
    measure();
    const grew = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    grew?.observe(warning); addEventListener("resize", measure);
    return () => { grew?.disconnect(); removeEventListener("resize", measure); };
  }, [saving]);
  const text = note.kind ? `${note.kind}: ${lower(note.words)}` : note.words;

  const hold = (on: boolean) => { held.current = on; if (on) clearTimeout(timer.current); else hideSoon(); }; // pointing at it or tabbing to it keeps it up
  const motion = note.instant ? "none" : `opacity 200ms ${EASE_OUT}, transform 260ms ${EASE_OUT}, visibility 0s linear ${note.shown ? "0s" : "260ms"}`;
  return (
    <>
    {/* always there and always in the tree, so the first change is read out too, not lost as the box appears */}
    <span role="status" data-change-status className="sr-only"><span key={note.n}>{text}</span></span>
    <div ref={box} data-change-toast onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)} onBlur={() => hold(false)}
      className="fixed inset-x-0 bottom-6 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-line bg-bg py-2 pr-2 pl-4 text-[13px] text-ink shadow-2xl"
      style={{ bottom: lift ?? undefined, opacity: note.shown ? 1 : 0, transform: note.shown ? "none" : "translateY(8px)", visibility: note.shown ? "visible" : "hidden", transition: motion }}>
      <span aria-hidden className="min-w-0">{text}</span>
      {note.undo && <button onClick={() => { useDraft.getState().back(); box.current?.parentElement?.querySelector<HTMLElement>('button[aria-label="Undo"]')?.focus(); }} // the button goes: focus moves to the bar's Undo, which does the same
        aria-label={`Undo ${lower(note.words)}`} className="btn btn-ghost btn-sm shrink-0 text-accent"><Undo2 size={14} aria-hidden /> Undo</button>}
    </div>
    </>
  );
}
