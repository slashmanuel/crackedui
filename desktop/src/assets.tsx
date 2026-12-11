import { useEffect, useRef, useState, type DragEvent } from "react";
import { Check, ImagePlus, Trash2, Undo2 } from "lucide-react";
import { byId } from "./modules";
import { Empty, Header } from "./pages";
import { useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { assetOf, BUILT_IN, MAX_BYTES, setWallpaperTo, shippedSrcSet, shippedWall, usePictures, type Picture } from "./pictures";
import type { Theme } from "./schema/theme";
import { combo } from "./keys";

/*
 * Assets: your own pictures, and the ones that ship with the app. Add by choosing or dropping files, use one as the
 * wallpaper of the theme you're working on, delete with Undo. A deleted picture leaves its themes pointing at it, so
 * Undo brings everything back as it was; until then they show their background colour.
 */
type Asset = Theme["assets"][number];
const size = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
const wallSha = (t: Theme) => t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)?.sha256;
const btn = "btn btn-secondary btn-sm aria-disabled:cursor-default aria-disabled:border-transparent aria-disabled:bg-transparent aria-disabled:text-ok aria-disabled:opacity-100";

// how wide a tile is: one column on a narrow window, then two, three and four (the grid below), less the sidebar
const TILE_SIZES = "(min-width: 1500px) 25vw, (min-width: 1150px) 33vw, (min-width: 800px) 50vw, 100vw";
function Tile({ name, url, srcSet, current, meta, warn, onUse, onDelete }: { name: string; url?: string; srcSet?: string; current: boolean; meta?: string; warn?: string; onUse: () => void; onDelete?: () => void }) {
  return (
    <li className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--edge)]">
      <div className="relative aspect-video bg-surface-2">
        {url && <img src={url} srcSet={srcSet} sizes={srcSet && TILE_SIZES} alt="" className="size-full object-cover" />}
        {current && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[12px] font-medium text-white backdrop-blur"><Check size={12} aria-hidden /> Wallpaper now</span>}
      </div>
      <div className="space-y-2 p-3">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-medium text-ink" title={name}>{name}</h3>
          {meta && <p className="text-[12px] text-ink-3">{meta}</p>}
          {warn && <p className="text-[12px] text-warn">{warn}</p>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { if (!current) onUse(); }} aria-disabled={current} aria-label={current ? `${name} is the wallpaper now` : `Use ${name} as wallpaper`} className={btn}>
            {current ? <><Check size={13} aria-hidden /> In use</> : "Use as wallpaper"}
          </button>
          {onDelete && <button onClick={onDelete} aria-label={`Remove ${name}`} title="Remove" className="ml-auto grid size-7 place-items-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-warn"><Trash2 size={14} aria-hidden /></button>}
        </div>
      </div>
    </li>
  );
}

