import { useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { ScreenCtx } from "./frame";
import { useDraft } from "./theme-state";
import { nameChange } from "./change-words";
import { fitProblems, isMacShape, SCALES, screenOf, screenWords, SHAPES, useScreenFit, yourScreen, type FitProblem, type Shape } from "./screen-fit";
import { useOs } from "./computer";
import { dragHint, useDragParts } from "./drag-parts";

/*
 * Under the preview: which screen it is drawn for (shape and scaling), and what stops fitting on it, each with one fix.
 * The theme on screen is always your draft here (every page with a Stage shows it), so a fix is one undo step on it.
 * The parts in the preview drag as drag-parts.tsx says.
 */
const field = "rounded-md border border-control bg-bg px-2 py-1 text-[12px] text-ink";

export function ScreenFit({ children }: { children: ReactNode }) {
  const { shape, scale, pick } = useScreenFit();
  const draft = useDraft((s) => s.draft), edit = useDraft((s) => s.edit);
  const s = screenOf(shape, scale), problems = useMemo(() => fitProblems(draft, s), [draft, s.w, s.h]); // eslint-disable-line react-hooks/exhaustive-deps -- s is made fresh each render
  const mac = useOs() === "mac", group = (m: boolean) => Object.entries(SHAPES).filter(([, v]) => !!v.mac === m).map(([k, v]) => <option key={k} value={k}>{v.label}</option>);
  const yours = yourScreen(), scales = [...new Set([...SCALES, ...(yours ? [yours.scale] : [])])].sort((a, b) => a - b);
  const status = useRef<HTMLParagraphElement>(null);
  // what the last press did; it belongs to the draft it was said about, so any other change clears it
  const [done, setDone] = useState<{ text: string; on: unknown }>({ text: "", on: null });
  const fix = ({ fix: f }: FitProblem) => {
    if (!f) return;
    edit((d) => { const before = structuredClone(d); f.apply(d); nameChange(before, d, f.did); });
    setDone({ text: `${f.did}.`, on: useDraft.getState().draft });
    requestAnimationFrame(() => status.current?.focus()); // the pressed button goes away with its problem; keep the place here
  };
  const { grab, overlay } = useDragParts(s, (text) => setDone({ text, on: useDraft.getState().draft }));
  const words = screenWords(shape, scale, s);
  const summary = problems.length ? `${problems.length === 1 ? "One thing doesn't" : `${problems.length} things don't`} fit on ${words}.` : `Everything fits on ${words}.`;

  return (
    <>
      <div onPointerDown={(e) => grab(e)} className="drag-parts relative">
        <ScreenCtx.Provider value={s}>{children}</ScreenCtx.Provider>
        {overlay}
      </div>
      <div data-screen-fit className="px-2 pb-1 pt-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-ink-2">
          <label className="flex items-center gap-2">Screen
            <select value={shape} onChange={(e) => pick({ shape: e.target.value as Shape })} className={field}>
              {yours && <option value="yours">Your screen</option>}
              <optgroup label={mac ? "Macs" : "Windows and other screens"}>{group(mac)}</optgroup>
              <optgroup label={mac ? "Windows and other screens" : "Macs"}>{group(!mac)}</optgroup>
            </select>
          </label>
          {isMacShape(shape) ? <span>Retina, drawn at 2×{shape === "air13" ? ". Its default setting fits a little more on screen." : ""}</span> : (
            <label className="flex items-center gap-2">Scaling
              <select value={scale} onChange={(e) => pick({ scale: Number(e.target.value) })} className={field}>
                {scales.map((k) => <option key={k} value={k}>{Math.round(k * 100)}%</option>)}
              </select>
            </label>
          )}
          <span className="text-ink-3">{dragHint(draft)}</span>
        </div>
        <p ref={status} tabIndex={-1} role="status" className="mt-2 text-[12px] text-ink-3 outline-none">{done.on === draft && done.text ? `${done.text} ` : ""}{summary}</p>
        {problems.length > 0 && (
          <ul className="mt-2 space-y-2 text-[13px]">
            {problems.map((p) => (
              <li key={p.key} data-fit={p.key} className="flex items-start gap-3">
                <CircleAlert size={15} aria-hidden className="mt-0.5 shrink-0 text-warn" />
                <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-3 gap-y-1.5">
                  <span className="min-w-0 flex-1 basis-60 text-ink">{p.say}</span>
                  {p.fix && <button type="button" className="btn btn-secondary btn-sm" onClick={() => fix(p)}>{p.fix.label}</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
