import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Shuffle } from "lucide-react";
import { useNavigate } from "react-router";
import { FOLLOW, mix, readable, startPicks, surprise, tidy, type Part, type Picks } from "./mix";
import { screenPixels } from "./dock-fit";
import { byId } from "./modules";
import { Header } from "./pages";
import { pictureUrl, usePictures, useWallUrl } from "./pictures";
import { FONT, Preview, Stage, Switch } from "./preview";
import { FONT_NAME } from "./look-check";
import { TEMPLATES, type Theme, type UiFont } from "./schema/theme";
import { useDraft } from "./theme-state";

/* Mix and match: pick where each part of the desktop comes from, watch it in the preview, then use the mix as your theme. */
const fontOf = (t: Theme) => t.designTokens.typography.ui as UiFont;
// one choice per font, so three templates on Segoe UI don't show up as three identical buttons
const FONTS = TEMPLATES.filter((t, i) => TEMPLATES.findIndex((x) => fontOf(x) === fontOf(t)) === i);

export function MixPage() {
  const m = byId("mix")!, urls = usePictures((s) => s.urls), go = useNavigate();
  const [p, setP] = useState<Picks>(() => startPicks(useDraft.getState().baseId));
  const raw = useMemo(() => mix(p), [p]), url = useWallUrl(raw), bg = raw.designTokens.color.background;
  // the wallpaper's pixels, read again only when the picture or the colour behind it changes
  const key = `${url}|${bg}`, [read, setRead] = useState<{ key: string; px: ImageData | null }>(), [keep, setKeep] = useState(true);
  useEffect(() => { let live = true; const got = (px: ImageData | null) => live && setRead({ key, px }); screenPixels(raw, url).then(got, () => got(null)); return () => { live = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- key holds all the pixels depend on
  const px = read?.key === key ? read.px : undefined; // undefined while this wallpaper is still being read
  const { t, fixed, left } = useMemo(() => (keep && px ? readable(raw, px) : { t: raw, fixed: [], left: [] }), [raw, px, keep]);
  const reading = keep && px === undefined; // Use waits for the check, so what you use is what the line below the preview describes
  const set = (k: Part, id: string) => setP((x) => tidy({ ...x, [k]: id }));
  // its own id, so two mixes saved one after the other stay two themes
  const use = () => { useDraft.getState().open(p.wallpaper, { ...t, metadata: { ...t.metadata, id: `my-mix-${Date.now().toString(36)}` } }); go("/apply"); };

  const row = (k: Part, label: string, choices: { id: string; name: string; look: ReactNode }[]) => (
    <div>
      <p id={`mix-${k}-h`} className="mb-2 text-[13px] font-semibold text-ink">{label}</p>
      <div role="radiogroup" aria-labelledby={`mix-${k}-h`} className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <label key={c.id} className="cursor-pointer">
            <input type="radio" name={`mix-${k}`} value={c.id} checked={p[k] === c.id} onChange={() => set(k, c.id)} aria-label={c.name} className="peer sr-only" />
            <span className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink-2 transition-colors hover:border-ink-3 peer-checked:border-accent peer-checked:text-ink peer-checked:shadow-[0_0_0_1px_var(--color-accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              {c.look}{c.name}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
  const thumb = (x: Theme) => { const a = x.assets.find((y) => y.id === x.displays[0].wallpaper.asset), u = a && pictureUrl(a, urls, true);
    return <span className="h-6 w-9 overflow-hidden rounded border border-line bg-surface-2">{u && <img src={u} alt="" className="size-full object-cover" />}</span>; };
  const dots = (x: Theme) => (
    <span className="flex -space-x-1" aria-hidden>{["background", "surface", "accent", "text"].map((k) => <span key={k} className="size-3.5 rounded-full border border-line" style={{ background: x.designTokens.color[k] }} />)}</span>
  );
  const named = (look: (x: Theme) => ReactNode) => TEMPLATES.map((x) => ({ id: x.metadata.id, name: x.metadata.name, look: look(x) }));

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div className="@container px-8 py-6"><div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-3 @3xl:sticky @3xl:top-6 @3xl:self-start">
          <Stage><Preview t={t} /></Stage>
          <p className="text-[12px] text-ink-3">{t.metadata.description}</p>
          <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-surface px-3 py-2.5">
            <span className="text-[13px]"><span className="block font-semibold text-ink">Keep everything readable</span>
              <span role="status" className="block text-[12px] text-ink-3">{!keep ? "Off: the parts keep the colours they came with." : px === undefined ? "Reading the wallpaper…" : px === null ? "This wallpaper can't be read here, so nothing was checked." : [fixed.length ? `${fixed.join(". ")}, measured on this wallpaper.` : "", left.join(" ")].filter(Boolean).join(" ") || "Checked on this wallpaper. Everything reads well."}</span></span>
            <Switch label="Keep everything readable" checked={keep} onChange={setKeep} />
          </div>
        </div>
        <div className="space-y-5">
          {row("wallpaper", "Wallpaper", named(thumb))}
          {row("colours", "Colours", [{ id: FOLLOW, name: "Match the wallpaper", look: null }, ...named(dots)])}
          {row("font", "Font", FONTS.map((x) => ({ id: x.metadata.id, name: FONT_NAME[fontOf(x)], look: <span aria-hidden style={{ fontFamily: FONT[fontOf(x)] }} className="text-[14px] text-ink">Aa</span> })))}
          {row("dock", "Dock", named(() => null))}
          {row("clock", "Clock", named(() => null))}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <button type="button" className="btn btn-primary" disabled={reading} onClick={use}><Check size={14} aria-hidden /> Use this mix</button>
            <button type="button" className="btn btn-secondary" onClick={() => setP((x) => surprise(x))}><Shuffle size={14} aria-hidden /> Surprise me</button>
          </div>
          <p className="text-[12px] text-ink-3">Use this mix makes it the theme you're working on. Undo brings back the one before.</p>
        </div>
      </div></div>
    </>
  );
}
