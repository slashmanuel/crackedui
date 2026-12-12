import { useEffect, useState, type ReactNode } from "react";
import { LOOK_CHANGED } from "./look-guard";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { MAX_BUNDLE, ownAssets, readBundle, writeZip, type Read } from "./bundle";
import { Check, Clock, Dock, Image, Pill, Search, LockKeyhole, MonitorUp, Palette, SunMoon } from "lucide-react";
import { useOs } from "./computer";
import { byId, forOs } from "./modules";
import { Card, Header } from "./pages";
import { useDraft } from "./theme-state";
import { pictureUrl, usePictures } from "./pictures";
import { resolve, settleVersion, type Theme } from "./schema/theme";
import { toJpeg, windowsThemePack } from "./windows-theme";
import { hideDock, showDock } from "./dock-window";
import { hideParts, showParts } from "./part-windows";
import { HOTKEY, themeAccent, themeMode } from "./shell-draw";
import { usePast } from "./past";

/*
 * Apply to this PC (docs/plans/native-apply.md, "How the website hands a theme to the app").
 * The Apply to my PC page shows what changes, then applies the theme you're working on. On the website it saves a Windows
 * theme file that Windows applies when opened. In the app it applies directly: plain values go to the Rust side
 * (src-tauri/src/helper.rs). A .crackedui file opened with the app lands here too, checked with the website's own rules (readBundle).
 * What applies today: the wallpaper, light or dark, the accent and the lock screen, and in the app the dock (src/dock-window.tsx).
 * The island, clock and widgets too (src/part-windows.tsx).
 */

type Bytes = Uint8Array<ArrayBuffer>;
type Files = { asset: Theme["assets"][number]; bytes: Bytes }[];
/** What the Rust side gets with the picture's raw bytes: plain choices as headers, nothing else from the theme. */
export function lookHeaders(t: Theme): Record<"x-fit" | "x-windows" | "x-apps" | "x-accent", string> {
  const a = t.system?.appearance;
  return { "x-fit": t.displays[0].wallpaper.fit, "x-windows": a?.windows ?? "", "x-apps": a?.apps ?? "", "x-accent": accentOf(t) ?? "" };
}
/** The Windows accent a theme sets, as "#rrggbb" with a linked colour resolved, or null when it leaves the accent alone. */
export function accentOf(t: Theme) {
  const c = t.system?.accent === undefined ? "" : String(resolve(t, t.system.accent)).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(c) ? c : null; // a link to a token that's gone sends nothing, so the accent is left alone
}

const wallOf = (t: Theme) => t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)!;
const lockOf = (t: Theme) => (t.system?.lockScreen === undefined ? undefined : t.assets.find((a) => a.id === t.system!.lockScreen));

/** A picture's bytes, from the opened file or from this computer. WebP becomes JPEG, which every Windows reads. */
async function pictureBytes(wall: Theme["assets"][number], files: Files = []): Promise<Bytes | null> {
  const carried = files.find((f) => f.asset.sha256 === wall.sha256);
  let pic: Blob;
  if (carried) pic = new Blob([carried.bytes as BlobPart]);
  else {
    const url = pictureUrl(wall, usePictures.getState().urls);
    if (!url) return null;
    pic = await (await fetch(url)).blob();
  }
  if (wall.file.toLowerCase().endsWith(".webp")) pic = await toJpeg(pic);
  return new Uint8Array(await pic.arrayBuffer());
}