export function AssetsPage() {
  const m = byId("assets")!;
  const { items, urls, ready, persistent } = usePictures(), draft = useDraft((s) => s.draft), edit = useDraft((s) => s.edit), lib = useLibrary((s) => s.items);
  const [msg, setMsg] = useState<{ lines: string[]; n: number; undo?: { name: string; run: () => void } }>({ lines: [], n: 0 });
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null), undoBtn = useRef<HTMLButtonElement>(null), heading = useRef<HTMLHeadingElement>(null);
  // a new message keeps the last delete's Undo unless it replaces it, so adding a file doesn't lose a way back
  const say = (lines: string[], undo: { name: string; run: () => void } | null = null) => setMsg((x) => ({ lines, n: x.n + 1, undo: undo ?? x.undo }));
  useEffect(() => { if (msg.undo) undoBtn.current?.focus(); }, [msg.undo]); // only when a delete offers it, not on every message
  const cur = wallSha(draft);

  const add = async (files: File[]) => {
    if (!files.length) return;
    const r = await usePictures.getState().add(files);
    say(r.lines);
  };
  const use = (a: Asset, name: string) => { edit((d) => setWallpaperTo(d, a)); say([`${name} is the wallpaper of ${draft.metadata.name} now. Undo (${combo("Ctrl", "Z")}) takes it back.`]); };
  const remove = async (p: Picture) => {
    const users = [...(cur === p.sha256 ? ["the theme you're working on"] : []), ...lib.filter((s) => wallSha(s.theme) === p.sha256 && s.id !== draft.metadata.id).map((s) => s.theme.metadata.name)];
    const gone = await usePictures.getState().remove(p.sha256);
    if (!gone) return say([`${p.name} couldn't be deleted.`]);
    const now = useDraft.getState().draft, lockUser = now.assets.find((a) => a.id === now.system?.lockScreen)?.sha256 === p.sha256;
    const also = (users.length ? ` ${users.join(" and ")} used it, so ${users.length === 1 ? "it shows its" : "they show their"} background colour instead.` : "")
      + (lockUser ? " The theme you're working on used it as its lock screen picture. Pick another on Windows look." : "");
    say([`Removed ${p.name}.${also} You can undo this until you leave this page.`], { name: p.name, run: async () => {
      const ok = await usePictures.getState().putBack(gone);
      setMsg((x) => ({ lines: [ok ? `${p.name} is back.` : `${p.name} couldn't be put back. This computer's storage for the app may be full.`], n: x.n + 1 }));
      heading.current?.focus();
    } });
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); };

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">Your own pictures, and the ones that come with the app. Pick one as your wallpaper.</p></Header>
      <div className="@container relative space-y-6 px-8 py-6"
        onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={drop}>
        {over && <div aria-hidden className="pointer-events-none absolute inset-3 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-accent-fill bg-bg/70 text-[15px] font-medium text-ink backdrop-blur-sm">Drop to add to your pictures</div>}

        <section aria-labelledby="mine" className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="mine" ref={heading} tabIndex={-1} className="text-[15px] font-semibold text-ink outline-none">Your pictures{items.length ? ` (${items.length})` : ""}</h2>
            {items.length > 0 && <button onClick={() => file.current?.click()} className="ml-auto btn btn-secondary"><ImagePlus size={14} aria-hidden /> Add pictures</button>}
            <input ref={file} type="file" multiple hidden accept="image/jpeg,image/png,image/webp" aria-label="Pictures to add" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </div>

          <div role="status" aria-live="polite" className={`flex items-start gap-3 text-[13px] text-ink-2 ${msg.lines.length ? "" : "sr-only"}`}>
            <div key={msg.n} className="space-y-1">{msg.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
            {msg.undo && <button ref={undoBtn} onClick={() => { const u = msg.undo!; setMsg((x) => ({ ...x, undo: undefined })); u.run(); }} className="-my-1 inline-flex shrink-0 items-center gap-1 py-1 text-accent hover:underline"><Undo2 size={14} aria-hidden /> Bring back {msg.undo.name}</button>}
          </div>

          {items.length
            ? <ul className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
                {items.map((p) => (
                  <Tile key={p.sha256} name={p.name} url={urls[p.sha256]} current={cur === p.sha256}
                    meta={[p.width ? `${p.width} × ${p.height}` : "", size(p.bytes)].filter(Boolean).join(", ")}
                    warn={p.width && p.width < 1920 ? "Narrower than a 1080p screen, so it may look soft" : undefined}
                    onUse={() => use(assetOf(p), p.name)} onDelete={() => remove(p)} />
                ))}
              </ul>
            : <Empty icon={ImagePlus} title="No pictures of your own yet"
                action={<button onClick={() => file.current?.click()} disabled={!ready} className="btn btn-secondary"><ImagePlus size={14} aria-hidden /> {ready ? "Add your own pictures" : "Opening your pictures…"}</button>}>
                Choose files, or drop them anywhere on this page. JPEG, PNG or WebP, up to {MAX_BYTES / 1_000_000} MB each.
              </Empty>}
          {persistent
            ? <p className="text-[12px] text-ink-3">Pictures stay on this computer. Exporting a theme from Themes carries its picture along, so whoever you send it to sees it too.</p>
            : <p className="text-[12px] text-warn">This computer won't let the app store pictures, so the ones you add last until you close the app.</p>}
        </section>

        <section aria-labelledby="built-in" className="space-y-3">
          <h2 id="built-in" className="text-[15px] font-semibold text-ink">Comes with the app</h2>
          <ul className="grid gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {BUILT_IN.map((p) => <Tile key={p.asset.sha256} name={p.name} url={shippedWall(p.asset.file)} srcSet={shippedSrcSet(p.asset.file)} current={cur === p.asset.sha256} meta={size(p.asset.bytes)} onUse={() => use(p.asset, p.name)} />)}
          </ul>
        </section>
      </div>
    </>
  );
}
