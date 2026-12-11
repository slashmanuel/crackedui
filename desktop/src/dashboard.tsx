import { lazy, Suspense, useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Check, CircleAlert, CircleCheck, Maximize2, SlidersHorizontal, Timer, Undo2, Brush } from "lucide-react";
import { useTrial } from "./trial";
import { isFirstVisit } from "./first-visit";
import { byId } from "./modules";
import { Header } from "./pages";
import { systemCheck, type SystemInfo } from "./prefs";
import { checkTheme, requiredCapabilities, resolve, TEMPLATES, type Theme, type UiFont } from "./schema/theme";
import { useLibrary } from "./library";
import { templateById, useDraft } from "./theme-state";
import { CLOCK, clockOf, dockAt, dockOf, Preview, wallOf } from "./preview";
import { LookCheck } from "./look-check-card";
import { WhatsInside } from "./whats-inside";
import { PART_NAME } from "./inside";
import { loneTile } from "./lone-tile";
import { ComputerPicker } from "./computer-picker";
import { useOs } from "./computer";
const Battery = lazy(() => import("./battery-line")); // it reads the living wallpaper code, which loads after the first paint

const FONT_NAME: Record<UiFont, string> = { system: "Segoe UI", rounded: "Rounded", serif: "Serif", mono: "Cascadia Code", tech: "Bahnschrift", display: "Display", handwritten: "Handwritten", condensed: "Condensed", modern: "Modern", geometric: "Geometric" };
// every name comes from the one list of part names, so a new part can't show up here as "component.tray"
const NEED: Record<string, string> = {
  "wallpaper.static": "Still wallpaper", "windows.frame": PART_NAME.windows, "cursor.scheme": PART_NAME.cursor, "sounds.events": PART_NAME.sounds,
  ...Object.fromEntries(Object.entries(PART_NAME).map(([k, v]) => [`component.${k}`, v])),
};
const plural = (n: number, one: string) => `${n === 0 ? "No" : n} ${one}${n === 1 ? "" : "s"}`;

/* ---------- what the theme file holds, read straight from it ---------- */
function Inside({ t }: { t: Theme }) {
  const dock = dockOf(t), clock = clockOf(t), wall = t.displays[0].wallpaper, check = checkTheme(t);
  const font = clock ? (resolve(t, clock.style.font) as UiFont) : "system", mac = useOs() === "mac"; // a Mac's system font has its own name
  const Item = ({ k, children }: { k: string; children: ReactNode }) => (
    <><dt className="text-ink-3">{k}</dt><dd className="min-w-0 text-ink">{children}</dd></>
  );
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[13px]">
      <Item k="Wallpaper"><span className="break-all">{wallOf(t).file}</span><span className="text-ink-3">, {wall.fit}</span></Item>
      <Item k="Colours">
        <span className="flex flex-wrap gap-1.5">
          {Object.entries(t.designTokens.color).map(([name, hex]) => (
            <span key={name} title={`${name} ${hex}`} className="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2 text-[12px] text-ink-2">
              <span aria-hidden className="size-4 rounded-full border border-line" style={{ background: hex }} />{name}
            </span>
          ))}
        </span>
      </Item>
      <Item k="Font">{font === "system" && mac ? "San Francisco" : FONT_NAME[font]}</Item>
      <Item k="Dock">
        On the {dockAt(dock.frame)}, {dock.props.iconSize} px icons{dock.props.autoHide ? ", hides until pointed at" : ""}. {plural(dock.props.pinned.length, "pinned app")}.
      </Item>
      <Item k="Clock">
        {clock ? `${CLOCK[clock.frame.anchor as keyof typeof CLOCK]?.label ?? "Placed freely"}, ${clock.props.hour12 ? "12" : "24"}-hour${clock.props.showDate ? ", with the date" : ""}.` : "Off."}
      </Item>
      <Item k="Changes">
        <span className="flex flex-wrap gap-1.5">
          {requiredCapabilities(t).map((c) => <span key={c} className="rounded-full bg-surface-2 px-2 py-0.5 text-[12px] text-ink-2">{NEED[c] ?? c}</span>)}
        </span>
      </Item>
      <Item k="Power use"><Suspense fallback={<span className="block min-h-[2.75rem] text-ink-3">Working it out…</span>}><Battery t={t} /></Suspense></Item>
      <Item k="File">
        {check.ok
          ? <span className="inline-flex items-center gap-1.5 text-ok"><Check size={14} aria-hidden /> Passes the theme check</span>
          : <span className="inline-flex items-center gap-1.5 text-warn"><CircleAlert size={14} aria-hidden /> {plural(check.problems.length, "problem")}</span>}
      </Item>
    </dl>
  );
}

