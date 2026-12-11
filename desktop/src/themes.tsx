import { useEffect, useRef, useState, type DragEvent } from "react";
import { Copy, Download, FileUp, History, Pencil, Trash2, Undo2 } from "lucide-react";
import { Link } from "react-router";
import { byId } from "./modules";
import { Header } from "./pages";
import { Preview } from "./preview";
import { WhatsInside } from "./whats-inside";
import { templateById, useDraft } from "./theme-state";
import { useLibrary, type Saved, type Version } from "./library";
import { exportTheme } from "./bundle";
import { ImportSheet } from "./import-sheet";
import { changes } from "./compare";
import { SaveTheme, useSavedState } from "./save-theme";
import type { Theme } from "./schema/theme";
import { combo } from "./keys";
import { madeFor } from "./computer";
import { nameChange } from "./change-words";

/*
 * Themes: the library of themes you saved. Open one to work on it, keep earlier versions, share it as a file.
 * Deleting has an Undo instead of an "are you sure?" box; importing checks the file like any file from a stranger.
 */
const ago = (t: number) => {
  const s = (t - Date.now()) / 1000, f = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, n] of [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]] as const)
    if (Math.abs(s) >= n) return f.format(Math.round(s / n), unit);
  return "just now";
};

type Say = (text: string, undo?: () => void) => void;

/** One earlier version: what's different in the newest one, and a way back to it. */
function VersionRow({ v, newest, open }: { v: Version; newest: Theme; open: () => void }) {
  const [shown, setShown] = useState(false), n = v.theme.metadata.version, list = shown ? changes(v.theme, newest) : [];
  return (
    <li className="rounded-md px-2 py-1 text-[12px] text-ink-2 hover:bg-surface-2">
      <div className="flex items-center justify-between gap-2">
        <span>Version {n}, {ago(v.savedAt)}</span>
        <span className="-my-1 flex items-center gap-1">
          <button onClick={() => setShown(!shown)} aria-expanded={shown} aria-controls={shown ? `changes-${v.savedAt}` : undefined} aria-label={`Changes since version ${n}`} className="rounded px-1.5 py-1 text-ink-2 hover:text-ink hover:underline">Show changes</button>
          <button onClick={open} aria-label={`Open version ${n} of ${newest.metadata.name}`} className="rounded px-1.5 py-1 text-accent hover:underline">Open this version</button>
        </span>
      </div>
      {shown && (
        <div id={`changes-${v.savedAt}`} className="mt-1 mb-1.5 border-l-2 border-line pl-2.5">
          <p className="text-ink-3">From version {n} to {newest.metadata.version}, the newest:</p>
          {list.length
            ? <ul className="mt-0.5 space-y-0.5 text-ink">{list.map((c, i) => <li key={i}>{c}</li>)}</ul>
            : <p className="text-ink">Nothing but the version number.</p>}
        </div>
      )}
    </li>
  );
}

