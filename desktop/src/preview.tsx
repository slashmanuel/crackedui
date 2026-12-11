import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type ComponentType } from "react";
import { ImagePlus, Maximize2, Monitor } from "lucide-react";
import { useTrial } from "./trial-state";
import { useScheduledWall, useSlotFade } from "./wall-schedule-hook";
import { assetOf, BUILT_IN, knownPicture, shippedWall, usePictures, useWallUrl } from "./pictures";
import { resolve, TEMPLATES, type UiFont, type ClockComponent, type DockComponent, type Theme } from "./schema/theme";
import { FONT, place, px, ScreenCtx, type Frame } from "./frame";
import { partOf, ShellLayer, taskbarLift, WidgetsLayer, type Popup } from "./shell-draw";
import { EdgeLayer } from "./edge-draw";
import { DashboardLayer } from "./dashboard-draw";
import { ClockFace } from "./clock-faces";
import { DesktopLayer } from "./desktop-draw";
import { usePreviewMotion } from "./preview-motion";
import { dockIcons } from "./dock-fit";
import { ScrubLabel, type Num } from "./scrub";
import { ScreenFit } from "./screen-fit-card";
import { useOs, type Os } from "./computer";
import { MacMenuBar, macDock, macIcon, MENU_H } from "./mac-draw";
const LiveWall = lazy(() => import("./live-wall").then((m) => ({ default: m.LiveWall }))); // after the first paint: the still picture shows meanwhile
/*
 * The theme preview and the small controls the pages share. Kept apart from the Quick edit page (customize.tsx),
 * so that page, its edit bar and the library load only when you open it.
 */
export { FONT };

/* Quick edit writes the same theme file the Studio will: these are the frames its simple choices stand for. */
export const CLOCK = {
  "top-left": { label: "Top left", frame: { anchor: "top-left", x: 32, y: 32, width: 240, height: 96 } },
  "top-right": { label: "Top right", frame: { anchor: "top-right", x: -32, y: 32, width: 240, height: 96 } },
  "bottom-left": { label: "Bottom left", frame: { anchor: "bottom-left", x: 32, y: -120, width: 240, height: 96 } },
  "bottom-right": { label: "Bottom right", frame: { anchor: "bottom-right", x: -32, y: -120, width: 240, height: 96 } },
  center: { label: "Centre", frame: { anchor: "center", x: 0, y: 0, width: 480, height: 200 } },
} satisfies Record<string, { label: string; frame: Frame }>;
export type ClockAt = keyof typeof CLOCK;
export type DockAt = "bottom" | "left" | "right";
// the dock is as thick as its icons plus padding: 48 px icons make the 72 px dock the templates ship with
export const dockFrame = (at: DockAt, icon: number, gap = 12): Frame => at === "bottom"
  ? { anchor: "bottom-center", x: 0, y: -gap, width: "auto", height: icon + 24 }
  : { anchor: at === "left" ? "center-left" : "center-right", x: at === "left" ? gap : -gap, y: 0, width: icon + 24, height: "auto" };
export const dockAt = (f: Frame): DockAt => (f.anchor.endsWith("left") ? "left" : f.anchor.endsWith("right") ? "right" : "bottom");
/** The dock's distance from its screen edge. */
export const dockGap = (f: Frame) => Math.abs(f.anchor === "bottom-center" ? f.y : f.x);
/** Move or resize the dock; whatever isn't given stays as it is, including its gap from the edge. */
export function setDock(k: DockComponent, at = dockAt(k.frame), icon = k.props.iconSize, gap = dockGap(k.frame)) { k.props.iconSize = icon; k.frame = dockFrame(at, icon, gap); }
/** Move the dock to a side. A clock on the right makes way for a dock on the right by moving to the left, so the two never meet. */
export function moveDock(d: Theme, at: DockAt) {
  if (dockAt(dockOf(d).frame) === at) return; // already there: a clock someone put on the right stays put
  setDock(dockOf(d), at);
  const c = d.components.find((x): x is ClockComponent => x.type === "clock");
  if (at === "right" && c?.frame.anchor.endsWith("right")) c.frame = { ...c.frame, anchor: c.frame.anchor.replace("right", "left") as Frame["anchor"], x: -c.frame.x };
}
// every template has a dock and Quick edit never removes it; the clock can be switched off
export const dockOf = (t: Theme) => t.components.find((c): c is DockComponent => c.type === "dock")!;
export const clockOf = (t: Theme) => t.components.find((c): c is ClockComponent => c.type === "clock");
export const wallOf = (t: Theme) => t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)!;