/* ---------- the templates, drawn the same way as the theme above ---------- */
const CHOSE = "crackedui.template-chosen"; // picking the template you already start on changes no draft, so the choice is kept here
function Templates({ setPeek }: { setPeek: (id: string | null) => void }) {
  const drawn = useDeferredValue(true, false); // the template previews draw just after the page appears, so opening it never waits for them
  const lone = loneTile(TEMPLATES.length);
  const { baseId, undo, pick, restore } = useDraft();
  // a first visit starts on a plain copy of a template, but nothing is chosen yet: no tile shows as picked until you pick one
  // or change the theme (a saved draft means you did, on an earlier visit too)
  const draft = useDraft((s) => s.draft), [chose, setChose] = useState(false);
  const [fresh] = useState(() => { try { return !localStorage.getItem("draft-theme") && !localStorage.getItem(CHOSE); } catch { return false; } }), first = useRef({ baseId, draft });
  const current = fresh && !chose && baseId === first.current.baseId && draft === first.current.draft ? null : baseId;
  // the theme panel above changes height with the template: the tile you chose stays where it was on screen
  const anchor = useRef<{ id: string; top: number } | null>(null);
  const choose = (id: string, from: Element) => { setChose(true); try { localStorage.setItem(CHOSE, "1"); } catch { /* blocked storage: it shows as chosen until the page closes */ } anchor.current = { id, top: from.closest("[data-tile]")!.getBoundingClientRect().top }; pick(id); };
  useLayoutEffect(() => {
    const a = anchor.current; anchor.current = null;
    const el = a && document.querySelector(`[data-tile="${a.id}"]`), main = document.querySelector("main");
    if (!el || !main?.scrollBy) return;
    const fix = () => { const d = el.getBoundingClientRect().top - a.top; if (Math.abs(d) >= 1) main.scrollBy(0, d); };
    fix();
    // the cards above settle a moment later (the look check measures the new wallpaper): hold the tile still until then, or until you scroll
    let raf = 0;
    const end = Date.now() + 1200, quit = () => { cancelAnimationFrame(raf); removeEventListener("wheel", quit); removeEventListener("touchstart", quit); removeEventListener("keydown", quit); };
    const tick = () => { if (!el.isConnected || Date.now() > end) return quit(); fix(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    addEventListener("wheel", quit, { passive: true }); addEventListener("touchstart", quit, { passive: true }); addEventListener("keydown", quit);
    return quit;
  }, [baseId]);
  // arrow keys only move the preview; Enter tries the focused template, Space (or a click) switches to it
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const r = [...e.currentTarget.querySelectorAll<HTMLInputElement>('input[name="dash-template"]')], i = r.indexOf(e.target as HTMLInputElement);
    if (i < 0) return;
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? r.length - 1 : step !== undefined ? (i + step + r.length) % r.length : -1;
    if (to >= 0) { e.preventDefault(); r[to].focus(); setPeek(r[to].value); return; }
    if (e.key === "Escape") { setPeek(null); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const t = templateById(r[i].value);
    if (t.metadata.id === baseId) useTrial.getState().view();
    else useTrial.getState().start(t.metadata.name, () => pick(t.metadata.id));
  };
  return (
    <section aria-labelledby="tpl-h" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="tpl-h" tabIndex={-1} className="font-display text-[19px] font-semibold tracking-tight text-ink outline-none">Start from a template</h2>
        <p role="status" className="flex items-center gap-2 text-[12px] text-ink-3">
          {undo && <>
            {undo.baseId === baseId ? `${templateById(baseId).metadata.name} is back to the plain template.`
              : `Switched from ${templateById(undo.baseId).metadata.name}${JSON.stringify(undo.draft) !== JSON.stringify(templateById(undo.baseId)) ? " and your changes to it" : ""}.`}
            <button onClick={() => { const id = undo.baseId; restore(); requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`input[name="dash-template"][value="${id}"]`)?.focus()); }} className="btn btn-secondary btn-sm"><Undo2 size={13} aria-hidden /> Undo</button>
          </>}
        </p>
      </div>
      <div role="radiogroup" aria-labelledby="tpl-h" onKeyDown={onKey} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPeek(null); }} className="grid grid-cols-2 gap-3 @3xl:grid-cols-3">
        {TEMPLATES.map((t, i) => (
          // a last tile alone in its row sits centred, the same size as the rest, instead of stuck to the left (gap-3 is 0.75rem)
          <div key={t.metadata.id} data-tile={t.metadata.id} className={`group relative @container ${i === TEMPLATES.length - 1 ? lone : ""}`}>
          <label className="cursor-pointer">
            <input type="radio" name="dash-template" value={t.metadata.id} aria-labelledby={`tpl-${t.metadata.id}`} aria-describedby={t.metadata.description ? `tpl-${t.metadata.id}-about` : undefined} checked={current === t.metadata.id} onChange={(e) => choose(t.metadata.id, e.currentTarget)} className="peer sr-only" />
            <div aria-hidden className="rounded-[12px] border-2 border-transparent p-0.5 transition-colors group-hover:border-control peer-checked:border-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              {drawn ? <Preview t={t} /> : <div data-preview-later className="aspect-video w-full rounded-[10px] border border-line bg-surface-2" />}
            </div>
            <span id={`tpl-${t.metadata.id}`} className="mt-1.5 block px-0.5 text-[13px] hyphens-auto [overflow-wrap:break-word] text-ink-2 peer-checked:font-medium peer-checked:text-ink">{t.metadata.name}</span>
            {t.metadata.description && <span id={`tpl-${t.metadata.id}-about`} className="block px-0.5 text-[12px] leading-snug text-ink-3 line-clamp-2">{t.metadata.description}</span>}
          </label>
          {t.metadata.id !== current && ( // try it for 15 seconds, or just take it
            <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
              <button onClick={() => useTrial.getState().start(t.metadata.name, () => pick(t.metadata.id))} aria-label={`Try ${t.metadata.name} full size for 15 seconds`}
                className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur @max-[200px]:size-6 @max-[200px]:justify-center @max-[200px]:p-0">
                <Timer size={12} aria-hidden /><span className="@max-[200px]:hidden">Try</span>{/* a narrow tile: icons only, the names stay on the buttons */}
              </button>
              <button onClick={(e) => choose(t.metadata.id, e.currentTarget)} aria-label={`Use this: ${t.metadata.name}`}
                className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-medium text-black backdrop-blur @max-[200px]:size-6 @max-[200px]:justify-center @max-[200px]:p-0">
                <Check size={12} aria-hidden /><span className="@max-[200px]:hidden">Use this</span>
              </button>
            </div>
          )}
          </div>
        ))}
      </div>
      <p id="tpl-keys" className="mt-3 text-[12px] text-ink-3">With the keyboard: arrow keys preview a template at the top of the page, Enter tries it for 15 seconds, Space switches to it.</p>
    </section>
  );
}

