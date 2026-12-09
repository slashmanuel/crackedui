import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { byId } from "./modules";
import { Header } from "./pages";
import { useDraft } from "./theme-state";
import { clockOf, FONT } from "./preview";
import { EditBar } from "./edit-bar";
import { useWallUrl } from "./pictures";
import { resolve, TOKEN_LINK, UiFont, type Theme } from "./schema/theme";
import { hereOs, useOs } from "./computer";

/*
 * Typography: pick the font for the text the app draws, seen at full size on your own wallpaper.
 * Each font is checked against this computer, because a missing font quietly falls back to Segoe UI and the choice would do nothing.
 */
const NAME: Record<UiFont, { name: string; note: string }> = {
  system: { name: "Segoe UI", note: "The Windows system font. Calm and familiar." },
  rounded: { name: "Rounded", note: "Nunito, bundled with the app. Soft, friendly letters for playful themes." },
  serif: { name: "Serif", note: "Georgia. Bookish, good for quiet study themes." },
  mono: { name: "Mono", note: "Cascadia Code. Every digit the same width, like a terminal." },
  tech: { name: "Bahnschrift", note: "Narrow and technical. Suits gaming and HUD looks." },
  display: { name: "Display", note: "Playfair Display, bundled. High-contrast serif for big clocks and titles." },
  handwritten: { name: "Handwritten", note: "Caveat, bundled. Looks written by hand, nice on notes and cosy themes." },
  condensed: { name: "Condensed", note: "Oswald, bundled. Tall and narrow, fits a lot in a small space." },
  modern: { name: "Modern", note: "Space Grotesk, bundled. Clean with a little character." },
  geometric: { name: "Geometric", note: "Outfit, bundled. Round, even shapes for minimal looks." },
};
/** The system font has another name on a Mac: the stack falls through to San Francisco there, since a Mac has no Segoe UI. */
const MAC_SYSTEM = { name: "San Francisco", note: "The Mac system font. On Windows the same choice shows as Segoe UI." };
const MAC_SYSTEM_HERE = { name: "San Francisco", note: "The Mac system font. This computer has none, so the sample uses Segoe UI in its place." };

const BUNDLED = ['"Nunito Variable"', '"Playfair Display Variable"', '"Caveat Variable"', '"Oswald Variable"', '"Space Grotesk Variable"', '"Outfit Variable"'];
/** Is the font a stack asks for installed, or will it fall back to Segoe UI? Text drawn in a real font differs from the
 *  plain fallbacks. Generic names like ui-rounded are skipped: Chromium on Windows doesn't map them. Null when it can't tell. */
function installed(stack: string): boolean | null {
  const g = document.createElement("canvas").getContext("2d");
  if (!g) return null;
  const names = stack.split(",").map((s) => s.trim());
  if (BUNDLED.includes(names[0])) return true; // ships inside the app; measuring could run before the file has loaded
  const wanted = names.slice(0, names.findIndex((n) => /segoe ui"?$|^system-ui$|^(sans-)?serif$|^monospace$/i.test(n))).filter((n) => !/^ui-/.test(n));
  if (!wanted.length) return null;
  const w = (f: string) => { g.font = `40px ${f}`; return g.measureText("12:45 Tuesday Wg").width; };
  return wanted.some((f) => ["monospace", "serif", "sans-serif"].some((b) => w(`${f}, ${b}`) !== w(b)));
}

/** Where a font choice goes: the shared style the clock links to, or the clock's own font. */
function target(t: Theme): { kind: "token"; name: string } | { kind: "own" } | { kind: "none" } {
  const c = clockOf(t);
  if (!c) { const name = Object.keys(t.designTokens.typography)[0]; return name ? { kind: "token", name } : { kind: "none" }; }
  const m = typeof c.style.font === "string" ? TOKEN_LINK.exec(c.style.font) : null;
  return m ? { kind: "token", name: m[2] } : { kind: "own" };
}

export function TypographyPage() {
  const m = byId("typography")!;
  const { draft: t, edit } = useDraft(), url = useWallUrl(t);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(i); }, []);
  const have = useMemo(() => Object.fromEntries(UiFont.options.map((f) => [f, installed(FONT[f])])) as Record<UiFont, boolean | null>, []);
  const clock = clockOf(t), to = target(t), mac = useOs() === "mac", named = (f: UiFont) => (f === "system" && mac ? (hereOs() === "mac" ? MAC_SYSTEM : MAC_SYSTEM_HERE) : NAME[f]);
  const current = (clock ? resolve(t, clock.style.font) : to.kind === "token" ? t.designTokens.typography[to.name] : "system") as UiFont;
  const color = clock ? resolve(t, clock.style.color) : t.designTokens.color.text ?? "#ffffff";
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: clock?.props.hour12 ?? false });
  const date = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  const pick = (f: UiFont) => edit((d) => {
    const x = target(d);
    if (x.kind === "token") d.designTokens.typography[x.name] = f;
    else if (x.kind === "own") clockOf(d)!.style.font = f;
  });

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">The font for the text the app draws on your desktop. {mac ? "macOS" : "Windows"} doesn't let apps change the system font, so menus and windows keep theirs.</p></Header>
      <div className="@container space-y-4 px-8 py-6">
        <EditBar />{/* picking a font changes the theme: undo and save sit where they do on every other part */}
        <div role="radiogroup" aria-label="Font" className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3"
          onKeyDown={(e) => {
            const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
            if (!d) return;
            e.preventDefault();
            const opts = UiFont.options, i = (opts.indexOf(current) + d + opts.length) % opts.length;
            pick(opts[i]);
            (e.currentTarget.children[i] as HTMLElement).focus();
          }}>
          {UiFont.options.map((f) => {
            const on = f === current, missing = have[f] === false;
            return (
              <button key={f} role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => pick(f)} aria-describedby={`font-${f}`}
                className={`flex flex-col overflow-hidden rounded-xl border bg-surface text-left shadow-[var(--edge)] transition-colors ${on ? "border-accent-fill ring-1 ring-accent-fill" : "border-line hover:border-ink-3"}`}>
                <div className="relative grid aspect-[16/7] w-full place-content-center bg-cover bg-center text-center" style={{ backgroundImage: url ? `url("${url}")` : undefined, backgroundColor: t.designTokens.color.background, color, fontFamily: FONT[f], textShadow: "0 1px 8px rgba(0,0,0,.4)" }}>
                  <span className="text-[44px] font-semibold leading-none tracking-tight">{time}</span>
                  <span className="mt-1.5 text-[13px] opacity-90">{date}</span>
                </div>
                <div className="w-full flex-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-ink" style={{ fontFamily: FONT[f] }}>{named(f).name}</span>
                    {on && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[12px] font-medium text-ink-2">In use</span>}
                  </div>
                  <p id={`font-${f}`} className={`mt-0.5 text-[12px] ${missing ? "text-warn" : "text-ink-3"}`}>
                    {missing ? "Not installed on this computer, so a plain fallback font shows here." : named(f).note}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-ink-3">
          {!clock ? "The clock is switched off, so the font is saved for when it comes back. " : to.kind === "token" ? `The clock uses the shared ${to.name} style, so the font goes there. ` : "The clock has its own font, so the font goes there. "}
          The clock is the only part with text for now; the launcher and widgets will use this font when they arrive. Change the clock's size in the <Link to="/studio" className="text-accent underline-offset-2 hover:underline">Studio</Link>.
        </p>
      </div>
    </>
  );
}
