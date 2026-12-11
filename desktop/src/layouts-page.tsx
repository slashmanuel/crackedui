import { useContext } from "react";
import { CircleAlert, Minus, Play, Square, X } from "lucide-react";
import { Header } from "./pages";
import { byId } from "./modules";
import { useDraft } from "./theme-state";
import { Preview, Row, Segmented, Stage, Switch } from "./preview";
import { px, ScreenCtx, type Screen } from "./frame";
import { CORNER } from "./shell-draw";
import { resolve, type Theme } from "./schema/theme";
import { cramped, GAPS, layoutById, LAYOUTS, pickOf, suitsHere, useLayout, workArea, zoneRects, type Body, type Layout } from "./layouts";
import { screenOf, useScreenFit } from "./screen-fit";
import { Key } from "./shortcuts";
import { useOs } from "./computer";

/*
 * Layouts: pick a way to arrange windows and see it on your own theme, at the screen picked under the preview.
 * The sample windows use the theme's window style. The page doesn't move real windows; it says how to get close with Windows' own Snap.
 */
type Ink = { surface: string; text: string; accent: string; border: string; radius: number };
const inkOf = (t: Theme): Ink => {
  const c = t.designTokens.color, text = c.text ?? "#e6e6e6";
  return { surface: c.surface ?? c.background ?? "#1f2430", text, accent: c.accent ?? "#7aa2f7", border: t.windows ? resolve(t, t.windows.border) : `${text}2e`, radius: t.windows ? CORNER[t.windows.corners].px : 8 };
};

/** What a sample window shows: a few shapes that read as the app at a glance, in the theme's colours. */
function Content({ body, ink }: { body: Body; ink: Ink }) {
  const bar = (w: string, o = 0.18, h = 7) => <span className="block rounded-full" style={{ width: w, height: px(h), background: ink.text, opacity: o }} />;
  const col = { display: "flex", flexDirection: "column" as const, gap: px(9), padding: px(14) };
  if (body === "video") return (
    <div className="grid flex-1 place-items-center" style={{ background: "#0b0d12", margin: px(10), borderRadius: px(Math.max(0, ink.radius - 2)) }}>
      <span className="grid place-items-center rounded-full" style={{ width: px(44), height: px(44), background: `${ink.accent}d9` }}><Play aria-hidden style={{ width: px(18), height: px(18), color: "#fff", fill: "#fff" }} /></span>
    </div>
  );
  if (body === "code" || body === "terminal") return (
    <div className="flex-1" style={{ ...col, background: body === "terminal" ? "#0b0d12" : undefined }}>
      {[62, 40, 78, 30, 55, 70, 25, 48].map((w, i) => <div key={i} className="flex" style={{ gap: px(6), paddingLeft: px(body === "code" ? (i % 3) * 14 : 0) }}>
        {body === "terminal" && <span style={{ width: px(7), height: px(7), background: ink.accent, opacity: 0.9 }} className="rounded-full" />}
        {bar(`${w}%`, i % 3 === 1 ? 0.5 : 0.22)}
        {body === "code" && i % 2 === 0 && <span className="block rounded-full" style={{ width: `${w / 3}%`, height: px(7), background: ink.accent, opacity: 0.55 }} />}
      </div>)}
    </div>
  );
  if (body === "chat") return (
    <div className="flex-1" style={col}>
      {[[70, 0], [45, 1], [60, 0], [35, 1], [55, 0]].map(([w, me], i) => <span key={i} className="block" style={{ alignSelf: me ? "flex-end" : "flex-start", width: `${w}%`, height: px(22), borderRadius: px(11), background: me ? ink.accent : ink.text, opacity: me ? 0.55 : 0.14 }} />)}
    </div>
  );
  if (body === "browser") return (
    <div className="flex flex-1 flex-col" style={col}>
      <span className="block" style={{ height: px(16), borderRadius: px(8), background: ink.text, opacity: 0.12 }} />
      <div className="grid flex-1 grid-cols-2" style={{ gap: px(8) }}>{[0, 1, 2, 3].map((i) => <span key={i} className="block" style={{ borderRadius: px(6), background: i === 0 ? ink.accent : ink.text, opacity: i === 0 ? 0.35 : 0.1 }} />)}</div>
    </div>
  );
  return <div className="flex-1" style={col}>{bar("55%", 0.5, 10)}{[92, 86, 95, 60, 88, 90, 40].map((w, i) => <span key={i}>{bar(`${w}%`)}</span>)}</div>;
}