function ThisComputer() {
  const [info, setInfo] = useState<SystemInfo | null | "error">(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    systemCheck().then(setInfo, (e) => { console.error(e); setInfo("error"); }).finally(() => setAsked(true));
  }, []);
  // a quiet line at the foot of the page: it only needs attention when the check fails
  const cell = "inline-flex gap-1.5", term = "text-ink-3";
  return (
    <section aria-labelledby="pc-h" className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line pt-4 text-[12px]">
      <h2 id="pc-h" className="text-[13px] font-semibold text-ink-2">This computer</h2>
      <div role="status" className="min-w-0">
        {!asked ? (
          <p className="text-ink-3">Checking…</p>
        ) : info === "error" ? (
          <p className="flex items-center gap-2 rounded-md border border-warn/50 bg-warn/12 px-3 py-2 text-[13px] text-ink"><CircleAlert size={15} aria-hidden className="shrink-0 text-warn" /> The system check didn't work. Restart the app. If it keeps happening, copy diagnostics from Settings.</p>
        ) : info === null ? (
          <p className="text-ink-3">The system check only works in the desktop app, not in a web browser.</p>
        ) : (
          <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
            <div className={cell}><dt className={term}>System</dt><dd>{info.os} ({info.arch})</dd></div>
            <div className={cell}><dt className={term}>WebView2</dt><dd>{info.webview}</dd></div>
            <div className={cell}><dt className={term}>App</dt><dd>{info.app}</dd></div>
            <div className={cell}><dt className="sr-only">Status</dt><dd className="flex items-center gap-1.5 text-ok"><CircleCheck size={14} aria-hidden /> The app can talk to its Rust core.</dd></div>
          </dl>
        )}
      </div>
    </section>
  );
}

