import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import { useDraft } from "./theme-state";
import { useWallUrl } from "./pictures";
import { screenPixels } from "./dock-fit";
import { findings, swatchNames, takeAccent, wallAccents } from "./look-check";
import { resolve, type DockComponent, type Theme } from "./schema/theme";
import { nameChange } from "./change-words";
import { markOn } from "./swatches";
import { combo } from "./keys";

/*
 * Look check on the Dashboard: whether your theme reads well on its own wallpaper, with one fix per problem,
 * and accents taken from the picture itself, so your own photo gets matching colours too, not only the templates.
 */
type Pixels = ImageData | null | "reading";

/** The wallpaper at a tenth of the size, read again only when the picture, how it fits, or the colour behind it changes. */
let lastScreen: { key: string; px: ImageData | null } | undefined; // coming back to the Dashboard reuses it instead of reading again
function useScreen(t: Theme): Pixels {
  const url = useWallUrl(t), key = JSON.stringify([url, t.displays[0].wallpaper.fit, t.designTokens.color.background]);
  const [out, setOut] = useState<Pixels>(() => (lastScreen?.key === key ? lastScreen.px : "reading"));
  useEffect(() => {
    if (lastScreen?.key === key) return setOut(lastScreen.px);
    let live = true;
    setOut("reading");
    const keep = (px: ImageData | null) => { lastScreen = { key, px }; if (live) setOut(px); };
    screenPixels(t, url).then(keep, () => live && setOut(null));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- key holds everything the pixels depend on
  return out;
}
/** Tests fake a different picture for the same theme; the app never needs this. */
export const forgetLook = () => { lastScreen = undefined; lastLook = undefined; };
/** The checks and the picture's accents for one theme on one screen; the last answer is kept for the next visit. */
let lastLook: { draft: Theme; pixels: ImageData | null; found: ReturnType<typeof findings>; accents: ReturnType<typeof wallAccents> } | undefined;
function look(draft: Theme, pixels: ImageData | null) {
  if (lastLook?.draft !== draft || lastLook.pixels !== pixels) lastLook = { draft, pixels, found: findings(draft, pixels), accents: pixels ? wallAccents(draft, pixels) : [] };
  return lastLook;
}

export function LookCheck() {
  const draft = useDraft((s) => s.draft), edit = useDraft((s) => s.edit);
  const screen = useScreen(draft), pixels = screen === "reading" ? null : screen;
  const { found, accents } = look(draft, pixels), names = swatchNames(accents);
  const dock = draft.components.find((c): c is DockComponent => c.type === "dock"), accent = dock ? resolve(draft, dock.style.accent) : draft.designTokens.color.accent;
  const heading = useRef<HTMLHeadingElement>(null);
  // what the last press did, for the status line; it belongs to the theme it was said about, so any other change clears it
  const [done, setDone] = useState<{ text: string; on: unknown }>({ text: "", on: null });
  const change = (did: string, apply: (d: Theme) => void, refocus: boolean) => {
    edit((d) => { const before = structuredClone(d); apply(d); if (JSON.stringify(d) !== JSON.stringify(before)) nameChange(before, d, did); });
    setDone({ text: `${did}.`, on: useDraft.getState().draft });
    if (refocus) requestAnimationFrame(() => heading.current?.focus()); // the pressed button goes away with its problem; keep the place in the card
  };
  const ready = screen !== "reading", problems = ready ? found.filter((f) => !f.ok) : [];
  const summary = !ready ? "Reading the wallpaper…"
    : problems.length ? `${problems.length === 1 ? "One thing" : `${problems.length} things`} could look better. Each fix is one step, and ${combo("Ctrl", "Z")} takes it back.`
    : screen === null ? "The wallpaper's pixels can't be read, so only panel text and fonts were checked. Nothing to fix there."
    : "Nothing to fix. Measured against your wallpaper, the way the preview draws it.";

  // nothing to fix: one line, with the checks and the wallpaper's accents a press away; something to fix: the whole card
  // kept as it was while a new wallpaper is read, so the card doesn't jump open and shut, and an opened list stays open
  const wasQuiet = useRef(true), everRead = useRef(false);
  if (ready) { wasQuiet.current = !problems.length; everRead.current = true; }
  const quiet = wasQuiet.current;
  const detail = <>
      {ready && <ul className="mt-3 space-y-2 text-[13px]">
        {[...problems, ...found.filter((f) => f.ok)].map((f) => (
          <li key={f.id} data-look={f.id} data-ok={f.ok} className="flex items-start gap-3">
            {f.ok ? <Check size={15} aria-hidden className="mt-0.5 shrink-0 text-ok" /> : <CircleAlert size={15} aria-hidden className="mt-0.5 shrink-0 text-warn" />}
            {/* the tick stays beside the sentence; on a narrow card the fix button drops under it */}
            <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-3 gap-y-1.5">
              <span className={`min-w-0 flex-1 basis-60 ${f.ok ? "text-ink-2" : "text-ink"}`}>{f.say}</span>
              {f.fix && <button type="button" className="btn btn-secondary btn-sm" onClick={() => change(f.fix!.did, f.fix!.apply, true)}>{f.fix.label}</button>}
            </div>
          </li>
        ))}
      </ul>}
      {accents.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <div id="look-wall" className="mb-2 text-[12px] text-ink-3">Accents taken from your wallpaper. Each one stands out on {dock ? "the dock" : "your theme's panels"}.</div>
          <div role="group" aria-labelledby="look-wall" className="flex flex-wrap gap-2">
            {accents.map((hex, i) => { const on = accent.toLowerCase() === hex.toLowerCase(), name = names[i]; return (
              // keyed by colour, so a focused swatch keeps focus when you pick it; the chosen one shows a check, not only a ring
              <button key={hex} type="button" data-wall-accent aria-label={name} title={name} aria-pressed={on}
                onClick={() => change("Took the accent from the wallpaper", (d) => takeAccent(d, hex), false)}
                className="grid size-7 place-items-center rounded-full border border-control outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-accent" style={{ background: hex, color: markOn(hex) }}>
                {on && <Check size={14} strokeWidth={3} aria-hidden />}
              </button>
            ); })}
          </div>
        </div>
      )}
  </>;
  return (
    <section aria-labelledby="look-h" aria-busy={screen === "reading"} className={`rounded-xl border border-line bg-surface shadow-[var(--edge)] ${quiet ? "px-5 py-3.5" : "p-5"}`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="look-h" ref={heading} tabIndex={-1} className="text-[13px] font-semibold text-ink-2 outline-none">Look check</h2>
        <p role="status" className="min-w-0 basis-full text-[12px] text-ink-3 @xl:basis-0 @xl:flex-1">{done.on === draft && done.text ? `${done.text} ` : ""}{summary}</p>
      </div>
      {screen === null && problems.length > 0 && <p className="mt-2 text-[12px] text-ink-3">The wallpaper's pixels can't be read, so the clock and the dock aren't checked.</p>}
      {!everRead.current
        // the first read: the shape of the line that's coming, not a blank (later reads keep the last result on screen)
        ? <div aria-hidden data-skeleton className="mt-2 h-3 w-56 max-w-full rounded-full bg-surface-2 motion-safe:animate-pulse" />
        : quiet
        ? <details className="mt-1.5"><summary className="cursor-pointer text-[12px] text-ink-2 hover:text-ink">Show the {found.length} checks{accents.length ? " and the wallpaper's accents" : ""}</summary>{detail}</details>
        : detail}
    </section>
  );
}