/** The sample windows, drawn inside the preview on its screen, over the clock and widgets as real windows are.
 *  Each window takes pointer presses, so a part it hides can't be dragged unseen; the gaps between windows let presses through. */
function Windows({ t, l, gap }: { t: Theme; l: Layout; gap: number }) {
  const s = useContext(ScreenCtx), ink = inkOf(t);
  return (
    <div aria-hidden data-layout={l.id} className="pointer-events-none absolute inset-0">
      {zoneRects(l, workArea(t, s), gap).map(({ zone, x, y, w, h }) => (
        <div key={`${zone.app}-${zone.x}-${zone.y}`} className="layout-window pointer-events-auto absolute flex flex-col overflow-hidden" style={{ left: px(x), top: px(y), width: px(w), height: px(h), background: `${ink.surface}f2`, color: ink.text, border: `1px solid ${ink.border}`, borderRadius: px(ink.radius), boxShadow: `0 ${px(10)} ${px(30)} rgba(0,0,0,.35)` }}>
          <div className="flex items-center" style={{ height: px(30), padding: `0 ${px(10)}`, gap: px(8), fontSize: px(12), borderBottom: `1px solid ${ink.text}14` }}>
            <span className="rounded-full" style={{ width: px(9), height: px(9), background: ink.accent }} />
            <span className="truncate" style={{ opacity: 0.85 }}>{zone.app}</span>
            <span className="ml-auto flex" style={{ gap: px(12), opacity: 0.55 }}>{[Minus, Square, X].map((I, i) => <I key={i} style={{ width: px(11), height: px(11) }} />)}</span>
          </div>
          <Content body={zone.body} ink={ink} />
        </div>
      ))}
    </div>
  );
}

/** A small drawing of a layout at the screen's shape, for its card. */
function Mini({ l, s }: { l: Layout; s: Screen }) {
  const W = 64, H = Math.round((W * s.h) / s.w);
  return (
    <svg aria-hidden width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0 rounded-[4px] border border-line bg-bg">
      {zoneRects(l, { x: 0, y: 0, w: W, h: H }, 3).map(({ zone, x, y, w, h }, i) => <rect key={i} x={x} y={y} width={Math.max(1, w)} height={Math.max(1, h)} rx={1.5} className={zone.body === "video" || i === 0 ? "fill-accent-fill/70" : "fill-ink-3/45"} />)}
    </svg>
  );
}

