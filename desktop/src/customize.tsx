import { useEffect, useState } from "react";
import { Check, ClipboardCopy, RotateCcw, Undo2 } from "lucide-react";
import { setWallpaperTo } from "./pictures";
import { byId } from "./modules";
import { Card, Header } from "./pages";
import { templateById, useDraft } from "./theme-state";
import { checkTheme, type Theme } from "./schema/theme";
import { EditBar } from "./edit-bar";
import { FaceSelect, setFace } from "./clock-faces";
import { EdgeShellCard } from "./edge-shell-card";
import { Slider } from "./scrub";
import { Swatches } from "./swatches";
import { CLOCK, type ClockAt, type DockAt, Pictures, Preview, Row, Segmented, Stage, Switch, WallpaperPicker, clockOf, dockAt, dockOf, moveDock, setDock } from "./preview";

// the shared parts used to live here: kept importable from this file so nothing that imports them breaks
export * from "./preview";

/* ---------- the page ---------- */
export function QuickCustomize() {
  const m = byId("customize")!;
  // the theme lives in the shared store, so edits survive leaving the page and the whole app takes on the accent
  const { baseId, draft: t, edit: editDraft, pick, parkedClock, setClock: storeClock, undo, restore } = useDraft();
  const base = templateById(baseId);
  const [hexText, setHexText] = useState(t.designTokens.color.accent);
  const [copied, setCopied] = useState("");
  const accentNow = t.designTokens.color.accent;
  useEffect(() => setHexText(accentNow), [accentNow]); // Undo, Redo or another page changed the accent
  useEffect(() => setCopied(""), [t]); // the copied file no longer matches once the theme changes
  const edit = (fn: (d: Theme) => void, merge?: string) => { setCopied(""); editDraft(fn, merge); };
  const pickTemplate = (id: string) => { setCopied(""); pick(id); setHexText(templateById(id).designTokens.color.accent); };
  const setAccent = (v: string) => { setHexText(v); if (/^#[0-9a-f]{6}$/i.test(v)) edit((d) => { d.designTokens.color.accent = v.toLowerCase(); }, "accent"); };
  const setClock = (on: boolean) => { setCopied(""); storeClock(on); };
  const check = checkTheme(t);
  const changed = JSON.stringify(t) !== JSON.stringify(base);
  const copy = () => { setCopied(""); Promise.resolve().then(() => navigator.clipboard.writeText(JSON.stringify(t, null, 2) + "\n")).then(() => setCopied("Theme file copied."), () => setCopied("Copying was blocked. Open Theme file below and select the text.")); };
  const hexOk = /^#[0-9a-f]{6}$/i.test(hexText);
  const dock = dockOf(t), clock = clockOf(t), accent = t.designTokens.color.accent ?? "#000000";

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">{m.about}</p></Header>
      <div className="@container space-y-4 px-8 py-6"><EditBar /><div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="stage-col space-y-4 @3xl:sticky @3xl:top-6 @3xl:self-start">
          <Stage describedBy="apply-why"><Preview t={t} /></Stage>
          <div className="flex flex-wrap items-center gap-2">
            {/* one button, naming the theme you're editing; right after a reset it takes the reset back. Switching templates is undone with Undo or Ctrl+Z */}
            {undo && undo.baseId === baseId && !changed
              ? <button onClick={() => { restore(); setCopied(""); setHexText(useDraft.getState().draft.designTokens.color.accent); }} className="btn btn-secondary"><Undo2 size={14} aria-hidden /> Undo reset</button>
              : <button onClick={() => pickTemplate(base.metadata.id)} disabled={!changed} className="btn btn-secondary disabled:cursor-not-allowed disabled:opacity-50"><RotateCcw size={14} aria-hidden /> Reset to {base.metadata.name}</button>}
            <button onClick={copy} className="btn btn-secondary"><ClipboardCopy size={14} aria-hidden /> Copy as text</button>
            <span role="status" className="text-[12px] text-ink-3">{copied}</span>
          </div>
          <details className="rounded-md border border-line bg-surface">
            <summary className="flex cursor-pointer items-center gap-2 px-4 py-2.5 text-[13px] text-ink-2">
              Theme file
              {check.ok ? <span className="inline-flex items-center gap-1 text-ok"><Check size={14} aria-hidden /> passes the theme check</span> : <span className="text-warn">{check.problems.length === 1 ? "1 problem" : `${check.problems.length} problems`}</span>}
            </summary>
            {!check.ok && <ul className="px-4 text-[12px] text-warn">{check.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
            <pre tabIndex={0} aria-label="Theme file JSON" className="max-h-72 overflow-auto px-4 pb-3 text-[12px] leading-relaxed text-ink-2">{JSON.stringify(t, null, 2)}</pre>
          </details>
        </div>

        <div className="space-y-4">
          <Card title="Start from"><Pictures compact name="Template" value={base.metadata.id} onChange={pickTemplate} /></Card>{/* small: the theme is usually picked on the Dashboard already, so the colours come first on screen */}
          <Card title="Colour and wallpaper">
            <Row label="Accent" hint="The dock's open-app mark and highlights">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Accent colour picker" value={accent} onChange={(e) => setAccent(e.target.value)} className="size-8 cursor-pointer rounded border border-control bg-transparent" />
                <input aria-label="Accent colour as hex" value={hexText} onChange={(e) => setAccent(e.target.value.trim())} spellCheck={false} maxLength={7} onBlur={() => setHexText(accent)}
                  aria-invalid={!hexOk} aria-describedby={hexOk ? undefined : "hex-err"} className="w-[88px] rounded-md border border-control bg-bg px-2 py-1 font-mono text-[12px] text-ink outline-none focus:border-accent aria-[invalid=true]:border-warn" />
              </div>
            </Row>
            {!hexOk && <p id="hex-err" aria-live="polite" className="pb-2 text-right text-[12px] text-warn">Type a colour like #5fe3cf: a # and six digits or letters from a to f. Leave the field to keep the last good colour.</p>}
            <Swatches />
            <div className="border-t border-line pt-3">
              <div className="mb-2 text-[13px] text-ink">Wallpaper</div>
              <WallpaperPicker compact name="Wallpaper" t={t} onPick={(a) => edit((d) => setWallpaperTo(d, a))} />
            </div>
          </Card>
          <Card title="Dock">
            <Row label="Position"><Segmented<DockAt> name="Dock position" value={dockAt(dock.frame)} options={[{ v: "bottom", label: "Bottom" }, { v: "left", label: "Left" }, { v: "right", label: "Right" }]} onChange={(v) => edit((d) => moveDock(d, v))} /></Row>
            <Row label="Icon size" hint={`${dock.props.iconSize} px`}>
              <Slider label="Dock icon size" min={32} max={80} step={4} value={dock.props.iconSize} onChange={(v, m) => edit((d) => setDock(dockOf(d), undefined, v), m)} className="w-40" />
            </Row>
            <Row label="Hide until pointed at"><Switch label="Hide until pointed at (dock)" checked={dock.props.autoHide} onChange={(v) => edit((d) => { dockOf(d).props.autoHide = v; })} /></Row>
            <p className="pt-3 text-[12px] text-ink-3">You can pin apps in the desktop app. Here the dock stays empty.</p>
          </Card>
          <EdgeShellCard t={t} edit={edit} />
          <Card title="Clock">
            <Row label="Show the clock"><Switch label="Show the clock" checked={!!clock} onChange={setClock} /></Row>
            <Row label="Position">
              <select aria-label="Clock position" value={clock && clock.frame.anchor in CLOCK ? clock.frame.anchor : "top-left"} disabled={!clock} onChange={(e) => edit((d) => { clockOf(d)!.frame = { ...CLOCK[e.target.value as ClockAt].frame }; })}
                className="rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink disabled:opacity-50">
                {(Object.keys(CLOCK) as ClockAt[]).map((v) => <option key={v} value={v}>{CLOCK[v].label}</option>)}
              </select>
            </Row>
            <Row label="Clock face"><FaceSelect face={(clock ?? parkedClock)?.props.face} disabled={!clock} onChange={(f) => edit((d) => { const c = clockOf(d); if (c) setFace(c, f); })} /></Row>
            <Row label="Time format"><Segmented name="Time format" disabled={!clock} value={(clock ?? parkedClock)?.props.hour12 ? "12" : "24"} options={[{ v: "24", label: "24-hour" }, { v: "12", label: "12-hour" }]} onChange={(v) => edit((d) => { const c = clockOf(d); if (c) c.props.hour12 = v === "12"; })} /></Row>
          </Card>
        </div>
      </div></div>
    </>
  );
}
