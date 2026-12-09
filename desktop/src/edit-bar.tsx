import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Redo2, Undo2 } from "lucide-react";
import { SaveTheme } from "./save-theme";
import { templateById, useDraft } from "./theme-state";
import { checkTheme } from "./schema/theme";
import { ChangeToast } from "./change-toast";
import { ICON_CONTRAST, useDockContrast } from "./dock-fit";
import { byKeyboard, EASE_OUT, reduced } from "./motion";
import { combo, redoKeys } from "./keys";

// Its own file, so no page module imports another just for the bar: customize and studio importing each other made
// Vite's hot reload bounce between them forever.
/* the bar every editing page shares: undo, redo, save, what you're editing, the file check ---------- */
export function EditBar() {
  const { baseId, draft: t, past, future, back, forward } = useDraft();
  const [said, setSaid] = useState({ text: "", n: 0, show: false });
  const say = (text: string, show = false) => setSaid((s) => ({ text, n: s.n + 1, show })); // a new node each time, so the same words are read out again
  const check = useMemo(() => checkTheme(t), [t]), contrast = useDockContrast(t), edited = useMemo(() => JSON.stringify(t) !== JSON.stringify(templateById(baseId)), [t, baseId]);
  // the tick draws itself once when the theme goes from failing back to passing (not for a keyboard change)
  // the file can be valid and the dock still hard to read: its icons against the wallpaper really behind them (shown 2.98 as 2.9, never as 3)
  const dim = contrast !== null && contrast < ICON_CONTRAST ? `Dock icons ${(Math.floor(contrast * 10) / 10).toFixed(1)}:1, they need ${ICON_CONTRAST}:1` : null;
  const ok = check.ok && !dim, problem = check.ok ? dim : check.problems[0];
  const tick = useRef<SVGPathElement>(null), wasOk = useRef(ok);
  useLayoutEffect(() => {
    const p = tick.current, again = ok && !wasOk.current;
    wasOk.current = ok;
    if (!again || !p || typeof p.animate !== "function" || byKeyboard()) return;
    p.animate(reduced() ? [{ opacity: 0 }, { opacity: 1 }] : [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: reduced() ? 200 : 260, easing: EASE_OUT });
  }, [ok]);
  const undo = () => { if (past.length) back(); }, redo = () => { if (future.length) forward(); }; // the change note says what was undone
  const name = t.metadata.id !== baseId ? t.metadata.name : edited ? `Your copy of ${templateById(baseId).metadata.name}` : `The ${templateById(baseId).metadata.name} template, unchanged`;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <button onClick={undo} aria-disabled={!past.length} aria-label="Undo" title={`Undo (${combo("Ctrl", "Z")})`} className="btn btn-ghost btn-icon"><Undo2 size={16} aria-hidden /></button>
      <button onClick={redo} aria-disabled={!future.length} aria-label="Redo" title={`Redo (${redoKeys()})`} className="btn btn-ghost btn-icon"><Redo2 size={16} aria-hidden /></button>
      <span aria-hidden className="mx-1 h-5 w-px bg-line" />
      <SaveTheme onSaid={(text) => say(text, true)} />
      <span className="ml-1 min-w-0 flex-1 basis-24 text-[13px] text-ink-2 [overflow-wrap:anywhere]">{name}</span>
      <span role="status">{ok // a new problem, or passing again, is read out
        ? <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-ok/12 px-2.5 text-[12px] font-medium text-ok"><svg aria-hidden width="12" height="12" viewBox="0 0 14 14" className="shrink-0"><path ref={tick} d="M3 7.5l2.5 2.5L11 4.5" pathLength={1} strokeDasharray={1} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></svg>Passes the theme check</span>
        : <span title={problem ?? undefined} className="inline-flex h-6 max-w-[44ch] items-center gap-1.5 rounded-full bg-warn/12 px-2.5 text-[12px] font-medium text-warn"><span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warn" /><span className="truncate">{problem}</span></span>}</span>
      <span role="status" className={said.show ? "w-full text-[12px] text-ink-2" : "sr-only"}><span key={said.n}>{said.text}</span></span>
      <ChangeToast />
    </div>
  );
}
