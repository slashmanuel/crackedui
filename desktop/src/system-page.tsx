import { Row, Segmented, Switch, WallpaperPicker } from "./preview";
import { ColourInput, Linkable, type Edit } from "./studio";
import { PartPage } from "./parts";
import { partOf } from "./shell-draw";
import { knownPicture, pictureUrl, setLockTo, usePictures } from "./pictures";
import { resolve, type Theme } from "./schema/theme";
import { useState } from "react";
import { windowsThemePack } from "./windows-theme";
import { isTauri } from "@tauri-apps/api/core";
import { applyHere } from "./apply-here";

/*
 * The Windows look page (theme format 7): light or dark, the accent colour and the lock screen picture. Windows draws these
 * itself, so the desktop app will write them into a .theme file on Apply; the preview can't show them. Setting any of them makes
 * the file say schemaVersion 7, and clearing all of them takes the block out, so the file falls back to the older format.
 */
type Look = NonNullable<Theme["system"]>;
type Mode = "keep" | "light" | "dark" | "custom";
const modeOf = (s?: Look): Mode => (!s?.appearance ? "keep" : s.appearance.windows !== s.appearance.apps ? "custom" : s.appearance.windows);

/** Change the block, then take it out if nothing is left in it. */
function change(edit: Edit, fn: (s: Look) => void, merge?: string) {
  edit((d) => {
    const s: Look = { ...d.system };
    fn(s);
    if (Object.values(s).some((v) => v !== undefined)) d.system = s; else delete d.system;
  }, merge);
}

export function SystemInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const s = t.system, mode = modeOf(s);
  const lock = s?.lockScreen === undefined ? undefined : t.assets.find((a) => a.id === s.lockScreen);
  const urls = usePictures((p) => p.urls), ready = usePictures((p) => p.ready), lockUrl = pictureUrl(lock, urls, true);
  const lost = lock && ready && !knownPicture(lock.sha256) ? lock.file : null; // a theme from someone else can name a picture you don't have
  const setMode = (m: Mode) => change(edit, (x) => {
    if (m === "keep") delete x.appearance;
    else if (m === "custom") x.appearance = x.appearance ? { ...x.appearance, apps: x.appearance.windows === "dark" ? "light" : "dark" } : { windows: "dark", apps: "light" };
    else x.appearance = { windows: m, apps: m };
  });
  const accentOn = () => (("accent" in t.designTokens.color) ? "{color.accent}" : String(resolve(t, partOf(t, "dock")?.style.accent ?? "#5cd2ff")));
  return (
    <>
      <Row label="Light or dark" hint="Windows' own colours, as in Settings, Personalisation, Colours">
        <Segmented<Mode> name="Light or dark" value={mode} onChange={setMode}
          options={[{ v: "keep", label: "Leave as is" }, { v: "light", label: "Light" }, { v: "dark", label: "Dark" }, { v: "custom", label: "Custom" }]} />
      </Row>
      {mode === "custom" && s?.appearance && (
        <>
          <Row label="Windows mode" hint="The taskbar, Start and other parts of Windows">
            <Segmented name="Windows mode" value={s.appearance.windows} options={[{ v: "light", label: "Light" }, { v: "dark", label: "Dark" }]} onChange={(v) => change(edit, (x) => { x.appearance = { ...x.appearance!, windows: v }; })} />
          </Row>
          <Row label="App mode" hint="Apps that follow Windows, such as File Explorer and Settings">
            <Segmented name="App mode" value={s.appearance.apps} options={[{ v: "light", label: "Light" }, { v: "dark", label: "Dark" }]} onChange={(v) => change(edit, (x) => { x.appearance = { ...x.appearance!, apps: v }; })} />
          </Row>
        </>
      )}
      <Row label="Set the Windows accent" hint="Windows uses it on its own buttons and links">
        <Switch label="Set the Windows accent" checked={s?.accent !== undefined} onChange={(on) => change(edit, (x) => { if (on) x.accent = accentOn(); else delete x.accent; })} />
      </Row>
      {s?.accent !== undefined && (
        <Linkable of="Windows" label="Accent colour" group="color" t={t} value={s.accent} own={resolve(t, s.accent)} onChange={(v) => change(edit, (x) => { x.accent = String(v); }, "system-accent")}>
          <ColourInput label="Windows accent colour" value={String(resolve(t, s.accent))} onChange={(v) => change(edit, (x) => { x.accent = v; }, "system-accent")} />
        </Linkable>
      )}
      <Row label="Set the lock screen picture" hint="Shown before you sign in. Starts as the wallpaper.">
        <Switch label="Set the lock screen picture" checked={!!lock} onChange={(on) => edit((d) => setLockTo(d, on ? d.assets.find((a) => a.id === d.displays[0].wallpaper.asset)! : null))} />
      </Row>
      {lock && (
        <div data-row="Lock screen picture" className="space-y-3 border-t border-line py-3">
          {lost && <p className="text-[12px] text-warn">This theme's lock screen picture, {lost}, isn't on this computer. Pick another, or add {lost} with Your own picture.</p>}
          {lockUrl && (
            <figure aria-label="Lock screen preview" className="relative overflow-hidden rounded-lg border border-line">
              <img src={lockUrl} alt="" className="aspect-video w-full object-cover" />
              {/* the shape of Windows' lock screen: the time large near the top. Drawn as a guide, not a copy of it */}
              <figcaption className="absolute inset-x-0 top-[14%] text-center font-semibold text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.55)]">
                <span className="block text-[34px] leading-none tabular-nums">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</span>
                <span className="mt-2 block text-[12px] font-medium">{new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</span>
              </figcaption>
            </figure>
          )}
          <WallpaperPicker compact name="Lock screen picture" t={t} current={lock.sha256} onPick={(a) => edit((d) => setLockTo(d, a))} />
        </div>
      )}
      <ApplyToLaptop t={t} />
      <SaveForWindows t={t} />
    </>
  );
}

