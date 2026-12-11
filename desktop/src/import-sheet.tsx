import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, FileWarning, Info } from "lucide-react";
import { Preview } from "./preview";
import { lendPictures, review, type Review } from "./import-review";
import { usePictures } from "./pictures";
import { madeFor } from "./computer";

/*
 * The sheet a theme file opens in before anything is kept: what it is, what it carries, what was checked.
 * Keep saves it; Don't keep, or Escape, leaves it out. Several files are looked at one after another.
 * Like the app's other dialogs, the page behind goes inert while it's open, so focus stays in here.
 */
export function ImportSheet({ files, onDone }: { files: File[]; onDone: (lines: string[]) => void }) {
  const [i, setI] = useState(0), [busy, setBusy] = useState(false), [r, setR] = useState<Review | null>(null);
  const lines = useRef<string[]>([]), title = useRef<HTMLHeadingElement>(null), panel = useRef<HTMLDivElement>(null), giveBack = useRef<(() => void) | null>(null);
  const n = files.length;

  useEffect(() => { // one file at a time, read when it's shown, so ten big files aren't all held at once
    let live = true;
    setR(null);
    review(files[i]).then((x) => { if (live) setR(x); });
    return () => { live = false; };
  }, [files, i]);

  const next = (line: string) => {
    lines.current.push(line);
    if (i + 1 < n) setI(i + 1); else onDone(lines.current);
  };
  const skip = () => { if (busy) return; next(!r ? `Didn't keep ${files[i].name}.` : r.ok ? `Didn't keep ${r.theme.metadata.name}.` : `${r.fileName} wasn't kept. ${r.problem}`); };
  const keep = async () => {
    if (!r?.ok || busy) return;
    setBusy(true);
    giveBack.current?.(); giveBack.current = null; // the lent pictures go first, so the picture store adds them as new
    let said: string;
    try { said = await r.keep(); } catch { said = `${r.theme.metadata.name} couldn't be kept. Open the file again to try once more.`; }
    setBusy(false);
    next(said);
  };

  useEffect(() => {
    const page = document.getElementById("root");
    page?.setAttribute("inert", "");
    return () => page?.removeAttribute("inert");
  }, []);
  useEffect(() => { // each file: its pictures in the preview while it's looked at, and focus on its name (on the sheet while it's checked)
    if (!r) { panel.current?.focus(); return; }
    requestAnimationFrame(() => title.current?.focus());
    if (!r.ok || !r.pictures.length) return;
    const lend = () => { giveBack.current = lendPictures(r.pictures); };
    const off = usePictures.getState().ready ? (lend(), null) : usePictures.subscribe((st) => { if (st.ready) { off?.(); lend(); } }); // the picture store may still be loading
    return () => { off?.(); giveBack.current?.(); giveBack.current = null; };
  }, [r]);
  const skipRef = useRef(skip); skipRef.current = skip;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); skipRef.current(); } };
    addEventListener("keydown", onKey, true);
    return () => removeEventListener("keydown", onKey, true);
  }, []);

  const step = n > 1 ? `File ${i + 1} of ${n}. ` : "";
  return createPortal(
    <div className="palette scrim fixed inset-0 z-50 grid place-items-center p-3 sm:p-6" onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>{/* a file dropped here is ignored, never opened by the window */}
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="rv-h" aria-describedby="rv-about" aria-busy={busy || !r}
        className="palette-panel flex max-h-[min(760px,94vh)] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--edge),0_40px_100px_-20px_rgba(0,0,0,.6)] backdrop-blur-2xl outline-none">
        <div className="@container min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <p id="rv-about" className="text-[12px] text-ink-3">{step}{!r ? `Checking ${files[i].name}…` : r.ok ? "Look it over first. Nothing is saved until you keep it." : "This file was opened and checked."}</p>
          {!r ? <h2 id="rv-h" className="sr-only">Checking {files[i].name}</h2> : r.ok ? (
            <div className="mt-3 grid gap-5 @xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <Preview t={r.shown} />
                <h2 id="rv-h" ref={title} tabIndex={-1} className="mt-4 font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink outline-none [overflow-wrap:anywhere]">{r.theme.metadata.name}</h2>
                <p className="mt-0.5 text-[13px] text-ink-2 [overflow-wrap:anywhere]">{r.theme.metadata.author ? `By ${r.theme.metadata.author}` : "Author not given"}. {madeFor(r.theme.compatibility.platforms)}.</p>
                {r.theme.metadata.description && <p className="mt-2 text-[13px] text-ink-3">{r.theme.metadata.description}</p>}
                <p className="mt-2 text-[12px] text-ink-3 [overflow-wrap:anywhere]">From {r.fileName}</p>
              </div>
              <div className="min-w-0 space-y-5">
                <section aria-labelledby="rv-carries">
                  <h3 id="rv-carries" className="text-[13px] font-semibold text-ink-2">What it carries</h3>
                  {r.carried.length
                    ? <ul className="mt-2 divide-y divide-line rounded-lg border border-line text-[13px]">{r.carried.map((c) => (
                        <li key={c.file} className="px-3 py-2"><span className="flex items-baseline justify-between gap-3"><span className="text-ink">{c.role}</span><span className="shrink-0 text-[12px] text-ink-3">{c.what}, {c.size}</span></span><span className="block text-[12px] text-ink-3 [overflow-wrap:anywhere]">{c.file}</span></li>))}</ul>
                    : <p className="mt-1.5 text-[13px] text-ink-2">Settings only, no files of its own.</p>}
                </section>
                <section aria-labelledby="rv-checked">
                  <h3 id="rv-checked" className="text-[13px] font-semibold text-ink-2">What was checked</h3>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">{r.checks.map((c) => <li key={c} className="flex gap-2"><Check size={15} aria-hidden className="mt-0.5 shrink-0 text-ok" />{c}</li>)}</ul>
                </section>
                {!!r.notes.length && <section aria-labelledby="rv-notes">
                  <h3 id="rv-notes" className="text-[13px] font-semibold text-ink-2">When you keep it</h3>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">{r.notes.map((c) => <li key={c} className="flex gap-2"><Info size={15} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />{c}</li>)}</ul>
                </section>}
              </div>
            </div>
          ) : (
            <div className="mt-3 flex gap-3">
              <FileWarning size={22} aria-hidden className="mt-1 shrink-0 text-warn" />
              <div className="min-w-0">
                <h2 id="rv-h" ref={title} tabIndex={-1} className="font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink outline-none [overflow-wrap:anywhere]">{r.fileName} wasn't kept</h2>
                <p className="mt-2 max-w-[60ch] text-[14px] text-ink-2 [overflow-wrap:anywhere]">{r.problem}</p>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
          {!r ? <>
            <button type="button" onClick={skip} className="btn btn-secondary">Don't keep</button>
            <button type="button" disabled className="btn btn-primary">Checking…</button>
          </> : r.ok ? <>
            <button type="button" onClick={skip} disabled={busy} className="btn btn-secondary">Don't keep</button>
            <button type="button" onClick={keep} disabled={busy} className="btn btn-primary">{busy ? "Keeping…" : "Keep"}</button>
          </> : <button type="button" onClick={skip} className="btn btn-secondary">{i + 1 < n ? "Next file" : "Close"}</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