// one shared 15-second tick for every preview on screen (the Dashboard shows seven)
export const ticks = new Set<(d: Date) => void>();
export let tick: ReturnType<typeof setInterval> | undefined;
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    ticks.add(setNow);
    tick ??= setInterval(() => { const d = new Date(); ticks.forEach((f) => f(d)); }, 15_000);
    return () => { ticks.delete(setNow); if (!ticks.size) { clearInterval(tick); tick = undefined; } };
  }, []);
  return now;
}

/** The Studio's hooks into the preview: which part is selected, and a pointer press on a part. */
export type Canvas = { selected: string; grab: (part: "wallpaper" | "dock" | "clock", e: PointerEvent<HTMLElement>) => void };
export const ring = (on: boolean) => (on ? { outline: "2px solid var(--color-accent-fill)", outlineOffset: 3 } : {});
/** How a dock slot looks: a pinned app in the accent, an empty slot a soft tile of the theme's text colour. Kept in one place so a
 *  per-theme icon style can plug in here later (docs/research/theme-icons.md in the crackedui repo). Colours are #rrggbb. */
export const dockTile = (pinned: boolean, c: { accent: string; text: string }): CSSProperties => pinned
  ? { background: c.accent }
  : { background: `${c.text}17`, boxShadow: `inset 0 0 0 1px ${c.text}24, inset 0 1px 0 ${c.text}33` };

/** `open` shows one of the drawn pop-ups (launcher, start, tray, a window) as if it had just been opened. `layer` is drawn over the
 *  desktop (wallpaper, clock, widgets) and under the dock and taskbar, as windows are (the Layouts page puts sample windows there).
 *  `dashboard` shows a format 4 dashboard already open. */