/** Apply a theme to Windows from inside the app. Returns what to say. */
export async function applyHere(t: Theme, files?: Files): Promise<string> {
  try { return await applyNow(t, files); } finally { window.dispatchEvent(new Event(LOOK_CHANGED)); } // Look Guard compares with what's on screen now
}
async function applyNow(t: Theme, files?: Files): Promise<string> {
  try {
    const pic = await pictureBytes(wallOf(t), files), lock = lockOf(t), lockPic = lock ? await pictureBytes(lock, files) : null;
    if (!pic) return `This theme's wallpaper, ${wallOf(t).file}, isn't on this computer. Pick another on the Wallpaper page first.`;
    if (lock && !lockPic) return `This theme's lock screen picture, ${lock.file}, isn't on this computer. Pick another on the Windows look page first.`;
    await invoke("apply_look", pic, { headers: lookHeaders(t) });
    // registry read-back is checked on GitHub's Windows machine; whether every window repaints at once isn't seen yet
    const accent = accentOf(t) ? " If the accent hasn't changed everywhere, sign out and back in." : "";
    // the dock before the lock screen, so a lock screen failure can't leave the last theme's dock up
    // a theme file someone else made brings no pinned apps, the same rule as importing one
    const dockSay = await showDock(t, files === undefined).then(() => "", (e) => ` The dock didn't show: ${String(e)}.`)
      + await showParts(t).catch((e) => ` The island, clock and widgets didn't show: ${String(e)}.`);
    let lockSay = "";
    if (lockPic) {
      // the rest is on screen by now, so a lock screen failure says what did change instead of calling the whole apply a failure
      try { const note = await invoke<string | null>("apply_lock", lockPic); if (note) lockSay = ` ${note}`; }
      catch (e) { usePast.getState().applied(t); return `Applied the wallpaper, light or dark and accent of ${t.metadata.name}. The lock screen didn't change: ${String(e)}. Your old look is saved, so you can put it back.${dockSay}${accent}`; }
    }
    usePast.getState().applied(t);
    return `Applied ${t.metadata.name} to Windows. Your old look is saved, so you can put it back.${lockSay}${dockSay}${accent}`;
  } catch (e) {
    // part of it may have changed before the error, and the old look is saved first, so undo covers it
    return `Windows didn't take the theme: ${String(e)}.${(await hasOldLook()) ? " Put my old look back undoes anything that changed." : ""}`;
  }
}