/** Apply to my laptop: in the app it applies at once; on the website it saves a file the CrackedUI app opens and applies. */
function ApplyToLaptop({ t }: { t: Theme }) {
  const [said, setSaid] = useState({ text: "", n: 0 }), [busy, setBusy] = useState(false), app = isTauri();
  const go = async () => {
    setBusy(true);
    let text: string;
    if (app) text = await applyHere(t);
    else {
      // shortcut: until the CrackedUI app is released, the website hands Windows its own theme file, which Windows applies when opened
      const r = await windowsThemePack(t);
      if (!r.ok) text = r.reason;
      else {
        const url = URL.createObjectURL(r.blob), a = Object.assign(document.createElement("a"), { href: url, download: r.name });
        a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        text = `Saved ${r.name}. Open it from your downloads and Windows switches to this theme.`;
      }
    }
    setBusy(false); setSaid((x) => ({ text, n: x.n + 1 }));
  };
  return (
    <div data-row="Apply to my laptop" className="border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <div className="text-[13px] text-ink">Apply to my laptop</div>
          <div className="text-[12px] text-ink-3">{app ? "Sets the wallpaper, light or dark, the accent and the lock screen in Windows now. Your old look is saved, so you can put it back." : "Saves a file that Windows applies when you open it: the wallpaper, plus light or dark and the accent if you set them. The lock screen needs the CrackedUI app."}</div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={go}>{busy ? "Applying…" : "Apply to my laptop"}</button>
      </div>
      <p role="status" className={`text-[12px] text-ink-2 ${said.text ? "mt-2" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
    </div>
  );
}

/** Save as Windows theme: a file Windows opens itself, so the wallpaper, light or dark and the accent reach Windows today. */
function SaveForWindows({ t }: { t: Theme }) {
  const [said, setSaid] = useState({ text: "", n: 0 }), [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await windowsThemePack(t).finally(() => setBusy(false));
    if (r.ok) {
      const url = URL.createObjectURL(r.blob), a = Object.assign(document.createElement("a"), { href: url, download: r.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    setSaid((x) => ({ text: r.ok ? `Saved ${r.name}. Open it on a Windows PC to switch to this theme.` : r.reason, n: x.n + 1 }));
  };
  return (
    <div data-row="Save as Windows theme" className="border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <div className="text-[13px] text-ink">Save as Windows theme</div>
          <div className="text-[12px] text-ink-3">A file you open on a Windows PC. It sets the wallpaper, plus light or dark and the accent if you set them here. The lock screen isn't in it.</div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save for Windows"}</button>
      </div>
      <p role="status" className={`text-[12px] text-ink-2 ${said.text ? "mt-2" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
    </div>
  );
}

export const SystemPage = () => (
  <PartPage id="system" title="Windows look" Inspector={SystemInspector} about="Light or dark, the accent colour and the lock screen picture, which Windows draws itself."
    notes={["Windows draws these itself, so the desktop preview can't show them. The lock screen sketch shows how its picture fits.", "Save for Windows makes a file that sets the wallpaper, light or dark and the accent in Windows now. The lock screen waits for the desktop app.", "Older versions of CrackedUI can't open a theme that sets any of them."]}
    onMac={{ windowsOnly: "On a Mac, light or dark, the accent and the lock screen come from System Settings, and the theme leaves them alone." }} />
);
