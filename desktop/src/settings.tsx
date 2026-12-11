import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Laptop, Moon, RotateCcw, Sun, Undo2 } from "lucide-react";
import { byId } from "./modules";
import { Card, Header } from "./pages";
import { systemCheck, useEffects, usePrefs, type Effects as Fx, type SystemInfo, type ThemeMode } from "./prefs";
import { Segmented } from "./preview";
import { START, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { ShortcutList } from "./shortcuts";
import { diagnostics } from "./diagnostics";
import { version } from "../package.json"; // named, so only the version string is bundled
import { hereOs } from "./computer";
import { useClicks } from "./click-sounds";

/*
 * Settings: appearance, the keyboard shortcuts that really exist, what the app keeps on this computer, and what it's built from.
 * Start over has an Undo instead of an "are you sure?" box, like deleting a theme.
 */
const MODES: { v: ThemeMode; label: string; icon: typeof Sun }[] = [
  { v: "system", label: "Match Windows", icon: Laptop }, // drawn as "Match macOS" on a Mac: it follows the system the app runs on, whatever the previews are drawn for
  { v: "dark", label: "Dark", icon: Moon },
  { v: "light", label: "Light", icon: Sun },
];

function Appearance() {
  const { mode, setMode } = usePrefs();
  const pick = (i: number) => setMode(MODES[(i + MODES.length) % MODES.length].v);
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className="grid grid-cols-3 gap-2"
      onKeyDown={(e) => {
        const i = MODES.findIndex((x) => x.v === mode);
        const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
        if (!d) return;
        e.preventDefault();
        pick(i + d);
        (e.currentTarget.querySelectorAll("button")[(i + d + MODES.length) % MODES.length] as HTMLButtonElement).focus();
      }}
    >
      {MODES.map((x) => (
        <button
          key={x.v}
          role="radio"
          aria-checked={mode === x.v}
          tabIndex={mode === x.v ? 0 : -1}
          onClick={() => setMode(x.v)}
          className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-[13px] ${mode === x.v ? "border-accent bg-surface-2 text-ink" : "border-control text-ink-2 hover:border-ink-3 hover:text-ink"}`}
        >
          <x.icon size={18} aria-hidden className={mode === x.v ? "text-accent" : ""} />
          {x.v === "system" && hereOs() === "mac" ? "Match macOS" : x.label}
        </button>
      ))}
    </div>
  );
}

/** Full effects, or a light version that keeps slower computers smooth. Auto decides from the computer and says why. */
function Effects() {
  const { effects, slow, slowWhy, setEffects } = useEffects();
  const light = effects === "light" || (effects === "auto" && slow);
  return (
    <div className="space-y-2">
      <Segmented<Fx> name="Effects" value={effects} onChange={setEffects}
        options={[{ v: "auto", label: "Auto" }, { v: "full", label: "Full" }, { v: "light", label: "Light" }]} />
      <p className="text-[12px] text-ink-2">
        {effects === "auto" ? (slow ? `Auto chose Light, because ${slowWhy}.` : "Auto chose Full. It switches to Light by itself if the app stutters.") : light ? "Light is on." : "Full is on."}
      </p>
      <p className="text-[12px] text-ink-3">Light turns off blur and the heaviest animations, so the app stays smooth on older computers. Your themes don't change.</p>
    </div>
  );
}

/** Soft click sounds on the app's own buttons, switches and boxes. On unless turned off here. */
function ClickSounds() {
  const { on, set } = useClicks();
  return (
    <div className="space-y-2">
      <Segmented<"on" | "off"> name="Click sounds" value={on ? "on" : "off"} onChange={(v) => set(v === "on")}
        options={[{ v: "on", label: "On" }, { v: "off", label: "Off" }]} />
      <p className="text-[12px] text-ink-3">A soft tap when you press a button, a light tick when you pick something, and a short rise or fall when a switch turns on or off. The app makes them itself and plays them only while you use it.</p>
    </div>
  );
}

function YourData() {
  const items = useLibrary((s) => s.items), draft = useDraft((s) => s.draft);
  const [gone, setGone] = useState<null | (() => void)>(null), [said, setSaid] = useState({ text: "", n: 0 });
  const undoBtn = useRef<HTMLButtonElement>(null), startBtn = useRef<HTMLButtonElement>(null);
  const say = (text: string) => setSaid((s) => ({ text, n: s.n + 1 }));
  useEffect(() => { if (gone) undoBtn.current?.focus(); }, [gone]);

  const startOver = () => {
    if (gone) return; // a second press would replace what Undo brings back
    const lib = useLibrary.getState().items, d = useDraft.getState();
    const before = { baseId: d.baseId, draft: d.draft, undo: d.undo, parkedClock: d.parkedClock, past: d.past, future: d.future };
    if (!useLibrary.getState().replaceAll([])) return say("Couldn't clear the library, so nothing was changed.");
    useDraft.setState({ baseId: START.metadata.id, draft: START, undo: null, parkedClock: null, past: [], future: [] });
    say(lib.length ? `Removed ${lib.length} saved theme${lib.length === 1 ? "" : "s"} and went back to ${START.metadata.name}.` : `Went back to ${START.metadata.name}.`);
    setGone(() => () => {
      if (!useLibrary.getState().replaceAll(lib)) return say("Couldn't put the themes back: this computer's storage for the app is full.");
      useDraft.setState(before);
      setGone(null);
      say("Everything is back.");
      startBtn.current?.focus(); // still in the page: it's only marked disabled, so focus can land on it
    });
  };

  return (
    <div className="space-y-4 text-[13px]">
      <p className="text-ink">Your themes stay on this computer. The app doesn't send them anywhere; you share one only by exporting its file. Two things go online, and only when you use them: the weather widget sends the city you type to Open-Meteo, and adding a widget from a link downloads that file.</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-ink-2">
        <dt>Saved themes</dt><dd className="text-ink">{items.length || "None yet"} <Link to="/themes" className="-my-1 ml-3 inline-block py-1 text-accent underline-offset-2 hover:underline">Open Themes</Link></dd>
        <dt>Working on</dt><dd className="text-ink">{draft.metadata.name}</dd>
      </dl>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button ref={startBtn} onClick={startOver} aria-disabled={!!gone}
          className="btn btn-secondary hover:border-warn hover:text-warn aria-disabled:hover:border-line aria-disabled:hover:text-ink-2">
          <RotateCcw size={14} aria-hidden /> Start over
        </button>
        <span className="text-[12px] text-ink-3">Removes every saved theme and opens {START.metadata.name}. You can undo it until you leave this page. Appearance stays as it is.</span>
      </div>
      <div role="status" aria-live="polite" className={`flex items-start gap-3 text-ink-2 ${said.text ? "" : "sr-only"}`}>
        <p key={said.n}>{said.text}</p>
        {gone && <button ref={undoBtn} onClick={gone} className="-my-1 inline-flex shrink-0 items-center gap-1 py-1 text-accent hover:underline"><Undo2 size={14} aria-hidden /> Undo</button>}
      </div>
    </div>
  );
}

const BUILT_WITH: { name: string; licence: string; href?: string }[] = [
  { name: "Tauri", licence: "MIT or Apache 2.0" },
  { name: "React and React Router", licence: "MIT" },
  { name: "Zustand", licence: "MIT" },
  { name: "Zod", licence: "MIT" },
  { name: "Tailwind CSS", licence: "MIT" },
  { name: "Lucide icons", licence: "ISC" },
  { name: "Catppuccin Mocha colours, in the template of that name, by the Catppuccin project", licence: "MIT", href: `${import.meta.env.BASE_URL}licenses/catppuccin-MIT.txt` },
  { name: "Figtree, the app's own font, by the Figtree Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/figtree-OFL.txt` },
  { name: "Nunito, the Rounded font, by the Nunito Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/nunito-OFL.txt` },
  { name: "Playfair Display, the Display font, by the Playfair Display Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/playfair-display-OFL.txt` },
  { name: "Caveat, the Handwritten font, by the Caveat Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/caveat-OFL.txt` },
  { name: "Oswald, the Condensed font, by the Oswald Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/oswald-OFL.txt` },
  { name: "Space Grotesk, the Modern font, by the Space Grotesk Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/space-grotesk-OFL.txt` },
  { name: "Outfit, the Geometric font, by the Outfit Project Authors", licence: "SIL Open Font License 1.1", href: `${import.meta.env.BASE_URL}licenses/outfit-OFL.txt` },
];

/** The details a bug report needs, shown in full before they're copied. */
function Diagnostics({ sys }: { sys: SystemInfo | null }) {
  const draft = useDraft((s) => s.draft), baseId = useDraft((s) => s.baseId), library = useLibrary((s) => s.items), mode = usePrefs((s) => s.mode);
  const [shown, setShown] = useState(false), [said, setSaid] = useState({ text: "", n: 0 });
  const text = diagnostics({ version, sys, mode, draft, baseId, library, screen: { w: innerWidth, h: innerHeight, scale: devicePixelRatio } });
  const copy = () => Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(
    () => setSaid((x) => ({ text: "Copied. Paste it into your bug report.", n: x.n + 1 })),
    () => { setShown(true); setSaid((x) => ({ text: "Couldn't copy. Select the text below and copy it.", n: x.n + 1 })); });
  return (
    <div className="border-t border-line pt-4">
      <h3 className="mb-1 text-[13px] font-medium text-ink">Diagnostics for a bug report</h3>
      <p className="text-ink-3">The app's version, where it runs, and counts about your theme. No theme names, file names or folders.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button onClick={copy} className="btn btn-secondary">Copy diagnostics</button>
        <button onClick={() => setShown(!shown)} aria-expanded={shown} aria-controls={shown ? "diag-text" : undefined} className="px-2 py-1.5 text-ink-3 hover:text-ink">{shown ? "Hide" : "See"} what gets copied</button>
        <span role="status" className="text-[12px] text-ink-2"><span key={said.n}>{said.text}</span></span>
      </div>
      {shown && <pre id="diag-text" tabIndex={0} aria-label="Diagnostics text" className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-md border border-line bg-bg p-3 font-mono text-[12px] text-ink-2 select-all">{text}</pre>}
    </div>
  );
}

function About() {
  const [sys, setSys] = useState<SystemInfo | null | undefined>(undefined);
  useEffect(() => { systemCheck().then(setSys, () => setSys(null)); }, []);
  return (
    <div className="space-y-4 text-[13px]">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-ink-2">
        <dt>Version</dt><dd className="text-ink">{version}</dd>
        <dt>Running in</dt>
        <dd className="text-ink">{sys === undefined ? "Checking…" : sys ? `${sys.os} ${sys.arch}, WebView ${sys.webview}` : "A browser preview. Desktop features need the installed app."}</dd>
      </dl>
      <Diagnostics sys={sys ?? null} />
      <div className="border-t border-line pt-4">
        <h3 className="mb-2 text-[13px] font-medium text-ink">Built with open-source software</h3>
        <ul className="divide-y divide-line text-ink-2">
          {BUILT_WITH.map((b) => (
            <li key={b.name} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0">
              <span>{b.name}</span>
              {b.href ? <a href={b.href} aria-label={`${b.licence}, for ${b.name.split(",")[0]}`} target="_blank" rel="noreferrer" className="-my-1 py-1 text-accent underline-offset-2 hover:underline">{b.licence}</a> : <span className="text-ink-3">{b.licence}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const m = byId("settings")!;
  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div className="@container px-8 py-6">
        <div className="grid items-start gap-4 @3xl:grid-cols-2">
          <div className="space-y-4">
            <Card title="Appearance"><Appearance /></Card>
            <Card title="Effects"><Effects /></Card>
            <Card title="Click sounds"><ClickSounds /></Card>
            <Card title="Your data"><YourData /></Card>
            <Card title="About CrackedUI"><About /></Card>
          </div>
          <Card title="Keyboard shortcuts">
            <ShortcutList />
            <p className="mt-3 text-[12px] text-ink-3">Press ? on any page to see this list.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