function Card({ s, current, say }: { s: Saved; current: boolean; say: Say }) {
  const lib = useLibrary(), open = useDraft((d) => d.open);
  const closed = useRef(true); // a rename ends once: Enter, Escape or leaving the field, whichever comes first
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(s.theme.metadata.name);
  const [versions, setVersions] = useState(false), [peek, setPeek] = useState(false);
  const field = useRef<HTMLInputElement>(null), more = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (renaming) { closed.current = false; field.current?.select(); } }, [renaming]);
  const finish = (keep: boolean) => {
    if (closed.current) return;
    closed.current = true;
    setRenaming(false);
    if (keep && name.trim() && name.trim() !== s.theme.metadata.name) {
      const r = lib.rename(s.id, name); say(r.say);
      // the draft and its undo steps take the new name too, so it still counts as saved and undo can't bring the old name back
      if (r.ok) useDraft.getState().relabel(s.id, useLibrary.getState().items.find((x) => x.id === s.id)!.theme.metadata.name);
      else setName(s.theme.metadata.name);
    } else setName(s.theme.metadata.name);
    setTimeout(() => more.current?.focus());
  };
  const work = (theme = s.theme, what = s.theme.metadata.name) => { open(s.baseId, theme); say(`Now working on ${what}. Undo (${combo("Ctrl", "Z")}) brings back what you had.`); };
  const icon = "grid size-8 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink";

  return (
    <li className="rounded-xl border border-line bg-surface p-3 shadow-[var(--edge)]">
      <Preview t={s.theme} />
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {renaming
            ? <input ref={field} aria-label={`New name for ${s.theme.metadata.name}`} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => finish(true)}
                onKeyDown={(e) => { if (e.key === "Enter") finish(true); if (e.key === "Escape") { e.stopPropagation(); finish(false); } }}
                className="w-full rounded-md border border-control bg-bg px-2 py-0.5 text-[14px] font-semibold text-ink outline-none focus:border-accent" />
            : <h3 className="truncate text-[14px] font-semibold text-ink">{s.theme.metadata.name}</h3>}
          <p className="text-[12px] text-ink-3">Version {s.theme.metadata.version}, saved {ago(s.savedAt)}. {madeFor(s.theme.compatibility.platforms)}.</p>
        </div>
        {current
          ? <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[12px] font-medium text-ink-2">Working on it</span>
          : <button onClick={() => work()} aria-label={`Open ${s.theme.metadata.name}`} className="shrink-0 btn btn-secondary btn-sm">Open</button>}
      </div>
      <div className="mt-2 flex items-center gap-0.5 border-t border-line pt-2">
        <button ref={more} onClick={() => setRenaming(true)} aria-label={`Rename ${s.theme.metadata.name}`} title="Rename" className={icon}><Pencil size={15} aria-hidden /></button>
        <button onClick={() => say(lib.duplicate(s.id).say)} aria-label={`Duplicate ${s.theme.metadata.name}`} title="Duplicate" className={icon}><Copy size={15} aria-hidden /></button>
        <button onClick={() => { exportTheme(s.theme).then(say, () => say("The theme couldn't be exported. Try again.")); }} aria-label={`Export ${s.theme.metadata.name} as a file`} title="Export as a file" className={icon}><Download size={15} aria-hidden /></button>
        <button onClick={() => { const r = lib.remove(s.id); if (r) say(`Removed ${s.theme.metadata.name}.`, () => { if (!lib.putBack(r)) say("It couldn't be brought back: this computer's storage for the app is full."); }); }} aria-label={`Remove ${s.theme.metadata.name}`} title="Remove" className={icon}><Trash2 size={15} aria-hidden /></button>
        <button onClick={() => setPeek(!peek)} aria-expanded={peek} aria-label={`What's inside ${s.theme.metadata.name}`} className="ml-auto whitespace-nowrap rounded-md px-2 py-1 text-[12px] text-ink-2 hover:bg-surface-2 hover:text-ink">What's inside</button>
        {s.versions.length > 0 && (
          <button onClick={() => setVersions(!versions)} aria-expanded={versions} className="inline-flex whitespace-nowrap items-center gap-1 rounded-md px-2 py-1 text-[12px] text-ink-2 hover:bg-surface-2 hover:text-ink">
            <History size={14} aria-hidden /> {s.versions.length} earlier
          </button>
        )}
      </div>
      {peek && <div className="mt-2 border-t border-line pt-3"><WhatsInside t={s.theme} id={`inside-${s.id}`} /></div>}
      {versions && (
        <ol aria-label={`Earlier versions of ${s.theme.metadata.name}`} className="mt-1 space-y-0.5">
          {s.versions.map((v, i) => <VersionRow key={`${v.savedAt}-${i}`} v={v} newest={s.theme} open={() => work(v.theme, `version ${v.theme.metadata.version} of ${s.theme.metadata.name}`)} />)}
          <li className="px-2 pt-1 text-[12px] text-ink-3">Opening a version doesn't change the library. Save it to make it the newest.</li>
        </ol>
      )}
    </li>
  );
}

