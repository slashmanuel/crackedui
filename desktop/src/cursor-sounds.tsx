import { useEffect, useRef, useState, type DragEvent } from "react";
import { AudioLines, Ban, CircleHelp, Crosshair, FilePlus2, Hourglass, LoaderCircle, MousePointer2, Move, MoveDiagonal, MoveDiagonal2, MoveHorizontal, MoveVertical, Play, Pointer, TextCursor, Trash2, Undo2 } from "lucide-react";
import { byId } from "./modules";
import { Empty, Header } from "./pages";
import { EditBar } from "./edit-bar";
import { useDraft } from "./theme-state";
import { assign, MAX, size, useFiles, type FileKind, type Kept } from "./files";
import { CURSOR_ROLES, SOUND_EVENTS, type Theme } from "./schema/theme";
import { useOs } from "./computer";
import { applyCrackedUISet, drawShape, FINISHES, type Finish } from "./crackedui-cursors";
import { Segmented } from "./preview";

/*
 * Cursor and Sounds: bring in your own .cur, .ani or .wav files, then give each pointer shape or moment one of them.
 * The theme names only the files it uses; leaving a slot on the default takes it out, and a theme with none stays format 1.
 */
// icon (and a small badge for arrow-plus-something shapes): a plain drawing of the shape while the slot keeps the default
type Slot = { id: string; label: string; hint: string; css?: string; icon?: typeof Play; badge?: typeof Play };
export const ROLES: Slot[] = ([
  ["arrow", "Normal select", "default", MousePointer2], ["help", "Help select", "help", MousePointer2, CircleHelp],
  ["working", "Working in background", "progress", MousePointer2, LoaderCircle], ["busy", "Busy", "wait", Hourglass],
  ["precision", "Precision select", "crosshair", Crosshair], ["text", "Text select", "text", TextCursor], ["unavailable", "Unavailable", "not-allowed", Ban],
  ["resize-vertical", "Vertical resize", "ns-resize", MoveVertical], ["resize-horizontal", "Horizontal resize", "ew-resize", MoveHorizontal],
  ["resize-diagonal-1", "Diagonal resize 1", "nwse-resize", MoveDiagonal2], ["resize-diagonal-2", "Diagonal resize 2", "nesw-resize", MoveDiagonal],
  ["move", "Move", "move", Move], ["link", "Link select", "pointer", Pointer],
] as const).map(([id, label, css, icon, badge]) => ({ id, label, hint: "", css, icon, badge }));
export const EVENTS: Slot[] = [
  { id: "click", label: "Click", hint: "Pressing something on the dock, taskbar or launcher" },
  { id: "open", label: "A panel opens", hint: "Start, quick settings or the launcher" },
  { id: "close", label: "A panel closes", hint: "Any of those closing again" },
  { id: "notify", label: "Notification", hint: "When the app has something to tell you" },
];
// each shape's name where it's set: the Windows registry name a cursor pack's install file uses, and the closest Mac cursor (null: a Mac has none)
const PLATFORM: Record<string, [string, string | null]> = {
  arrow: ["Arrow", "Arrow"], help: ["Help", null], working: ["AppStarting", null], busy: ["Wait", "Spinning wait cursor, drawn by macOS"],
  precision: ["Crosshair", "Crosshair"], text: ["IBeam", "I-beam"], unavailable: ["No", "Operation not allowed"],
  "resize-vertical": ["SizeNS", "Resize up and down"], "resize-horizontal": ["SizeWE", "Resize left and right"],
  "resize-diagonal-1": ["SizeNWSE", "Window corner resize"], "resize-diagonal-2": ["SizeNESW", "Window corner resize"], move: ["SizeAll", "Open hand"], link: ["Hand", "Pointing hand"],
};
const PREVIEW = ["arrow", "link", "text", "busy", "move"] as const;
const FINISH_KEY = "crackedui.cursor-finish";
// both lists must cover every slot the theme format has
if (ROLES.length !== CURSOR_ROLES.length || CURSOR_ROLES.some((r) => !PLATFORM[r]) || EVENTS.length !== SOUND_EVENTS.length) throw new Error("cursor roles or sound events out of step with the schema");

