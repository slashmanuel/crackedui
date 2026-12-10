import { useEffect, useState } from "react";
import { Link } from "react-router";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { MAX_BUNDLE, ownAssets, readBundle, writeZip, type Read } from "./bundle";
import { Card } from "./pages";
import { pictureUrl, usePictures } from "./pictures";
import { resolve, settleVersion, type Theme } from "./schema/theme";
import { toJpeg } from "./windows-theme";

/*
 * Apply to this PC (docs/plans/native-apply.md, "How the website hands a theme to the app").
 * On the website, Apply to my laptop saves a .crackedui file. Windows opens it with the CrackedUI app, which shows this
 * page: the theme is checked with the website's own rules (readBundle), you see what changes, and Apply sends plain
 * values to the Rust side (src-tauri/src/helper.rs). Inside the app, the Windows look page applies directly.
 * What applies today: the wallpaper, light or dark, the accent and the lock screen. The dock, clock and widgets come later.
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
  try {
    const pic = await pictureBytes(wallOf(t), files), lock = lockOf(t), lockPic = lock ? await pictureBytes(lock, files) : null;
    if (!pic) return `This theme's wallpaper, ${wallOf(t).file}, isn't on this computer. Pick another on the Wallpaper page first.`;
    if (lock && !lockPic) return `This theme's lock screen picture, ${lock.file}, isn't on this computer. Pick another on the Windows look page first.`;
    await invoke("apply_look", pic, { headers: lookHeaders(t) });
    if (lockPic) await invoke("apply_lock", lockPic);
    // registry read-back is checked on GitHub's Windows machine; whether every window repaints at once isn't seen yet
    const accent = accentOf(t) ? " If the accent hasn't changed everywhere, sign out and back in." : "";
    return `Applied ${t.metadata.name} to Windows. Your old look is saved, so you can put it back.${accent}`;
  } catch (e) {
    // part of it may have changed before the error, and the old look is saved first, so undo covers it
    return `Windows didn't take the theme: ${String(e)}.${(await hasOldLook()) ? " Put my old look back undoes anything that changed." : ""}`;
  }
}

export const hasOldLook = () => (isTauri() ? invoke<boolean>("has_old_look").catch(() => false) : Promise.resolve(false));
export async function restoreHere(): Promise<string> {
  try { const note = await invoke<string | null>("restore_look"); return note ? `Your old look is back. ${note}` : "Your old look is back."; } catch (e) { return `Your old look couldn't be put back: ${String(e)}.`; }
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

export function ApplyHerePage() {
  const [file, setFile] = useState<{ name: string; read: Read } | null | undefined>(undefined);
  const [said, setSaid] = useState(""), [busy, setBusy] = useState(false), [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    const load = () => { setSaid(""); openedTheme().then(setFile, () => setFile(null)); hasOldLook().then(setCanUndo); };
    load();
    window.addEventListener(OPENED, load);
    return () => window.removeEventListener(OPENED, load);
  }, []);
  const act = async (fn: () => Promise<string>) => { setBusy(true); setSaid(await fn()); setCanUndo(await hasOldLook()); setBusy(false); };
  const r = file?.read, t = r?.ok ? r.theme : null;
  return (
    <>
      <header className="border-b border-line px-8 pb-5 pt-7">
        <h1 className="text-[22px] font-semibold text-ink">Apply to this PC</h1>
        <p className="mt-0.5 max-w-[68ch] text-[14px] text-ink-2">Puts a theme on your real Windows screen. Nothing changes until you press Apply.</p>
      </header>
      <div className="max-w-3xl space-y-4 px-8 py-6">
        {!isTauri() ? (
          <Card title="This works in the CrackedUI app">
            <p className="text-[13px] text-ink-2">A website can't change Windows. Use Apply to my laptop on the <Link className="text-accent underline" to="/system">Windows look</Link> page, then open the file with the CrackedUI app.</p>
          </Card>
        ) : file === undefined ? (
          <p className="text-[13px] text-ink-2">Opening the theme…</p>
        ) : !file ? (
          <Card title="No theme opened">
            <p className="text-[13px] text-ink-2">Open a .crackedui file with CrackedUI, or apply the theme you're working on from the <Link className="text-accent underline" to="/system">Windows look</Link> page.</p>
          </Card>
        ) : !r?.ok ? (
          <Card title={`${file.name} can't be applied`}>
            <p className="text-[13px] text-ink-2">It {r?.ok === false ? r.say : "couldn't be read"}. Nothing was changed.</p>
          </Card>
        ) : (
          <Card title={`Apply ${t!.metadata.name}`}>
            <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 text-[13px]">
              <dt className="text-ink-3">Wallpaper</dt><dd className="text-ink">{wallOf(t!).file}, {FIT[t!.displays[0].wallpaper.fit]}</dd>
              <dt className="text-ink-3">Light or dark</dt><dd className="text-ink">{MODE(t!)}</dd>
              <dt className="text-ink-3">Accent</dt><dd className="flex items-center gap-2 text-ink">{accentOf(t!) ? <><span aria-hidden className="size-3.5 rounded-full border border-line" style={{ background: accentOf(t!)! }} />{accentOf(t!)}</> : "Left as it is"}</dd>
              <dt className="text-ink-3">Lock screen</dt><dd className="text-ink">{lockOf(t!)?.file ?? "Left as it is"}</dd>
              <dt className="text-ink-3">Not yet</dt><dd className="text-ink-2">The dock, clock and widgets come in later versions of the app.</dd>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(() => applyHere(t!, r.files))}>{busy ? "Applying…" : "Apply to this PC"}</button>
            </div>
          </Card>
        )}
        {isTauri() && canUndo && (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act(restoreHere)}>Put my old look back</button>
            <span className="text-[12px] text-ink-3">Returns the wallpaper, light or dark, accent and lock screen picture you had before the first apply.</span>
          </div>
        )}
        <p role="status" className={`text-[13px] text-ink-2 ${said ? "" : "sr-only"}`}>{said}</p>
      </div>
    </>
  );
}