/** On the website: download the theme as Windows' own theme file, which Windows applies when it's opened. */
export async function handToWindows(t: Theme): Promise<{ ok: boolean; text: string }> {
  const pack = await windowsThemePack(t);
  if (!pack.ok) return { ok: false, text: pack.reason };
  const url = URL.createObjectURL(pack.blob), a = Object.assign(document.createElement("a"), { href: url, download: pack.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  usePast.getState().applied(t); // shortcut: counts as applied once downloaded; the website can't see whether Windows opened it
  return { ok: true, text: `Downloading ${pack.name}. Open it from your downloads and Windows switches to this theme.` };
}

export const hasOldLook = () => (isTauri() ? invoke<boolean>("has_old_look").catch(() => false) : Promise.resolve(false));
export async function restoreHere(): Promise<string> {
  await Promise.all([hideDock().catch(() => {}), hideParts().catch(() => {})]); // these go first: they aren't part of what Windows had, so nothing of yours is lost if they fail
  try { const note = await invoke<string | null>("restore_look"); usePast.getState().ownBack(); return note ? `Your old look is back. ${note}` : "Your old look is back."; } catch (e) { return `Your old look couldn't be put back: ${String(e)}.`; }
  finally { window.dispatchEvent(new Event(LOOK_CHANGED)); }
}

/** On the website: the theme as a .crackedui file for the app to open, with its own wallpaper inside. */
export async function helperFile(theme: Theme): Promise<{ name: string; blob: Blob } | { say: string }> {
  const t = settleVersion(structuredClone(theme)), mine = new Set(ownAssets(t).map((a) => a.sha256));
  const files: { name: string; data: Bytes }[] = [];
  // the wallpaper and the lock screen picture travel inside the file when they're your own pictures
  for (const [a, what] of [[wallOf(t), "wallpaper"], [lockOf(t), "lock screen picture"]] as const) {
    if (!a || !mine.has(a.sha256) || files.some((f) => f.name === a.file)) continue;
    const url = pictureUrl(a, usePictures.getState().urls);
    if (!url) return { say: `This theme's ${what}, ${a.file}, isn't on this computer. Pick another first.` };
    files.push({ name: a.file, data: new Uint8Array(await (await fetch(url)).arrayBuffer()) });
  }
  // a theme naming its own files the app doesn't carry here still opens: the app says which are missing
  const json = new TextEncoder().encode(JSON.stringify(t, null, 2) + "\n");
  if (json.length + files.reduce((n, f) => n + f.data.length, 0) > MAX_BUNDLE) return { say: "This theme is too big for one file. Use a smaller wallpaper." };
  return { name: `${t.metadata.id}.crackedui`, blob: new Blob([writeZip([{ name: "theme.json", data: json }, ...files]) as BlobPart], { type: "application/octet-stream" }) };
}

/* ---------- the file Windows opened the app with ---------- */

type Opened = { name: string; read: Read } | null;
let opened: Promise<Opened> | null = null;
/** Back to the theme you're editing: the opened file stays put until another one is opened, so the page offers this. */
const forgetOpened = () => { opened = Promise.resolve(null); };
/** The theme file Windows opened the app with, read and checked once. A file the app refuses says why. */
export function openedTheme(): Promise<Opened> {
  opened ??= !isTauri() ? Promise.resolve(null) : invoke<string | null>("opened_theme").then(
    async (name) => (name ? { name, read: await readBundle(new Uint8Array(await invoke<ArrayBuffer>("opened_theme_bytes"))) } : null),
    (e) => ({ name: "The theme file", read: { ok: false as const, say: `couldn't be opened: ${String(e)}` } }),
  );
  return opened;
}
const OPENED = "crackedui-theme-opened";
/** Called once at start: a theme file opened with the app goes to this page, now and whenever another one is opened. */
export async function goIfOpened() {
  const show = () => { location.hash = "#/apply"; window.dispatchEvent(new Event(OPENED)); };
  if (await openedTheme()) show();
  const { listen } = await import("@tauri-apps/api/event");
  await listen("theme-opened", () => { opened = null; show(); });
}

const MODE = (t: Theme) => {
  const a = t.system?.appearance;
  if (!a) return "Left as it is";
  return a.windows === a.apps ? (a.windows === "dark" ? "Dark" : "Light") : `${a.windows === "dark" ? "Dark" : "Light"} Windows, ${a.apps} apps`;
};
const FIT = { cover: "fills the screen", contain: "fits inside the screen", center: "centred", tile: "tiled" } as const;
const BG = { cover: "center/cover no-repeat", contain: "center/contain no-repeat", center: "center/auto no-repeat", tile: "0 0/auto repeat" } as const;

/** The screen after Apply: the theme's own wallpaper, a sketch of the taskbar in light or dark with the accent, and the lock screen beside it. */
function AfterApply({ t, urls, lockToo, mac }: { t: Theme; urls: Record<string, string>; lockToo: boolean; mac?: boolean }) {
  const wall = pictureUrl(wallOf(t), urls), lock = lockToo ? lockOf(t) : undefined, lockUrl = lock ? pictureUrl(lock, urls, true) : null;
  // left as it is: a grey taskbar and an empty tile, so the sketch never shows a change that won't happen
  const mode = t.system?.appearance?.windows, accent = accentOf(t);
  const bar = mode === "light" ? "bg-[#f3f3f3]/85" : mode === "dark" ? "bg-[#202020]/85" : "bg-[#6b7280]/60", dim = mode === "light" ? "bg-black/20" : "bg-white/25";
  return (
    <figure className="m-0">
      <div className={`relative ${lockUrl ? "pb-6 pr-6" : ""}`}>
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line bg-black shadow-[var(--edge),0_30px_60px_-30px_rgba(0,0,0,.6)]"
          style={wall ? { background: `#000 url(${JSON.stringify(wall)}) ${BG[t.displays[0].wallpaper.fit]}` } : undefined}>
          {!wall && <p className="absolute inset-0 grid place-items-center px-6 text-center text-[13px] text-white/70">This theme's wallpaper isn't on this computer.</p>}
          {mac && <div aria-hidden className={`absolute inset-x-0 top-0 h-[4%] backdrop-blur-md ${bar}`} />}
          <div aria-hidden className={`absolute bottom-0 flex h-[9%] items-center justify-center gap-[1.4%] backdrop-blur-md ${bar} ${mac ? "inset-x-[30%] bottom-[2%] rounded-[1.2vw] px-[1%]" : "inset-x-0"}`}>
            <span className={`aspect-square h-[48%] rounded-[24%] ${accent ? "" : `border border-dashed border-white/50`}`} style={accent ? { background: mac ? MAC_ACCENT[macAccent(accent)] : accent } : undefined} />
            {[0, 1, 2, 3].map((i) => <span key={i} className={`aspect-square h-[42%] rounded-[24%] ${dim}`} />)}
          </div>
        </div>
        {lockUrl && (
          <div className="absolute bottom-0 right-0 aspect-[16/10] w-[36%] overflow-hidden rounded-lg border-2 border-bg shadow-[0_16px_40px_-12px_rgba(0,0,0,.7)]" style={{ background: `#000 url(${JSON.stringify(lockUrl)}) center/cover no-repeat` }}>
            <span aria-hidden className="absolute inset-x-0 top-[18%] text-center font-display text-[clamp(14px,2.4vw,26px)] font-semibold text-white [text-shadow:0_1px_8px_rgba(0,0,0,.5)]">14:45</span>
          </div>
        )}
      </div>
      <figcaption className="mt-2 text-[12px] text-ink-3">{mac ? "Your Mac after the steps. The menu bar and Dock are a sketch; your Mac draws its own." : `Your screen after Apply${lockUrl ? ", with the lock screen beside it" : ""}. The taskbar is a sketch; Windows draws its own.`}</figcaption>
    </figure>
  );
}

/** The accent colours a Mac offers in System Settings, Appearance, as Apple draws them in light mode. */
export const MAC_ACCENT = { Blue: "#007aff", Purple: "#a550a7", Pink: "#f74f9e", Red: "#ff5257", Orange: "#f7821b", Yellow: "#ffc600", Green: "#62ba46", Graphite: "#8c8c8c" } as const;
type MacAccent = keyof typeof MAC_ACCENT;
const hsl = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const hue = d === 0 ? 0 : max === r ? 60 * (((g - b) / d + 6) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { hue, sat, l };
};
/** The Mac accent nearest a colour: the closest hue, or Graphite for a grey. A Mac can't take any other colour. */
export function macAccent(hex: string): MacAccent {
  const { hue, sat, l } = hsl(hex);
  if (sat < 0.15 || l > 0.93 || l < 0.07) return "Graphite"; // near white or black reads as grey, however saturated its tint
  const away = (a: number) => Math.min(Math.abs(a - hue), 360 - Math.abs(a - hue));
  return (Object.keys(MAC_ACCENT) as MacAccent[]).filter((k) => k !== "Graphite").sort((a, b) => away(hsl(MAC_ACCENT[a]).hue) - away(hsl(MAC_ACCENT[b]).hue))[0];
}
/** A Mac has one light or dark setting for everything: the theme's Windows one, which the taskbar and Start follow. */
const macMode = (t: Theme) => { const m = t.system?.appearance?.windows; return m === "dark" ? "Dark" : m === "light" ? "Light" : null; };

const STEPS = ["Download the theme file", "Open it from your downloads", "Windows switches to your theme"];

/** What the dock row says: where it goes and which apps it opens. A file someone else made brings none of its apps. */
function dockWords(t: Theme, opened: boolean) {
  const d = t.components.find((c) => c.type === "dock");
  if (d?.type !== "dock") return "This theme has none";
  const n = opened ? 0 : d.props.pinned.length;
  return `On top of your windows, ${opened && d.props.pinned.length ? "without the file's pinned apps" : n === 0 ? "no pinned apps yet" : n === 1 ? "opens 1 app" : `opens ${n} apps`}${d.props.magnify ? ", grows under the pointer" : ""}`;
}

/** What the island row says. On your PC it shows the battery, what's playing and the volume as Windows reports them. */
function islandWords(t: Theme) {
  const i = t.components.find((c) => c.type === "island");
  if (i?.type !== "island") return "This theme has none";
  return "On top of your windows";
}

/** What the launcher row says: its hotkey, and where its web search goes. */
function launcherWords(t: Theme) {
  const l = t.components.find((c) => c.type === "launcher");
  if (l?.type !== "launcher") return "This theme has none";
  // the key is taken from every app while QloudUI is open: say what that costs
  const loses = { "alt+space": "opening a window's menu", "ctrl+space": "what it does in your other apps", "ctrl+alt+space": "", "win+shift+space": "switching back to your last keyboard language" }[l.props.hotkey];
  return `${HOTKEY[l.props.hotkey]} finds the apps in your Start menu${l.props.webSearch ? " and searches the web with Bing" : ""}${loses ? `. While QloudUI is open, it stops ${loses}` : ""}`;
}

/** What the clock and widgets row says. */
function deskWords(t: Theme) {
  const clock = t.components.some((c) => c.type === "clock"), n = t.components.filter((c) => c.type === "widget").length;
  if (!clock && !n) return "This theme has none";
  const what = [clock && "the clock", n && (n === 1 ? "1 widget" : `${n} widgets`)].filter(Boolean).join(" and ");
  return `${what[0].toUpperCase()}${what.slice(1)}, on the desktop under your windows`;
}

/** On a Mac: a browser can't change the Mac's settings, so it hands over the wallpaper and says the two places to set the rest. */
function MacApply({ t, urls }: { t: Theme; urls: Record<string, string> }) {
  const [said, setSaid] = useState({ text: "", n: 0 }), [got, setGot] = useState(false), accent = accentOf(t), mode = macMode(t), wall = wallOf(t);
  useEffect(() => { setGot(false); setSaid({ text: "", n: 0 }); }, [t]);
  const say = (text: string) => setSaid((x) => ({ text, n: x.n + 1 }));
  const download = async () => {
    if (!usePictures.getState().ready) return say("Your pictures are still loading. Try again in a moment.");
    const url = pictureUrl(wall, urls);
    if (!url) return say(`This theme's wallpaper, ${wall.file}, isn't on this computer. Pick another on the Wallpaper page first.`);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const name = `${SAFE_NAME.test(t.metadata.id) ? t.metadata.id : "crackedui"}-wallpaper.${wall.file.split(".").pop()!.toLowerCase()}`;
      const href = URL.createObjectURL(await res.blob()), a = Object.assign(document.createElement("a"), { href, download: name });
      a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
      setGot(true); say(`Downloading ${name}. Now follow the steps below.`);
    } catch { say("The wallpaper couldn't be read. Try again, or pick it again on the Wallpaper page."); }
  };
  const look = [mode && `choose ${mode}`, accent && `pick the ${macAccent(accent)} accent`].filter(Boolean).join(" and ");
  const steps = ["Download the wallpaper", `In System Settings, open Wallpaper, choose Add Photo, pick it from your Downloads and set it to ${MAC_FIT[t.displays[0].wallpaper.fit]}`, ...(look ? [`Open Appearance and ${look}`] : [])];
  const row = (icon: ReactNode, label: string, value: ReactNode, offer?: ReactNode) => (
    <li className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2">{icon}</span>
      <span className="min-w-0"><span className="block text-[12px] text-ink-3">{label}</span><span aria-live={offer === undefined ? undefined : "polite"} className="block truncate text-[13px] text-ink">{value}</span>{offer}</span>
    </li>
  );
  const pic = pictureUrl(wall, urls, true);
  return (
    <div className="grid items-start gap-8 min-[900px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <AfterApply t={t} urls={urls} lockToo={false} mac />
      <section aria-labelledby="apply-name">
        <h2 id="apply-name" className="font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{t.metadata.name}</h2>
        <p className="mt-1 text-[13px] text-ink-2">What changes on your Mac:</p>
        <ul className="mt-3 rounded-xl border border-line bg-surface px-3 shadow-[var(--edge)]">
          {row(pic ? <img src={pic} alt="" className="size-full object-cover" /> : <Image size={16} aria-hidden className="text-ink-3" />, "Wallpaper", `${wall.file}, also on the lock screen`)}
          {row(<SunMoon size={16} aria-hidden className="text-ink-2" />, "Light or dark", mode ?? "Left as it is", modeOffer(t))}
          {row(accent ? <span aria-hidden className="size-4 rounded-full" style={{ background: MAC_ACCENT[macAccent(accent)] }} /> : <Palette size={16} aria-hidden className="text-ink-3" />, "Accent",
            accent ? `${macAccent(accent)}, the nearest of the Mac's eight` : "Left as it is", accentOffer(t))}
          {row(<Dock size={16} aria-hidden className="text-ink-2" />, "Dock, widgets and the rest", "Your Mac keeps its own")}
        </ul>
        <button type="button" data-apply-main className="btn btn-primary mt-5 w-full justify-center" onClick={download}>
          <MonitorUp size={16} aria-hidden /> Apply to my Mac
        </button>
        <p role="status" className={`text-[13px] text-ink [overflow-wrap:anywhere] ${said.text ? "mt-3" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
        <ol className="mt-5 space-y-2" aria-label="How it reaches your Mac">
          {steps.map((step, i) => {
            const done = got && i === 0;
            return (
              <li key={step} className={`flex items-start gap-2.5 text-[13px] ${done ? "text-ink" : "text-ink-2"}`}>
                <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full border text-[12px] font-semibold ${done ? "border-accent bg-accent text-bg" : "border-line text-ink-3"}`}>{done ? <Check size={13} /> : i + 1}</span>
                <span className="pt-0.5">{step}{done && <span className="sr-only"> (done)</span>}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-[12px] text-ink-3">A Mac doesn't let a web page change its settings, so these last steps are yours. Your old wallpaper stays under Wallpaper in System Settings if you want it back.</p>
      </section>
    </div>
  );
}
const SAFE_NAME = /^[a-z0-9-]{1,64}$/;
/** The theme's fit as macOS names it under Wallpaper. */
const MAC_FIT = { cover: "Fill Screen", contain: "Fit to Screen", center: "Centre", tile: "Tile" } as const;

/*
 * Quick edit's accent colours the dock, and Windows' (or the Mac's) accent and light or dark are their own settings, so
 * "Left as it is" read as a change being lost. When the theme leaves them alone, the row offers the theme's own.
 */
const setThemeAccent = () => useDraft.getState().edit((d) => { d.system = { ...d.system, accent: themeAccent(d) }; });
const setThemeMode = () => useDraft.getState().edit((d) => { const m = themeMode(d); if (m) d.system = { ...d.system, appearance: { windows: m, apps: m } }; });
/** Used, the offer goes; the row's value says the change (it's a live region) and focus moves on to the page's main button. */
function Offer({ run, children }: { run: () => void; children: ReactNode }) {
  return <button type="button" className="mt-0.5 block text-left text-[13px] text-accent underline" onClick={() => { run(); requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-apply-main]")?.focus()); }}>{children}</button>;
}
const modeOffer = (t: Theme) => (!t.system?.appearance && themeMode(t) ? <Offer run={setThemeMode}>Use {themeMode(t)}, like my theme</Offer> : undefined);
const accentOffer = (t: Theme) => (t.system?.accent === undefined ? <Offer run={setThemeAccent}>Use my theme's accent</Offer> : undefined);

export function ApplyHerePage() {
  const app = isTauri(), mac = !app && useOs() === "mac", draft = useDraft((s) => s.draft), urls = usePictures((s) => s.urls);
  const [file, setFile] = useState<{ name: string; read: Read } | null | undefined>(app ? undefined : null);
  const [said, setSaid] = useState({ text: "", n: 0 }), [saved, setSaved] = useState(false), [busy, setBusy] = useState(false), [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    if (!app) return;
    const load = () => { setSaid({ text: "", n: 0 }); openedTheme().then(setFile, () => setFile(null)); hasOldLook().then(setCanUndo); };
    load();
    window.addEventListener(OPENED, load);
    return () => window.removeEventListener(OPENED, load);
  }, [app]);
  useEffect(() => setSaved(false), [draft]); // a changed theme hasn't been saved yet
  const act = async (fn: () => Promise<string>) => { setBusy(true); const text = await fn(); setSaid((x) => ({ text, n: x.n + 1 })); if (app) setCanUndo(await hasOldLook()); setBusy(false); };
  const r = file?.read, t = file ? (r?.ok ? r.theme : null) : draft;
  const apply = () => act(async () => {
    if (app) return applyHere(t!, r?.ok ? r.files : undefined);
    const say = await handToWindows(t!);
    setSaved(say.ok); return say.text;
  });
  const lock = t && lockOf(t), accent = t && accentOf(t);
  const row = (icon: ReactNode, label: string, value: ReactNode, offer?: ReactNode) => (
    <li className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2">{icon}</span>
      <span className="min-w-0"><span className="block text-[12px] text-ink-3">{label}</span><span aria-live={offer === undefined ? undefined : "polite"} className="block truncate text-[13px] text-ink">{value}</span>{offer}</span>
    </li>
  );
  const thumb = (a: Theme["assets"][number]) => { const u = pictureUrl(a, urls, true); return u ? <img src={u} alt="" className="size-full object-cover" /> : <Image size={16} aria-hidden className="text-ink-3" />; };
  return (
    <>
      <Header m={byId("apply")!}><p className="mt-0.5 text-ink-2">{forOs(byId("apply")!, mac ? "mac" : "windows").about}</p></Header>
      <div className="max-w-5xl px-8 py-6">
        {mac && t ? (
          <MacApply t={t} urls={urls} />
        ) : file === undefined ? (
          <p className="text-[13px] text-ink-2">Opening the theme…</p>
        ) : !t ? (
          <Card title={`${file!.name} can't be applied`}>
            <p className="text-[13px] text-ink-2">It {r?.ok === false ? r.say : "couldn't be read"}. Nothing was changed.</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => { forgetOpened(); setFile(null); }}>Apply the theme I'm editing</button>
          </Card>
        ) : (
          <div className="grid items-start gap-8 min-[900px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <AfterApply t={t} urls={urls} lockToo={app} />
            <section aria-labelledby="apply-name">
              <h2 id="apply-name" className="font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{t.metadata.name}</h2>
              {file && (
                <p className="mt-1 text-[13px] text-ink-2 [overflow-wrap:anywhere]">
                  From {file.name}, the file you opened. <button type="button" className="text-accent underline" onClick={() => { forgetOpened(); setFile(null); setSaid({ text: "", n: 0 }); }}>Apply the theme I'm editing instead</button>
                </p>
              )}
              <p className="mt-1 text-[13px] text-ink-2">What changes on this PC:</p>
              <ul className="mt-3 rounded-xl border border-line bg-surface px-3 shadow-[var(--edge)]">
                {row(thumb(wallOf(t)), "Wallpaper", `${wallOf(t).file}, ${FIT[t.displays[0].wallpaper.fit]}`)}
                {row(<SunMoon size={16} aria-hidden className="text-ink-2" />, "Light or dark", MODE(t), file ? undefined : modeOffer(t))}
                {row(accent ? <span aria-hidden className="size-4 rounded-full" style={{ background: accent }} /> : <Palette size={16} aria-hidden className="text-ink-3" />, "Accent", accent ?? "Left as it is", file ? undefined : accentOffer(t))}
                {row(lock ? thumb(lock) : <LockKeyhole size={16} aria-hidden className="text-ink-3" />, "Lock screen", !lock ? "Left as it is" : app ? lock.file : "Needs the QloudUI app, so it stays as it is")}
                {row(<Dock size={16} aria-hidden className="text-ink-2" />, "Dock", !app ? "Needs the QloudUI app" : dockWords(t, !!file))}
                {row(<Pill size={16} aria-hidden className="text-ink-2" />, "Island", !app ? "Needs the QloudUI app" : islandWords(t))}
                {row(<Clock size={16} aria-hidden className="text-ink-2" />, "Clock and widgets", !app ? "Needs the QloudUI app" : deskWords(t))}
                {row(<Search size={16} aria-hidden className="text-ink-2" />, "Launcher", !app ? "Needs the QloudUI app" : launcherWords(t))}
              </ul>
              <p className="mt-2 text-[12px] text-ink-3">{app ? "These stay on screen while QloudUI is open." : "These need the QloudUI desktop app, which isn't out yet. The button below already sets your wallpaper, light or dark and accent."}</p>
              <button type="button" data-apply-main className="btn btn-primary mt-5 w-full justify-center" disabled={busy} onClick={apply}>
                <MonitorUp size={16} aria-hidden /> {busy ? "Applying…" : "Apply to my PC"}
              </button>
              <p role="status" className={`text-[13px] text-ink [overflow-wrap:anywhere] ${said.text ? "mt-3" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
              {!app && (
                <ol className="mt-5 space-y-2" aria-label="How it reaches Windows">
                  {STEPS.map((step, i) => {
                    const done = saved && i === 0;
                    return (
                      <li key={step} className={`flex items-center gap-2.5 text-[13px] ${done ? "text-ink" : "text-ink-2"}`}>
                        <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full border text-[12px] font-semibold ${done ? "border-accent bg-accent text-bg" : "border-line text-ink-3"}`}>{done ? <Check size={13} /> : i + 1}</span>
                        {step}{done && <span className="sr-only"> (done)</span>}
                      </li>
                    );
                  })}
                </ol>
              )}
              {!app && <p className="mt-4 text-[12px] text-ink-3">Want to keep your current look? Before you open the file, save it in Windows Settings, then Personalisation, then Themes. You can switch back to it there.</p>}
              {app && canUndo && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act(restoreHere)}>Put my old look back</button>
                  <span className="text-[12px] text-ink-3">Returns the wallpaper, light or dark, accent and lock screen picture you had before the first apply, and takes away what QloudUI drew on your screen.</span>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
