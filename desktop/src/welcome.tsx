import { useEffect, useRef, useState } from "react";
import { BookOpen, Briefcase, Code2, Gamepad2, Moon, Sofa, Sun, SunMoon, Timer } from "lucide-react";
import { Preview } from "./preview";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";
import { TEMPLATES } from "./schema/theme";
import { loneTile } from "./lone-tile";
import { byKeyboard, reduced } from "./motion";

import { isFirstVisit, WELCOME_FLAG } from "./first-visit";
/*
 * First visit: two questions pick a whole template, then it opens in the 15-second trial. Shown once, only to someone
 * with nothing saved yet. Skip, or starting a trial, means it never comes back. No account, nothing sent anywhere.
 */
type For = "focus" | "work" | "code" | "play" | "unwind";
type Tone = "dark" | "light" | "any";
const FOR: { v: For; label: string; icon: typeof Sun }[] = [
  { v: "focus", label: "Study and focus", icon: BookOpen }, { v: "work", label: "Work", icon: Briefcase }, { v: "code", label: "Coding", icon: Code2 },
  { v: "play", label: "Games", icon: Gamepad2 }, { v: "unwind", label: "Relaxing", icon: Sofa },
];
const TONE: { v: Tone; label: string; icon: typeof Sun }[] = [
  { v: "dark", label: "Dark", icon: Moon }, { v: "light", label: "Light", icon: Sun }, { v: "any", label: "Either", icon: SunMoon },
];
/** Which template each answer leads to. Every template is someone's first answer. */
const PICK: Record<For, { dark: string; light: string }> = {
  focus: { dark: "study-os", light: "ink-paper" },
  work: { dark: "midnight-city", light: "ink-paper" },
  code: { dark: "catppuccin-mocha", light: "ink-paper" }, // the palette many code editors already use
  play: { dark: "arena", light: "cloud-nine" },
  unwind: { dark: "lofi-room", light: "cloud-nine" },
};
export const pickFor = (f: For, tone: Tone) => PICK[f][tone === "light" ? "light" : "dark"];
/** The suggestion first, then the other tone for the same answer, then the rest. */
const order = (f: For, tone: Tone) => [...new Set([pickFor(f, tone), PICK[f][tone === "light" ? "dark" : "light"], ...TEMPLATES.map((t) => t.metadata.id)])];

const done = () => { try { localStorage.setItem(WELCOME_FLAG, "done"); } catch { /* blocked storage: it shows again next time, nothing worse */ } };