/** Whether the theme file lists the Mac as well as Windows. Listing it makes the file theme format 5, which older builds can't open. */
function MacToo({ t }: { t: Theme }) {
  const edit = useDraft((d) => d.edit), on = t.compatibility.platforms.includes("macos");
  const flip = (to: boolean) => edit((d) => {
    const before = structuredClone(d);
    d.compatibility.platforms = to ? [...new Set([...d.compatibility.platforms, "windows", "macos"] as const)] : ["windows"];
    nameChange(before, d, to ? "Marked the theme as made for a Mac too" : "Marked the theme as made for Windows only");
  });
  return (
    <div className="mt-2">
      <label className="flex items-center gap-2 text-[13px] text-ink">
        <input type="checkbox" checked={on} onChange={(e) => flip(e.target.checked)} aria-describedby="mac-too-why" className="size-4 accent-[var(--accent)]" />
        Made for a Mac too
      </label>
      <p id="mac-too-why" className="mt-0.5 text-[12px] text-ink-3">The file says so to anyone who opens it. Versions of CrackedUI older than this one can't open a theme marked this way.</p>
    </div>
  );
}

export function ThemesPage() {
  const m = byId("themes")!;
  const items = useLibrary((l) => l.items);
  const { draft, baseId, item, clean } = useSavedState();
  const [msg, setMsg] = useState<{ lines: string[]; undo?: () => void; n: number }>({ lines: [], n: 0 });
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null), undoBtn = useRef<HTMLButtonElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const say: Say = (text, undo) => setMsg((p) => ({ lines: [text], undo, n: p.n + 1 }));
  useEffect(() => { if (msg.undo) undoBtn.current?.focus(); }, [msg]);
  // the first save or import swaps the empty panel for the library, taking the focused button with it: focus goes to the library's heading
  const had = useRef(items.length);
  useEffect(() => { if (!had.current && items.length && (!document.activeElement || document.activeElement === document.body)) heading.current?.focus(); had.current = items.length; }, [items.length]); // the deleted card is gone: its Undo is where focus goes
  // each file is opened and checked, then shown in the review sheet; nothing is kept until Keep (import-sheet.tsx)
  const [queue, setQueue] = useState<File[] | null>(null), back = useRef<HTMLElement | null>(null);
  const take = (files: FileList | null) => {
    const all = Array.from(files ?? []);
    if (file.current) file.current.value = "";
    if (!all.length || queue) return; // the sheet is open: it takes no more until it's done
    const a = document.activeElement as HTMLElement | null;
    back.current = a && a !== document.body ? a : null; // a drop leaves nothing focused: the library heading takes focus after
    over10.current = all.length > 10 ? `${all.length - 10} more file${all.length === 11 ? " was" : "s were"} left alone. Open up to 10 at a time.` : "";
    setQueue(all.slice(0, 10));
  };
  const over10 = useRef("");
  const reviewed = (lines: string[]) => {
    setQueue(null);
    setMsg((p) => ({ lines: over10.current ? [...lines, over10.current] : lines, n: p.n + 1 }));
    requestAnimationFrame(() => (back.current?.isConnected ? back.current : heading.current)?.focus());
  };
  const drop = { onDragOver: (e: DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); if (!queue) setOver(true); } }, onDragLeave: () => setOver(false), onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); } };

  return (
    <div {...drop} className={`min-h-full ${over ? "outline-2 -outline-offset-8 outline-dashed outline-accent-fill" : ""}`}>{/* a file dropped anywhere on the page, title included */}
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div className="@container space-y-5 px-8 py-6">
        {items.length ? <>
        <section aria-label="The theme you're working on" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-surface p-4 shadow-[var(--edge)]">
          <div className="w-full shrink-0 @sm:w-32"><Preview t={draft} /></div>
          <div className="min-w-[10rem] flex-1">{/* the save button wraps under the text before the text gets squeezed */}
            <p className="text-[12px] text-ink-3">Working on</p>
            <p className="text-[15px] font-semibold text-ink [overflow-wrap:anywhere]">{draft.metadata.name}</p>
            <p className="text-[12px] text-ink-2">{!item ? `Not in your library yet. Started from ${templateById(baseId).metadata.name}.` : clean ? "Saved, no changes since." : "Changed since the last save."}</p>
            <MacToo t={draft} />
          </div>
          <SaveTheme onSaid={say} />
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <h2 ref={heading} tabIndex={-1} className="text-[15px] font-semibold text-ink outline-none">Your library</h2>
          <span className="text-[12px] text-ink-3">{items.length} of 50</span>
          <button onClick={() => file.current?.click()} aria-label="Import a theme file" className="ml-auto btn btn-secondary"><FileUp size={14} aria-hidden /><span>Import<span className="hidden @md:inline"> a theme file</span></span></button>
        </div>
        </> : <section aria-labelledby="lib-h" className="grid items-center gap-6 rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)] @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @3xl:p-6">
          {/* the slot the first save fills: the real theme you're working on, marked as not kept yet */}
          <div className="relative mx-auto w-full max-w-[440px] rounded-[14px] border border-dashed border-control p-2 @3xl:max-w-none">{/* stacked, the slot stays small enough that Save is in view */}
            <span className="absolute left-4 top-4 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[12px] font-medium text-white backdrop-blur-sm">Not saved yet</span>
            <Preview t={draft} />
          </div>
          <div className="min-w-0">
            <h2 id="lib-h" ref={heading} tabIndex={-1} className="font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink outline-none">Start your library</h2>
            <p className="mt-2 max-w-[46ch] text-[14px] text-ink-2">Save <span className="font-medium text-ink [overflow-wrap:anywhere]">{draft.metadata.name}</span> and it stays here exactly as it is now, while you go on changing it.</p>
            <ul className="mt-4 space-y-2 text-[13px] text-ink-2">
              <li className="flex gap-2.5"><History size={15} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />Each save keeps the ten before it, so you can go back.</li>
              <li className="flex gap-2.5"><Download size={15} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />Export any saved theme as a file to share it.</li>
              <li className="flex gap-2.5"><FileUp size={15} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />Got a file from someone? Drop it anywhere on this page.</li>
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <SaveTheme onSaid={say} primary />
              <button onClick={() => file.current?.click()} className="btn btn-secondary"><FileUp size={14} aria-hidden /> Import a theme file</button>
            </div>
            <p className="mt-3 text-[12px] text-ink-3">Want a different start? <Link to="/dashboard" className="text-accent underline-offset-2 hover:underline">Pick a template</Link> first.</p>
          </div>
        </section>}
        <input ref={file} type="file" accept=".json,.crackedui,application/json" multiple hidden onChange={(e) => take(e.target.files)} aria-label="Theme file to import" />

        <div role="status" aria-live="polite" className={`flex items-start gap-3 text-[13px] text-ink-2 ${msg.lines.length ? "" : "sr-only"}`}>
          <div key={msg.n} className="space-y-1">{msg.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
          {msg.undo && <button ref={undoBtn} onClick={() => { const u = msg.undo!; say("Brought back."); u(); requestAnimationFrame(() => heading.current?.focus()); }} className="-my-1 inline-flex shrink-0 items-center gap-1 py-1 text-accent hover:underline"><Undo2 size={14} aria-hidden /> Undo</button>}
        </div>

        {queue && <ImportSheet files={queue} onDone={reviewed} />}
        {!!items.length && <ul className="grid items-start gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">{items.map((s) => <Card key={s.id} s={s} current={s.id === draft.metadata.id} say={say} />)}</ul>}
      </div>
    </div>
  );
}
