import { useEffect, useRef, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Image, MonitorCog, Undo2 } from "lucide-react";
import { Link } from "react-router";
import { applyHere, handToWindows, hasOldLook, restoreHere } from "./apply-here";
import { byId } from "./modules";
import { Header } from "./pages";
import { earlier, onScreen, usePast } from "./past";
import { pictureUrl, usePictures } from "./pictures";
import type { Theme } from "./schema/theme";

/*
 * Desktops you loved: the 3 themes you applied before the one on screen, and the look you had before QloudUI.
 * In the app a switch applies at once; on the website it downloads that theme's Windows file again, like Apply to my PC.
 */
const when = (at: number) => new Date(at).toLocaleString(undefined, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function PastPage() {
  const app = isTauri(), past = usePast(), urls = usePictures((s) => s.urls);
  const [said, setSaid] = useState({ text: "", n: 0 }), [busy, setBusy] = useState(false), [own, setOwn] = useState(false);
  const status = useRef<HTMLParagraphElement>(null), now = onScreen(past);
  useEffect(() => { if (app) hasOldLook().then(setOwn); }, [app, now]);
  const act = async (fn: () => Promise<string>) => {
    setBusy(true);
    let text: string;
    try { text = await fn(); } catch (e) { text = `That didn't work: ${String(e)}. Nothing on your desktop changed.`; } finally { setBusy(false); }
    setSaid((x) => ({ text, n: x.n + 1 }));
    status.current?.focus(); // the row you pressed moves or goes, so focus lands on what happened instead of the page's start
  };
  const back = (t: Theme) => act(async () => (app ? applyHere(t) : (await handToWindows(t)).text));
  const list = earlier(past);
  const m = byId("past")!;
  const row = (key: string, icon: ReactNode, name: string, note: string, offer: ReactNode) => (
    <li key={key} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
      <span className="grid h-10 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold text-ink">{name}</span><span className="block text-[12px] text-ink-3">{note}</span></span>
      {offer}
    </li>
  );
  const pic = (t: Theme) => {
    const a = t.assets.find((x) => x.id === t.displays[0].wallpaper.asset), u = a && pictureUrl(a, urls, true);
    return u ? <img src={u} alt="" className="size-full object-cover" /> : <Image size={16} aria-hidden className="text-ink-3" />;
  };
  const button = (label: string, go: () => void) => (
    <button type="button" className="btn btn-secondary btn-sm shrink-0" disabled={busy} aria-label={label} onClick={go}><Undo2 size={14} aria-hidden /> Switch back</button>
  );
  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div className="max-w-3xl px-8 py-6">
        {!past.items.length ? (
          <p className="text-[13px] text-ink-2">Nothing applied yet. Themes you put on your desktop from <Link to="/apply" className="text-accent underline">Apply to my PC</Link> show up here.</p>
        ) : (
          <>
            <p className="text-[13px] text-ink-2">{now ? `On your desktop now: ${now.theme.metadata.name}.` : "Your own look is on your desktop now."}</p>
            <ul className="mt-3 rounded-xl border border-line bg-surface px-3 shadow-[var(--edge)]">
              {list.map((a) => row(String(a.at), pic(a.theme), a.theme.metadata.name, `Applied ${when(a.at)}`, button(`Switch back to ${a.theme.metadata.name}`, () => back(a.theme))))}
              {now && row("own", <MonitorCog size={16} aria-hidden className="text-ink-2" />, "Your own look",
                app ? (own ? "The wallpaper, light or dark, accent and lock screen you had before QloudUI." : "Your look from before QloudUI wasn't saved on this computer.")
                  : "Windows keeps it in Settings, then Personalisation, then Themes. Pick it there.",
                app && own ? button("Switch back to your own look", () => act(restoreHere)) : null)}
            </ul>
          </>
        )}
        <p ref={status} tabIndex={-1} role="status" className={`text-[13px] text-ink outline-none [overflow-wrap:anywhere] ${said.text ? "mt-3" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
      </div>
    </>
  );
}