export function Preview({ t, canvas, open, layer, dashboard, os }: { t: Theme; canvas?: Canvas; open?: Popup; layer?: ReactNode; dashboard?: boolean; os?: Os }) {
  const picked = useOs(), mac = (os ?? picked) === "mac"; // drawn as on the computer picked on the Dashboard, unless the page says which
  const fig = useRef<HTMLElement>(null);
  // a preview drawn small (a card, a thumbnail) takes the wallpaper's 480 px copy. null until measured, so nothing is fetched twice
  const [small, setSmall] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const el = fig.current;
    if (!el) return;
    const fit = () => setSmall(el.clientWidth * devicePixelRatio <= 480);
    fit();
    if (typeof ResizeObserver === "undefined") return; // jsdom has none; the small copy stays
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const sched = useScheduledWall(t, small ?? true); // the time-of-day picture, while that setting is on (Wallpaper page)
  const chosen = useWallUrl(t, small ?? true), url = small === null ? null : sched ? sched.url : chosen;
  const now = useNow(), screen = useContext(ScreenCtx), own = screen.w !== 1280 || screen.h !== 720; // own: another screen than the default
  const dock = dockOf(t), clock = clockOf(t), wall = t.displays[0].wallpaper, color = t.designTokens.color;
  const accent = resolve(t, dock.style.accent), surface = resolve(t, dock.style.background), radius = Number(resolve(t, dock.style.radius));
  const text = clock ? resolve(t, clock.style.color) : color.text ?? "#ffffff";
  // Drawn as on a Mac, the desktop's parts sit in the area under the menu bar and CrackedUI's bar, as macOS keeps windows out of
  // that strip: inside it, every layer places its parts on a shorter screen with no taskbar in the way
  const bar = partOf(t, "taskbar"), inset = mac ? MENU_H + (bar && !bar.props.autoHide ? bar.props.height : 0) : 0;
  const tv = mac && bar ? { ...t, components: t.components.filter((c) => c !== bar) } : t, area = mac ? { w: screen.w, h: screen.h - inset } : screen;
  const { side, icon, slots, shift } = dockIcons(tv, area); // a side dock's icons shrink to fit the screen's height, clear of a taskbar
  const lift = dock.frame.anchor.startsWith("bottom") && !mac ? taskbarLift(t) : 0; // a bottom dock sits above a bottom taskbar (a Mac's bar is at the top)
  const clockPx = clock ? Math.max(1, clock.frame.height === "auto" ? 44 : clock.frame.height * 0.46) : 1; // the time's height in screen px
  const background = `${url ? `url("${url}")` : "none"} center / ${wall.fit === "cover" || wall.fit === "contain" ? wall.fit : "auto"} ${wall.fit === "tile" ? "repeat" : "no-repeat"}, ${color.background ?? "#000000"}`;
  useSlotFade(fig, background, sched?.sha ?? null);
  usePreviewMotion(fig, t.metadata.id, background, { // what each part's look depends on: when one changes, a ring shows where
    ...Object.fromEntries(t.components.map((c) => [c.type, JSON.stringify(c)])),
    wallpaper: JSON.stringify([wall, color.background]), dock: JSON.stringify([dock, accent, surface, radius, text]), clock: JSON.stringify([clock, text]),
  });
  const parts = (
    <>
      <DesktopLayer t={tv} />
      <EdgeLayer t={tv} now={now} />
      {clock && (
        <div data-part="clock" aria-hidden onPointerDown={canvas && ((e) => { e.stopPropagation(); canvas.grab("clock", e); })}
          className={canvas ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""}
          style={{ ...place(clock.frame), color: text, textShadow: "0 1px 6px rgba(0,0,0,.35)", borderRadius: 4, ...ring(canvas?.selected === "clock") }}>
          <ClockFace face={clock.props.face} now={now} hour12={clock.props.hour12} size={clockPx} />
          {/* The date is a third of the time's height but never under 9 px. Under a 15 px time there's no room for that, so its box
              closes to nothing: 100cqw is the preview's width, and the time is 15 px tall at 15 × screen width / clockPx of it. */}
          {clock.props.showDate && <div data-date style={{ overflow: "hidden", maxHeight: `clamp(0px, calc((100cqw - ${Math.round((15 * screen.w) / clockPx)}px) * 999), 100cqw)` }}>
            <div style={{ fontSize: `max(9px, ${px(clockPx * 0.34)})`, marginTop: px(clockPx * 0.14), opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</div>
          </div>}
        </div>
      )}
      {layer}
      <div
        data-part="dock"
        onPointerDown={canvas && ((e) => { e.stopPropagation(); canvas.grab("dock", e); })}
        className={`flex items-center justify-center transition-opacity ${side ? "flex-col" : ""} ${dock.props.autoHide ? "opacity-40" : ""} ${canvas ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""}`}
        style={{ ...place({ ...dock.frame, y: dock.frame.y - lift + shift, ...(side ? { width: icon + 24 } : {}) }), ...ring(canvas?.selected === "dock"), ...(mac ? macDock(icon) : { gap: px(10), padding: px(10), borderRadius: px(radius + 8), background: `${surface}cc`, border: `1px solid ${text}22`, backdropFilter: "blur(10px)" }), boxSizing: "border-box" }}
      >
        {Array.from({ length: slots }, (_, i) => (
          <span
            key={i}
            title={dock.props.pinned[i]?.name}
            style={{ flex: "none", width: px(icon), height: px(icon), borderRadius: px(Math.min(radius, icon / 2)), ...dockTile(!!dock.props.pinned[i], { accent, text }), ...(mac && macIcon(icon)) }}
          />
        ))}
        {/* a Mac marks open apps with a small dot under each; the theme's bar marks the one in front */}
        {mac ? Array.from({ length: Math.min(3, slots) }, (_, i) => <span key={`d${i}`} aria-hidden className="absolute rounded-full bg-white/80"
          style={{ width: px(4), height: px(4), ...(side ? { [dock.frame.anchor.endsWith("left") ? "left" : "right"]: px(1), top: px(5 + icon / 2 - 2 + i * (icon + 6)) } : { bottom: px(1), left: px(5 + icon / 2 - 2 + i * (icon + 6)) }) }} />)
        : <span aria-hidden className={`absolute rounded-full ${side ? "left-[2px] top-1/2 -translate-y-1/2" : "bottom-[2px] left-1/2 -translate-x-1/2"}`} style={{ background: accent, width: px(side ? 4 : 18), height: px(side ? 18 : 4) }} />}
      </div>
      {mac && <WidgetsLayer t={t} now={now} />}
      {mac && <DashboardLayer t={tv} now={now} start={dashboard} interactive={small === false} />}
    </>
  );
  return (
    <figure
      ref={fig}
      aria-label={`Preview of ${t.metadata.name}`}
      onPointerDown={canvas && ((e) => canvas.grab("wallpaper", e))}
      className={`relative aspect-video w-full overflow-hidden rounded-[10px] border border-line [container-type:inline-size] ${canvas?.selected === "wallpaper" ? "outline-2 outline-offset-2 outline-accent-fill" : ""}`}
      style={{ background, fontFamily: FONT[clock ? (resolve(t, clock.style.font) as UiFont) : "system"], ...(own && { aspectRatio: `${screen.w} / ${screen.h}`, "--u": `calc(100cqw / ${screen.w})` } as CSSProperties) }}
    >
      <Suspense fallback={null}><LiveWall t={sched?.theme ?? t} url={url} /></Suspense>
      {mac ? <ScreenCtx.Provider value={area}><div data-screen="" data-inset={inset} className="absolute inset-x-0 bottom-0" style={{ top: px(inset) }}>{parts}</div></ScreenCtx.Provider> : parts}
      <ShellLayer t={t} open={open} now={now} mac={mac} />
      {!mac && <DashboardLayer t={t} now={now} start={dashboard} interactive={small === false} />}{/* over the taskbar, as before */}
      {mac && <MacMenuBar now={now} />}
      <figcaption className="sr-only">
        {mac ? "As on a Mac. " : ""}{t.metadata.name}: {wallOf(t).file} wallpaper, dock on the {dockAt(dock.frame)}{dock.props.autoHide ? ", hides until you point at it" : ""}, {clock ? `clock ${(CLOCK[clock.frame.anchor as ClockAt]?.label ?? "placed freely").toLowerCase()}` : "no clock"}{taskbarWords(t)}.
      </figcaption>
    </figure>
  );
}

export const taskbarWords = (t: Theme) => { const b = partOf(t, "taskbar"); return b ? `, taskbar at the ${b.props.position}${b.props.look === "pills" ? " as separate pills" : ""}` : ""; };

/** The preview in a frame, with a caption bar: what it is on the left, View full size on the right. Under it, Screen fit draws it at
 *  the shape and scaling of a real screen and says what stops fitting; `fit={false}` leaves that out (the Studio drags in 1280 × 720). */
export function Stage({ children, describedBy, fit = true }: { children: ReactNode; describedBy?: string; fit?: boolean }) {
  return (
    <div className="rounded-[16px] border border-line bg-surface-2 p-1.5 shadow-[var(--edge)]">
      <div className="flex h-8 items-center gap-2 pb-1.5 pl-2 text-[12px] text-ink-2">
        <Monitor size={14} aria-hidden className="text-ink-3" /> Desktop preview
        <button onClick={() => useTrial.getState().view()} aria-describedby={describedBy} className="btn btn-ghost btn-sm ml-auto"><Maximize2 size={14} aria-hidden /> View full size</button>
      </div>
      {fit ? <ScreenFit>{children}</ScreenFit> : children}
    </div>
  );
}

/* ---------- small controls: native inputs, so keyboard and screen readers work without extra code ---------- */
/** `scrub`: the label can be dragged sideways to change the row's number. */
export const Row = ({ label, hint, hintId, scrub, children }: { label: string; hint?: string; hintId?: string; scrub?: Num; children: ReactNode }) => (
  <div data-row={label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
    <div>{scrub ? <ScrubLabel {...scrub}>{label}</ScrubLabel> : <div className="text-[13px] text-ink">{label}</div>}{hint && <div id={hintId} className="text-[12px] text-ink-3">{hint}</div>}</div>
    {children}
  </div>
);

export function Segmented<T extends string>({ name, value, options, onChange, disabled }: { name: string; value: T; options: { v: T; label: string; icon?: ComponentType<{ size?: number; "aria-hidden"?: boolean; className?: string }> }[]; onChange: (v: T) => void; disabled?: boolean }) {
  // one thumb under the picked option that slides to the next pick, measured from the option itself so any label length fits
  const box = useRef<HTMLDivElement>(null), was = useRef({ value, x: 0 }), stretch = useRef(0);
  useEffect(() => () => clearTimeout(stretch.current), []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>("label:has(:checked)");
      if (!el.offsetWidth) { delete el.dataset.ready; return; } // hidden for now: placed without sliding once it shows
      const x = on ? on.offsetLeft : 0;
      // a new pick while shown: the pill stretches from its middle for the first part of the glide (CSS turns it off under reduced motion)
      if (was.current.value !== value && el.dataset.ready !== undefined && x !== was.current.x) { // ready: not while it was hidden
        el.dataset.moving = ""; clearTimeout(stretch.current);
        stretch.current = window.setTimeout(() => { delete el.dataset.moving; }, 110);
      }
      was.current = { value, x };
      el.style.setProperty("--x", `${on ? on.offsetLeft : 0}px`); el.style.setProperty("--w", `${on ? on.offsetWidth : 0}px`);
      requestAnimationFrame(() => { el.dataset.ready = ""; }); // the first place is set without sliding in from the left
    };
    place();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null; // labels change width when the font arrives
    ro?.observe(el); el.querySelectorAll("label").forEach((l) => ro?.observe(l)); // a label can widen (font loads) while the row stays the same width
    return () => ro?.disconnect();
  }, [value]);
  return (
    <div ref={box} role="radiogroup" aria-label={name} aria-disabled={disabled} className={`segmented relative flex border border-control p-[3px] ${disabled ? "opacity-50" : ""}`}>
      <span aria-hidden className="segmented-thumb" />
      {options.map((o) => (
        <label key={o.v} data-on={value === o.v || undefined} className="relative inline-flex min-h-6 cursor-pointer select-none items-center gap-1.5 rounded-md px-3 py-1 text-[12px] font-medium text-ink-2 pointer-fine:hover:text-ink has-[:checked]:text-ink has-[:disabled]:cursor-not-allowed">
          <input type="radio" name={name} value={o.v} checked={value === o.v} disabled={disabled} onChange={() => onChange(o.v)} className="sr-only" />
          {o.icon && <o.icon size={14} aria-hidden className="shrink-0" />}
          {o.label}
        </label>
      ))}
    </div>
  );
}

export const Switch = ({ label, checked, onChange, describedBy }: { label: string; checked: boolean; onChange: (v: boolean) => void; describedBy?: string }) => (
  <input type="checkbox" role="switch" aria-label={label} aria-describedby={describedBy} checked={checked} onChange={(e) => onChange(e.target.checked)}
    className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-control bg-bg transition-colors before:absolute before:left-0.5 before:top-1/2 before:size-4.5 before:-translate-y-1/2 before:rounded-full before:bg-ink-3 before:transition-transform checked:border-accent checked:bg-accent-fill checked:before:translate-x-5 checked:before:bg-on-accent" />
);

export function Pictures({ name, value, onChange, compact }: { name: string; value: string; onChange: (id: string) => void; compact?: boolean }) {
  return (
    <div role="radiogroup" aria-label={name} className={`grid gap-2 ${compact ? "grid-cols-[repeat(auto-fit,minmax(56px,1fr))]" : "grid-cols-3"}`}>
      {TEMPLATES.map((t) => (
        <label key={t.metadata.id} className="group relative cursor-pointer">
          <input type="radio" name={name} value={t.metadata.id} aria-label={compact ? t.metadata.name : undefined} checked={value === t.metadata.id} onChange={() => onChange(t.metadata.id)} className="peer sr-only" />
          <img src={shippedWall(wallOf(t).file, true)} alt="" title={compact ? t.metadata.name : undefined} className={`${compact ? "aspect-square" : "aspect-video"} w-full rounded-md border-2 border-transparent object-cover peer-checked:border-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent group-hover:opacity-90`} />
          {!compact && <span className="mt-1 block text-[12px] leading-tight hyphens-auto [overflow-wrap:break-word] text-ink-2 peer-checked:text-ink">{t.metadata.name}</span>}
        </label>
      ))}
      {compact && <p aria-hidden className="col-span-full text-[12px] text-ink-2">{TEMPLATES.find((t) => t.metadata.id === value)?.metadata.name}</p>}{/* the squares carry no names; this shows the picked one (screen readers hear each square's own name) */}
    </div>
  );
}

/** Pick the wallpaper from the pictures that ship with the app and your own; add one right here. `current` picks for another
 *  picture than the wallpaper (the lock screen's sha256, or null for none), and leaves out the missing-wallpaper note. */
export function WallpaperPicker({ name, t, onPick, compact, current }: { name: string; t: Theme; onPick: (a: Theme["assets"][number]) => void; compact?: boolean; current?: string | null }) {
  const mine = usePictures((s) => s.items), urls = usePictures((s) => s.urls), ready = usePictures((s) => s.ready), cur = current === undefined ? wallOf(t)?.sha256 : current;
  const lost = current === undefined && ready && cur && !knownPicture(cur) ? wallOf(t)!.file : null; // a theme from someone else can name a picture you don't have
  const file = useRef<HTMLInputElement>(null), [said, setSaid] = useState({ text: "", n: 0 });
  const all = [
    ...BUILT_IN.map((p) => ({ key: p.asset.sha256, name: p.name, url: shippedWall(p.asset.file, true), asset: p.asset })),
    ...mine.map((p) => ({ key: p.sha256, name: p.name, url: urls[p.sha256], asset: assetOf(p) })),
  ];
  const add = async (files: FileList | null) => {
    const r = await usePictures.getState().add([...(files ?? [])]);
    if (file.current) file.current.value = "";
    setSaid((s) => ({ text: r.lines.join(" "), n: s.n + 1 }));
    const p = usePictures.getState().items.find((x) => x.sha256 === (r.added[0] ?? r.already[0])); // a picture you already have gets picked too
    if (p) onPick(assetOf(p));
  };
  return (
    <div>
      {lost && <p className="mb-2 text-[12px] text-warn">This theme's picture, {lost}, isn't on this computer, so the background colour shows. Pick another, or add {lost} with Your own picture.</p>}
      <div className={`grid gap-2 ${compact ? "grid-cols-6" : "grid-cols-3"}`}>
        <div role="radiogroup" aria-label={name} className="contents">
          {all.map((p) => (
            <label key={p.key} className="group relative min-w-0 cursor-pointer">
              <input type="radio" name={name} value={p.key} aria-label={compact ? p.name : undefined} checked={cur === p.key} onChange={() => onPick(p.asset)} className="peer sr-only" />
              <img src={p.url} alt="" title={compact ? p.name : undefined} className={`${compact ? "aspect-square" : "aspect-video"} w-full rounded-md border-2 border-transparent bg-surface-2 object-cover peer-checked:border-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent group-hover:opacity-90`} />
              {!compact && <span className="mt-1 block text-[12px] leading-tight hyphens-auto [overflow-wrap:break-word] text-ink-2 peer-checked:text-ink">{p.name}</span>}
            </label>
          ))}
        </div>
        <button type="button" onClick={() => file.current?.click()} title="Add your own picture"
          className={`${compact ? "aspect-square" : "aspect-video"} flex flex-col items-center justify-center gap-1 rounded-md border border-line bg-surface-2 text-[12px] text-ink-2 hover:border-accent hover:text-ink`}>
          <ImagePlus size={compact ? 16 : 18} aria-hidden /><span className={compact ? "sr-only" : ""}>Your own picture</span>
        </button>
      </div>
      <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Picture to add" onChange={(e) => add(e.target.files)} />
      <p role="status" className={`text-[12px] text-ink-2 ${said.text ? "mt-2" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
    </div>
  );
}