/* ---------- Dashboard ---------- */
/** The first-visit card's code loads only on a first visit, in the route's loader, so the Dashboard draws with it in place and nothing pops in and pushes the page down. */
let Welcome: ComponentType | null = null;
export const loadWelcome = async () => {
  try { if (!Welcome && isFirstVisit()) Welcome = (await import("./welcome")).Welcome; } catch { /* the card didn't download: the Dashboard opens without it */ }
  return null;
};

export function Dashboard() {
  const m = byId("dashboard")!;
  const { baseId, draft } = useDraft();
  const inLibrary = useLibrary((l) => l.items.some((s) => s.id === draft.metadata.id));
  const base = templateById(baseId);
  const edited = JSON.stringify(draft) !== JSON.stringify(base);
  const [peek, setPeek] = useState<string | null>(null);
  const looking = peek && peek !== baseId ? templateById(peek) : null, t = looking ?? draft; // a template being previewed, or your theme
  const page = useRef<HTMLDivElement>(null), [wide, setWide] = useState(false);
  useLayoutEffect(() => { // the same test as the @4xl two-column layout: the content box (padding left out) at 56rem or wider
    const el = page.current;
    if (!el) return;
    const measure = () => { const cs = getComputedStyle(el), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWide(el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) >= 56 * rem); };
    measure(); // before the first paint, so a wide page never shows the folded version first
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const inside = <WhatsInside t={t} id="dash-inside" />;

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div ref={page} className="@container space-y-4 px-8 pt-6">
        {/* the computer first (Shimul, 9 Dec 2026): the quiz's previews are then drawn for the right system from the start */}
        <ComputerPicker t={t} />
        {Welcome && <Welcome />}
        {/* wide: the preview and What's inside on the left, the details on the right, so neither column leaves a hole */}
        <section aria-labelledby="theme-h" className="grid gap-6 rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)] @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @4xl:grid-rows-[auto_1fr]">
          <div key={looking ? `peek-${peek}` : baseId} className="swap-in self-start"><Preview t={t} /></div>
          <div className="flex min-w-0 flex-col gap-4">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-3">{looking ? "Previewing" : "Your theme"}</p>
              <h2 id="theme-h" className="mt-1 font-display text-[26px] font-semibold leading-tight tracking-tight">{t.metadata.name}</h2>
              <p className="mt-1 text-[13px] text-ink-2">{looking ? `A preview. You're still on ${draft.metadata.name}.` : inLibrary ? `From your library, started from ${base.metadata.name}.` : edited ? `Your copy of ${base.metadata.name}, with your changes.` : `The ${base.metadata.name} template, unchanged.`}</p>
              {t.metadata.description && <p className="mt-2 max-w-prose text-[13px] text-ink-3">{t.metadata.description}</p>}
            </div>
            {looking ? <p aria-hidden className="text-[13px] text-ink-2">Enter tries it full size for 15 seconds. Space switches to it.</p> : <>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/customize" className="btn btn-primary"><SlidersHorizontal size={14} aria-hidden /> Quick edit</Link>
              <Link to="/studio" className="btn btn-secondary"><Brush size={14} aria-hidden /> Open in Studio</Link>
              <button onClick={() => useTrial.getState().view()} aria-describedby="apply-why" className="btn btn-secondary"><Maximize2 size={14} aria-hidden /> View full size</button>
            </div>
            </>}
          </div>
        </section>

        {/* the same words while previewing, so it's said once when a preview starts, not on every arrow */}
        <p role="status" className="sr-only">{looking ? "Previewing at the top of the page. Enter tries it full size for 15 seconds, Space switches to it, Escape stops." : ""}</p>
        <Templates setPeek={setPeek} />

        <section aria-labelledby="details-h" className="grid gap-6 rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)] @4xl:grid-cols-2">
          <div className="min-w-0">
            <h2 id="details-h" className="mb-3 text-[13px] font-semibold text-ink-2">How {t.metadata.name} looks</h2>
            <Inside t={t} />
          </div>
          <div className="min-w-0 border-t border-line pt-4 @4xl:border-t-0 @4xl:border-l @4xl:pl-6 @4xl:pt-0">{wide ? inside : (
            <details><summary className="cursor-pointer text-[13px] text-ink-2 hover:text-ink">What's inside, and what it can't do</summary><div className="mt-3">{inside}</div></details>
          )}</div>
        </section>
        {!looking && <LookCheck />}

        <ThisComputer />
      </div>
    </>
  );
}