export function LayoutsPage() {
  const mac = useOs() === "mac"; // the tips follow the computer picked on the Dashboard
  const t = useDraft((s) => s.draft), local = useLayout(), { id, gap } = pickOf(t, local), l = layoutById(id), kept = !!t.layout;
  // the local pick always follows, so it is right once a theme without a layout is picked; the theme's copy changes only while it is kept
  const set = (p: Partial<{ id: string; gap: number }>) => {
    local.set(p);
    if (kept) useDraft.getState().edit((d) => { d.layout = { id, gap, ...p } as NonNullable<Theme["layout"]>; }, "layout");
  };
  const keep = (on: boolean) => useDraft.getState().edit((d) => { if (on) d.layout = { id, gap } as NonNullable<Theme["layout"]>; else delete d.layout; });
  const { shape, scale } = useScreenFit(), s = screenOf(shape, scale), area = workArea(t, s), good = suitsHere(s, area, gap);
  const tight = (x: Layout) => {
    const c = cramped(x, area, gap), say = [c.narrow && `its narrowest window is ${c.w} px wide, where many apps start to squeeze`, c.short && `its shortest window is ${c.h} px tall`].filter(Boolean);
    return say.length ? `On this screen ${say.join(", and ")}.` : "";
  };
  return (
    <>
      <Header m={byId("layouts")!}>
        <p className="mt-0.5 max-w-[68ch] text-ink-2">Ways to arrange windows when you keep several things open. Pick one to see it on your theme, at the screen chosen under the preview.</p>
      </Header>
      <div className="@container px-8 py-6">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="stage-col @3xl:sticky @3xl:top-6 @3xl:self-start">
            <Stage><Preview t={t} layer={<Windows t={t} l={l} gap={gap} />} /></Stage>
          </div>
          {/* the choice straight after the preview, the Windows how-to after it */}
          <div className="space-y-4">
            <section aria-labelledby="pick-h" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 id="pick-h" className="text-[13px] font-semibold text-ink-2">Layout</h2>
              <div role="radiogroup" aria-labelledby="pick-h" className="my-3 space-y-2">
                {LAYOUTS.map((x) => { const warn = tight(x), fits = good.includes(x.id); return (
                  <label key={x.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 hover:border-control has-[:checked]:border-accent has-[:checked]:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
                    <input type="radio" name="layout" value={x.id} checked={x.id === id} onChange={() => set({ id: x.id })} className="sr-only" />
                    <Mini l={x} s={s} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-ink">{x.name}{fits && <span className="text-[12px] text-ok">Suits this screen</span>}</span>
                      <span data-about={x.id} className="block text-[12px] text-ink-3">{x.for}{warn && <span className="mt-1 flex items-start gap-1.5 text-ink-2"><CircleAlert size={13} aria-hidden className="mt-[3px] shrink-0 text-warn" />{warn}</span>}</span>
                    </span>
                  </label>
                ); })}
              </div>
              <Row label="Space between windows">
                <Segmented name="Space between windows" value={String(gap)} options={GAPS.map((g) => ({ v: String(g.v), label: g.label }))} onChange={(v) => set({ gap: Number(v) })} />
              </Row>
              <Row label="Save this layout with the theme" hint={kept ? "Anyone you share the theme with gets this layout and space." : "Off: your layout stays on this computer only."} hintId="keep-h">
                <Switch label="Save this layout with the theme" checked={kept} onChange={keep} describedBy="keep-h" />
              </Row>
            </section>
            <section aria-labelledby="snap-h" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              {mac ? <>
              <h2 id="snap-h" className="text-[13px] font-semibold text-ink-2">Tile it on your Mac today</h2>
              <p className="mt-1 text-[12px] text-ink-3">This page can't move your real windows. macOS Sequoia and later can tile windows into halves and quarters.</p>
              <ul className="mt-3 space-y-2 text-[13px] text-ink-2">
                <li><Key k="Fn" /> <Key k="Control" /> with an arrow key moves the window to that half of the screen.</li>
                <li><Key k="Fn" /> <Key k="Control" /> <Key k="Shift" /> with an arrow key puts the window you're in on that side and the one behind it on the other. Add <Key k="Alt" /> for quarters.</li>
                <li>Hold the pointer over the green button at the top left of a window to see the tiles, and pick one.</li>
              </ul>
              </> : <>
              <h2 id="snap-h" className="text-[13px] font-semibold text-ink-2">Snap it in Windows today</h2>
              <p className="mt-1 text-[12px] text-ink-3">This page can't move your real windows. Windows' own Snap has halves, thirds and quarters, which covers every layout here except Wide centre and Focus.</p>
              <ul className="mt-3 space-y-2 text-[13px] text-ink-2">
                <li><Key k="Win" /> <Key k="Z" /> opens Snap layouts for the window you're in. Pick a zone, then pick a window for each of the others.</li>
                <li><Key k="Win" /> with an arrow key moves the window to a half. Press an up or down arrow after that for a quarter.</li>
                <li>Drag a window to the top of the screen to see the layouts, and drop it on one.</li>
                <li>Nothing happens? Turn on Snap windows in Settings, under System, then Multitasking.</li>
              </ul>
              </>}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