export function Welcome() {
  const [shown, setShown] = useState(isFirstVisit);
  const [f, setF] = useState<For | null>(null), [tone, setTone] = useState<Tone | null>(null), [n, setN] = useState(0), [chosen, setChosen] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), pick = useDraft((s) => s.pick), trialOpen = useTrial((s) => !!s.open);
  const id = chosen ?? (f && tone ? order(f, tone)[n % TEMPLATES.length] : f ? PICK[f].dark : null); // a picture picked from the six, or the answers' pick
  const t = templateById(id ?? "midnight-city");
  // once a trial from here ends in Keep, the card's job is done
  const tried = useRef(false);
  useEffect(() => { if (tried.current && !trialOpen) { tried.current = false; if (useDraft.getState().baseId === id) setShown(false); } }, [trialOpen, id]);
  // a template chosen anywhere (the grid below, a trial kept there) answers the card for good; a trial still running isn't a choice yet
  const base = useDraft((s) => s.baseId), startBase = useRef(base);
  useEffect(() => { if (shown && !trialOpen && base !== startBase.current) { done(); setShown(false); } }, [base, shown, trialOpen]); // the browser's scroll anchoring keeps the grid still as the card goes
  const step = chosen || (f && tone) ? 3 : !f ? 1 : 2, first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus(); }, [step]); // the answered question goes away: focus moves to what's next
  // when the card goes, the button that had focus goes with it: the templates come up to the top of the view, with focus
  const was = useRef(shown);
  useEffect(() => {
    if (was.current && !shown && (!document.activeElement || document.activeElement === document.body)) {
      const h = document.getElementById("tpl-h");
      h?.closest("section")?.scrollIntoView?.({ block: "start", behavior: byKeyboard() || reduced() ? "auto" : "smooth" });
      h?.focus({ preventScroll: true });
    }
    was.current = shown;
  }, [shown]);
  if (!shown) return null;

  // the next question's buttons appear under the pointer: the second click of a double-click isn't an answer
  const answer = (e: { detail: number }, fn: () => void) => { if (e.detail <= 1) fn(); };

  const skip = () => { done(); setShown(false); };
  const go = () => {
    if (useTrial.getState().open) return;
    done(); tried.current = true; useTrial.getState().start(t.metadata.name, () => pick(t.metadata.id));
  };
  const choice = "flex items-center gap-2.5 rounded-xl border border-control px-3.5 py-2.5 text-left text-[13px] text-ink-2 hover:border-accent-fill hover:bg-surface-2 hover:text-ink";

  return (
    <section aria-labelledby="welcome-h" className="welcome grid gap-6 rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)] @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="welcome-h" ref={heading} tabIndex={-1} aria-describedby="welcome-about" className="font-display text-[22px] font-semibold leading-tight tracking-tight outline-none">{step < 3 ? "Let's find your first theme" : `Try ${t.metadata.name}`}</h2>
            <p id="welcome-about" className="mt-1 text-[13px] text-ink-3">{step < 3 ? `Question ${step} of 2. Nothing leaves this computer.` : t.metadata.description}</p>
          </div>
          <button onClick={skip} className="btn btn-ghost shrink-0 text-ink-3 hover:text-ink">Skip</button>
        </div>

        {step === 1 && (
          <div role="group" aria-labelledby="welcome-q" className="space-y-2">
            <p id="welcome-q" className="text-[14px] font-medium text-ink">What's the desktop for?</p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">{/* one column when two would wrap "Study and focus" */}
              {FOR.map((o) => <button key={o.v} onClick={(e) => answer(e, () => setF(o.v))} className={choice}><o.icon size={16} aria-hidden className="text-accent" />{o.label}</button>)}
            </div>
          </div>
        )}
        {step === 2 && (
          <div role="group" aria-labelledby="welcome-q" className="space-y-2">
            <p id="welcome-q" className="text-[14px] font-medium text-ink">Dark or light?</p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
              {TONE.map((o) => <button key={o.v} onClick={(e) => answer(e, () => setTone(o.v))} className={choice}><o.icon size={16} aria-hidden className="text-accent" />{o.label}</button>)}
            </div>
            <button onClick={() => setF(null)} className="btn btn-ghost btn-sm -ml-2.5 text-ink-3 hover:text-ink">Back</button>
          </div>
        )}
        {step === 3 && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={go} className="btn btn-primary"><Timer size={14} aria-hidden /> Try it full size</button>
            <button onClick={() => setN((x) => x + 1)} className="btn btn-secondary">Show another</button>
            <button onClick={() => { setF(null); setTone(null); setN(0); setChosen(null); }} className="btn btn-ghost text-ink-3 hover:text-ink">Start over</button>
            <p className="w-full text-[12px] text-ink-3">You get 15 seconds to look. Keep it, or it goes back by itself.</p>
          </div>
        )}
      </div>
      {/* the answers so far, drawn as a desktop: it changes as you choose */}
      <div className="min-w-0">
        {id
          ? <div key={t.metadata.id} className="swap-in"><Preview t={t} /></div>
          : <div role="group" aria-label="Or pick one you like the look of" className="grid grid-cols-2 gap-2 @md:grid-cols-3">{/* two on a phone, so a long name like "Catppuccin" fits its tile */}
              {TEMPLATES.map((x, i) => (
                <button key={x.metadata.id} onClick={(e) => answer(e, () => setChosen(x.metadata.id))} aria-label={`${x.metadata.name}, try this one`}
                  className={`${i === TEMPLATES.length - 1 ? loneTile(TEMPLATES.length, "welcome") : ""} flex flex-col rounded-[12px] border-2 border-transparent p-0.5 text-left hover:border-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}>
                  <Preview t={x} />
                  <span aria-hidden className="mt-1 block px-0.5 text-[12px] leading-tight text-ink-2 hyphens-auto [overflow-wrap:break-word]">{x.metadata.name}</span>{/* wraps at spaces, never cut: the name is how you tell them apart; a word too long for the tile gets a hyphen, not a break mid-word */}
                </button>
              ))}
            </div>}
        <span role="status" className="sr-only">{id ? `Suggested: ${t.metadata.name}.` : ""}</span>
      </div>
    </section>
  );
}
