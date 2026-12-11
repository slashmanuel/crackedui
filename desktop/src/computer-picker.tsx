import { useEffect, useRef, type KeyboardEvent } from "react";
import { Laptop, Monitor } from "lucide-react";
import type { Theme } from "./schema/theme";
import { hereOs, OS_INFO, useComputer, type Os } from "./computer";
import { Preview, Segmented } from "./preview";

const ICON = { windows: Monitor, mac: Laptop };
const ORDER: Os[] = ["windows", "mac"];
let picked = false; // just chosen from the big card: focus goes to the switch that takes its place, not back to the page

/**
 * The Dashboard's first question: which computer this is for. Until it's answered, two large choices, each showing your theme
 * drawn as that system draws a desktop. Once answered, a quiet line with a switch, so changing it later is one click.
 */
export function ComputerPicker({ t }: { t: Theme }) {
  const os = useComputer((s) => s.os), set = useComputer((s) => s.set), here = hereOs();
  const cards = useRef<(HTMLDivElement | null)[]>([]), bar = useRef<HTMLElement>(null);
  useEffect(() => { if (os && picked) { picked = false; bar.current?.querySelector<HTMLInputElement>("input:checked")?.focus(); } }, [os]);
  const choose = (o: Os) => { picked = true; set(o); };

  if (os) {
    return (
      <section ref={bar} aria-labelledby="pc-on-h" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-[var(--edge)]">
        <p className="min-w-0 flex-1 basis-60 text-[13px] text-ink-2">
          <span id="pc-on-h" className="font-semibold text-ink">Drawn as on {os === "mac" ? "a Mac" : "Windows"}.</span> {OS_INFO[os].keeps}
        </p>
        <Segmented<Os> name="Your computer" value={os} options={ORDER.map((o) => ({ v: o, label: OS_INFO[o].name, icon: ICON[o] }))} onChange={set} />
      </section>
    );
  }

  // two choices, each a Tab stop; arrow keys also move between them, and Enter or Space picks (picking folds this card away)
  const keys = (e: KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); choose(ORDER[i]); return; }
    if (!step) return;
    e.preventDefault();
    cards.current[(i + step + ORDER.length) % ORDER.length]?.focus();
  };
  return (
    <section aria-labelledby="pc-pick-h" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
      <h2 id="pc-pick-h" className="font-display text-[22px] font-semibold leading-tight tracking-tight">Which computer is this for?</h2>
      <p id="pc-pick-why" className="mt-1 max-w-prose text-[13px] text-ink-2">Your theme is drawn the way that system draws a desktop, so the preview matches the screen in front of you. You can switch at any time.</p>
      <div role="group" aria-labelledby="pc-pick-h" aria-describedby="pc-pick-why" className="mt-4 grid gap-3 @xl:grid-cols-2">
        {ORDER.map((o, i) => {
          const I = ICON[o];
          return (
            <div key={o} ref={(el) => { cards.current[i] = el; }} role="button" tabIndex={0}
              aria-label={`Use ${OS_INFO[o].name}${o === here ? ", this computer" : ""}`} aria-describedby={`pc-${o}-line`}
              onClick={() => choose(o)} onKeyDown={(e) => keys(e, i)}
              className="group cursor-pointer rounded-xl border border-line bg-surface-2 p-2.5 outline-none transition-[border-color,box-shadow] hover:border-accent focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/40">
              <div aria-hidden className="pointer-events-none"><Preview t={t} os={o} /></div>
              <div className="px-1.5 pb-1 pt-3">
                <div className="flex items-center gap-2">
                  <I size={16} aria-hidden className="text-accent" />
                  <span className="text-[15px] font-semibold text-ink">{OS_INFO[o].name}</span>
                  {o === here && <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-3">This computer</span>}
                </div>
                <p id={`pc-${o}-line`} className="mt-1.5 text-[13px] text-ink-2">{OS_INFO[o].line} <span className="text-ink-3">{OS_INFO[o].keeps}</span></p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