const field = "rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink";
const play = (url?: string) => url ? new Audio(url).play().then(() => true, () => false) : Promise.resolve(false);

function FilesPage({ kind }: { kind: FileKind }) {
  const cursor = kind === "cursor", m = byId(cursor ? "cursor" : "sounds")!, group = cursor ? "cursor" : "sounds", slots = cursor ? ROLES : EVENTS;
  const { items, urls, ready, persistent } = useFiles(), draft = useDraft((s) => s.draft), edit = useDraft((s) => s.edit);
  const mine = items.filter((f) => f.kind === kind), chosen = (draft[group] ?? {}) as Record<string, string | undefined>;
  const mac = useOs() === "mac", own = mac ? "the Mac's own cursor" : "Windows' own cursor"; // worded for the computer picked on the Dashboard
  const byAsset = (id?: string) => { const a = id && draft.assets.find((x) => x.id === id); return a ? mine.find((f) => f.sha256 === a.sha256) : undefined; };
  const [msg, setMsg] = useState<{ lines: string[]; n: number; undo?: { name: string; run: () => void } }>({ lines: [], n: 0 });
  const [over, setOver] = useState(false);
  const [finish, setFinish] = useState<Finish>(() => { try { const f = localStorage.getItem(FINISH_KEY); return FINISHES.some((x) => x.v === f) ? (f as Finish) : "frost"; } catch { return "frost"; } });
  const choose = (f: Finish) => { setFinish(f); try { localStorage.setItem(FINISH_KEY, f); } catch { /* blocked storage: kept for this visit */ } };
  const accent = draft.designTokens.color.accent;
  const input = useRef<HTMLInputElement>(null), undoBtn = useRef<HTMLButtonElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const say = (lines: string[], undo?: { name: string; run: () => void }) => setMsg((x) => ({ lines, n: x.n + 1, undo: undo ?? x.undo }));
  useEffect(() => { if (msg.undo) undoBtn.current?.focus(); }, [msg.undo]);

  const add = async (files: File[]) => { if (files.length) say(await useFiles.getState().add(files, kind)); };
  const pick = (slot: Slot, sha: string) => edit((d: Theme) => assign(d, group, slot.id, mine.find((f) => f.sha256 === sha) ?? null));
  const remove = async (f: Kept) => {
    const gone = await useFiles.getState().remove(f.sha256);
    if (!gone) return say([`${f.name} couldn't be deleted.`]);
    const used = slots.some((s) => byAsset(chosen[s.id])?.sha256 === f.sha256);
    say([`Deleted ${f.name}.${used ? ` The theme still names it, so ${cursor ? own : "no sound"} is used there until it's back.` : ""}`], {
      name: f.name, run: async () => { say([(await useFiles.getState().putBack(gone)) ? `${f.name} is back.` : `${f.name} couldn't be put back.`]); heading.current?.focus(); },
    });
  };

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{cursor
        ? mac ? "Bring in .cur and .ani files, then choose which pointer shape each one replaces. macOS has no supported way to change the system cursor, so on a Mac they show in the preview only."
          : "Bring in .cur and .ani files, then choose which pointer shape each one replaces. Shapes left on the default keep Windows' own cursor."
        : `Bring in WAV files, then choose the moment each one is for. They're for the app's own dock, taskbar, launcher and panels. ${mac ? "The Mac's" : "Windows'"} system sounds stay as they are.`}</p></Header>
      <div className="@container relative space-y-4 px-8 py-6"
        onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
        onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
        {over && <div aria-hidden className="pointer-events-none absolute inset-3 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-accent-fill bg-bg/70 text-[15px] font-medium text-ink backdrop-blur-sm">Drop to add {cursor ? "cursors" : "sounds"}</div>}
        <EditBar />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* your files first on one column: the page says bring them in, then choose; on two columns they sit on the right */}
          <section aria-labelledby="files" className="space-y-3 @3xl:col-start-2 @3xl:row-start-1 @3xl:sticky @3xl:top-6 @3xl:self-start">
            <div className="flex items-center gap-3">
              <h2 id="files" ref={heading} tabIndex={-1} className="text-[13px] font-semibold text-ink-2 outline-none">Your {cursor ? "cursors" : "sounds"}{mine.length ? ` (${mine.length})` : ""}</h2>
              <button onClick={() => input.current?.click()} disabled={!ready} className="ml-auto btn btn-secondary disabled:opacity-60"><FilePlus2 size={14} aria-hidden /> Add files</button>
              <input ref={input} type="file" multiple hidden accept={cursor ? ".cur,.ani" : ".wav,audio/wav"} aria-label={cursor ? "Cursor files to add" : "Sound files to add"} onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
            </div>
            {cursor && (
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--edge)]">
                <h3 className="text-[13px] font-semibold text-ink">CrackedUI cursors</h3>
                <p className="mt-0.5 text-[12px] text-ink-2">All 13 shapes drawn as glass, with a rim that shows on any wallpaper. Each is a .cur file at 32 and 48 px. {mac ? "On a Mac they show in the preview." : "Windows uses them once the desktop app applies the scheme."}</p>
                <div className="mt-3"><Segmented<Finish> name="Cursor finish" value={finish} options={FINISHES.map(({ v, label }) => ({ v, label }))} onChange={choose} /></div>
                <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-[linear-gradient(135deg,#e8eefb,#3a4a6b_55%,#0b1020)] p-2" aria-hidden>{/* light to dark behind them, so the rim shows on both */}
                  {PREVIEW.map((r) => <canvas key={`${r}-${finish}-${accent}`} width={64} height={64} className="size-8" ref={(el) => { const g = el?.getContext("2d"); if (g) drawShape(g, r, 64, finish, accent); }} />)}
                </div>
                <button onClick={async () => say([await applyCrackedUISet(edit, finish, accent)])} disabled={!ready} className="mt-3 btn btn-primary btn-sm disabled:opacity-60">Use these cursors</button>
              </div>
            )}
            <div role="status" aria-live="polite" className={`flex items-start gap-3 text-[13px] text-ink-2 ${msg.lines.length ? "" : "sr-only"}`}>
              <div key={msg.n} className="space-y-1">{msg.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
              {msg.undo && <button ref={undoBtn} onClick={() => { const u = msg.undo!; setMsg((x) => ({ ...x, undo: undefined })); u.run(); }} className="inline-flex shrink-0 items-center gap-1 text-accent hover:underline"><Undo2 size={14} aria-hidden /> Bring back {msg.undo.name}</button>}
            </div>
            {mine.length
              ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface shadow-[var(--edge)]">
                  {mine.map((f) => (
                    <li key={f.sha256} className="flex items-center gap-3 px-3 py-2.5">
                      {cursor ? <MousePointer2 size={16} aria-hidden className="shrink-0 text-accent" /> : <AudioLines size={16} aria-hidden className="shrink-0 text-accent" />}
                      <div className="min-w-0 flex-1"><div className="truncate text-[13px] text-ink" title={f.name}>{f.name}</div><div className="text-[12px] text-ink-3">{[f.animated ? "Animated" : "", size(f.bytes)].filter(Boolean).join(", ")}</div></div>
                      {!cursor && <button onClick={async () => { if (!(await play(urls[f.sha256]))) say([`${f.name} couldn't be played. The file may be damaged.`]); }} aria-label={`Play ${f.name}`} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-accent"><Play size={14} aria-hidden /></button>}
                      <button onClick={() => remove(f)} aria-label={`Delete ${f.name}`} title="Delete" className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-surface-2 hover:text-warn"><Trash2 size={14} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              : <Empty icon={cursor ? MousePointer2 : AudioLines} title={cursor ? "No cursors of your own yet" : "No sounds of your own yet"}
>
                  {ready ? "Choose Add files, or drop them on this page." : "Opening your files…"} {cursor ? ".cur or .ani" : "WAV"}, up to {size(MAX[kind])} each.
                </Empty>}
            <p className={`text-[12px] ${persistent ? "text-ink-3" : "text-warn"}`}>{persistent
              ? `Files stay on this computer. ${cursor && mac ? "A Mac keeps its own cursor, so these stay in the preview." : `${cursor ? "Applying a cursor scheme to Windows" : "Playing these from the dock and panels"} comes with the desktop app.`}`
              : "This computer won't let the app store files, so the ones you add last until you close the app."}</p>
          </section>

          <section aria-labelledby="slots" className="@3xl:col-start-1 @3xl:row-start-1 rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
            <h2 id="slots" className="mb-1 text-[13px] font-semibold text-ink-2">{cursor ? "Pointer shapes" : "Moments"}</h2>
            {cursor && <p className="mb-2 text-[12px] text-ink-3">Point at a square to try the cursor. {mac ? "Animated .ani cursors don't move here." : "Animated .ani cursors only move once applied in Windows."}</p>}
            <ul>
              {slots.map((s) => {
                const f = byAsset(chosen[s.id]), url = f && urls[f.sha256], lost = ready && !!chosen[s.id] && !f; // wait for your files to load before calling one missing
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3 first:border-t-0">
                    {cursor
                      ? <span aria-hidden title={f?.animated ? "Animated: shown once applied" : undefined} className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface-2"
                          style={{ cursor: url && !f.animated ? `url("${url}"), ${s.css}` : s.css }}>
                          {url && !f?.animated ? <img key={url} src={url} alt="" className="pointer-events-none max-h-7 max-w-7" onError={(e) => { e.currentTarget.hidden = true; }} />
                            : s.icon && <span className="relative text-ink-2"><s.icon size={18} strokeWidth={1.75} />{s.badge && <s.badge size={11} strokeWidth={2.25} className="absolute -right-1.5 -bottom-1 rounded-full bg-surface-2 text-accent" />}</span>}
                        </span>
                      : <button onClick={async () => { if (!(await play(url))) say([`${f?.name ?? "That sound"} couldn't be played. The file may be damaged.`]); }} disabled={!url} aria-label={`Play the ${s.label.toLowerCase()} sound`}
                          className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface-2 text-ink-2 hover:text-ink disabled:opacity-40"><Play size={14} aria-hidden /></button>}
                    <div className="min-w-[8rem] flex-1"><div className="text-[13px] text-ink">{s.label}</div>{/* the menu wraps under the name before the name gets squeezed */}{s.hint && <div className="text-[12px] text-ink-3">{s.hint}</div>}
                      {cursor && <div className="text-[12px] text-ink-3">{mac ? (PLATFORM[s.id][1] ? `On a Mac: ${PLATFORM[s.id][1]}` : "No Mac version: preview only") : `Windows name: ${PLATFORM[s.id][0]}`}</div>}
                      {lost && <div className="text-[12px] text-warn">{draft.assets.find((a) => a.id === chosen[s.id])?.file ?? "Its file"} isn't on this computer, so {cursor ? own : "no sound"} is used. Pick another, or add it with Add files.</div>}</div>
                    <select aria-label={`${s.label} ${cursor ? "cursor" : "sound"}`} value={f?.sha256 ?? (lost ? "missing" : "")} onChange={(e) => pick(s, e.target.value)} className={`${field} max-w-[14rem]`}>
                      <option value="">{cursor ? (mac ? "Mac default" : "Windows default") : "No sound"}</option>
                      {mine.map((x) => <option key={x.sha256} value={x.sha256}>{x.name}</option>)}
                      {lost && <option value="missing" disabled>Missing file</option>}
                    </select>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}

export const CursorPage = () => <FilesPage kind="cursor" />;
export const SoundsPage = () => <FilesPage kind="sound" />;
