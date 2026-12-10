import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as KeyEvent, type WheelEvent } from "react";
import { Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { HOTKEY, partOf, taskbarItems, TOGGLE, TogglesCtx, type Popup, type Toggle } from "./shell-draw";
import type { Theme } from "./schema/theme";
import { useOs } from "./computer";
import { announceVolume } from "./island-draw";

/*
 * The full-size desktop (View full size and the 15-second trial) answers like a real one: Start opens the Start panel, the
 * tray opens Quick settings, an app opens a window and the launcher's keys open the launcher. The preview only draws; the
 * clicks land on real, named buttons laid over what it drew, so the keyboard and screen readers can do the same.
 */
export type Act = Popup | "close";
type Spot = { key: string; label: string; act: Act; box: CSSProperties; toggle?: Toggle }; // toggle: a Quick settings switch

/** The keys a launcher hotkey names ("alt+space"), pressed with no other modifier. */
export const launcherKeys = (e: KeyboardEvent, hotkey: string) => {
  const k = hotkey.split("+"), want = (m: string) => k.includes(m);
  return e.code === "Space" && e.altKey === want("alt") && e.ctrlKey === want("ctrl") && e.shiftKey === want("shift") && e.metaKey === want("win");
};

/** Says what can be clicked in this theme, and the launcher's keys. */
export function playHint(t: Theme, mac = false) { // drawn as on a Mac, only the apps answer: Start, quick settings and the launcher are Windows only
  const bar = partOf(t, "taskbar"), clock = !mac && !!partOf(t, "notifications") && !!bar && taskbarItems(bar).includes("clock"); // pressable only where the taskbar draws a clock
  const s = ["an app", !mac && partOf(t, "start") && "Start", !mac && partOf(t, "tray") && "Quick settings", clock && "the clock"].filter(Boolean) as string[], l = mac ? undefined : partOf(t, "launcher");
  const what = s.length === 1 ? `Click ${s[0]} to try it.` : `Click ${s.slice(0, -1).join(", ")} or ${s[s.length - 1]} to try them.`;
  return l ? `${what} ${HOTKEY[l.props.hotkey]} opens the launcher.` : what;
}

/** An open window shows the theme's border and corners, or Windows' plain ones when the theme sets none. Drawn only, never saved. */
export const withWindow = (t: Theme, pop?: Popup): Theme => (pop === "windows" && !t.windows ? { ...t, windows: { border: "{color.surface}", corners: "default" } } : t);

/*
 * The volume icon answers a scroll, as Windows does with the Windhawk mod many people install for it (feature demand 6):
 * 2 per wheel notch, from 0 to 100, with a small flyout that says the level. A preview only: the computer's volume stays.
 */
export const VOLUME_START = 50, VOLUME_STEP = 2, FLYOUT_MS = 1500;
const NOTCH = 100; // the deltaY of one mouse wheel notch; a touchpad's small deltas add up to it
const clampVol = (n: number) => Math.min(100, Math.max(0, n));
const VOLUME_KEYS: Record<string, (v: number) => number> = {
  ArrowUp: (v) => v + VOLUME_STEP, ArrowRight: (v) => v + VOLUME_STEP, ArrowDown: (v) => v - VOLUME_STEP, ArrowLeft: (v) => v - VOLUME_STEP,
  PageUp: (v) => v + 10, PageDown: (v) => v - 10, Home: () => 0, End: () => 100,
};

function useVolume(muted: boolean, unmute: () => void) {
  const [vol, setVol] = useState(VOLUME_START), [shown, setShown] = useState(false), timer = useRef(0), acc = useRef(0), level = useRef(VOLUME_START);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (next: (v: number) => number) => {
    level.current = clampVol(next(level.current)); setVol(level.current); setShown(true);
    announceVolume(level.current, false); // the island, when the theme has one, shows it; a turn of the wheel also unmutes, just below
    if (muted) unmute(); // as on Windows: a turn of the wheel brings the sound back
    clearTimeout(timer.current); timer.current = window.setTimeout(() => setShown(false), FLYOUT_MS);
  };
  const onWheel = (e: WheelEvent) => {
    const dy = e.deltaY * (e.deltaMode === 1 ? NOTCH / 3 : e.deltaMode === 2 ? NOTCH : 1); // Firefox counts 3 lines a notch; pages count one each
    if (dy * acc.current < 0) acc.current = 0; // a turn the other way starts fresh: no half notch left over from before
    acc.current += dy;
    const notches = Math.trunc(acc.current / NOTCH);
    if (!notches) return;
    acc.current -= notches * NOTCH;
    set((v) => v - notches * VOLUME_STEP); // up (negative deltaY) is louder
  };
  const onKeyDown = (e: KeyEvent) => { // with Alt, Ctrl or Win held the keys are the browser's (Alt + Left goes back)
    const f = e.altKey || e.ctrlKey || e.metaKey ? undefined : VOLUME_KEYS[e.key];
    if (f) { e.preventDefault(); set(f); }
  };
  return { vol, shown, onWheel, onKeyDown };
}

/** The level, drawn the way Windows shows it: a speaker, a bar and the number. Its words are on the slider, so this is hidden. */
function VolumeFlyout({ vol, muted, near, below, width }: { vol: number; muted: boolean; near: CSSProperties; below: boolean; width: number }) {
  const Icon = muted || vol === 0 ? VolumeX : vol < 34 ? Volume : vol < 67 ? Volume1 : Volume2;
  const l = Number(near.left), w = Number(near.width), t = Number(near.top), h = Number(near.height), fw = 196;
  const left = Math.min(Math.max(8, l + w / 2 - fw / 2), width - fw - 8), me = useRef<HTMLDivElement>(null), [drop, setDrop] = useState(0);
  useLayoutEffect(() => { // the bar of the trial or View full size sits on top of the desktop: never cover its buttons, go below it
    const el = me.current, bar = el?.closest('[role="dialog"]')?.querySelector(".trial-bar");
    if (!el || !bar) return;
    const a = el.getBoundingClientRect(), b = bar.getBoundingClientRect(), hit = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    if (hit) setDrop((d) => d + b.bottom + 8 - a.top);
  }, [vol, left, below]);
  return (
    <div ref={me} data-volume-flyout aria-hidden className="pointer-events-none absolute z-10 flex items-center gap-3 rounded-xl border border-white/15 bg-neutral-950/80 px-3.5 py-2.5 text-[13px] font-medium tabular-nums text-white shadow-[0_12px_32px_rgba(0,0,0,.45)] backdrop-blur-xl"
      style={{ width: fw, left, ...(below ? { top: t + h + 10 + drop } : { top: t - 10 + drop, transform: "translateY(-100%)" }) }}>
      <Icon className="size-4 flex-none" />
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-white" style={{ width: `${vol}%` }} /></span>
      <span className="w-7 text-right">{vol}</span>
    </div>
  );
}

/** Real buttons over the drawn Start, tray, search, apps and window close, each at least 24 px. */
export function Spots({ t, pop, onPick, onToggle }: { t: Theme; pop?: Popup; onPick: (act: Act, from: HTMLElement) => void; onToggle?: (k: Toggle, on?: boolean) => void }) {
  const mac = useOs() === "mac";
  const [spots, setSpots] = useState<Spot[]>([]), [win, setWin] = useState<string>(), mark = useRef<HTMLSpanElement>(null); // win: the app that opened the window
  const ons = useContext(TogglesCtx), muted = !ons.has("volume"), canToggle = !!onToggle;
  // the sound is set on, not flipped, when a scroll unmutes: two quick notches mustn't mute it again
  const [stageW, setStageW] = useState(0), volume = useVolume(muted, () => onToggle?.("volume", true)), tray = !mac && !!partOf(t, "tray"), below = partOf(t, "taskbar")?.props.position === "top";
  useLayoutEffect(() => {
    const el = mark.current?.parentElement; // the box around the preview: its ref would only be set after this runs
    if (!el) return;
    const find = () => {
      const o = el.getBoundingClientRect(), all = (s: string) => [...el.querySelectorAll(s)], out: Spot[] = [];
      const box = (els: Element[]): CSSProperties => { // around all of them, grown to 24 px from its centre
        const r = els.map((e) => e.getBoundingClientRect()), l = Math.min(...r.map((b) => b.left)), tp = Math.min(...r.map((b) => b.top));
        const rt = Math.max(...r.map((b) => b.right)), bt = Math.max(...r.map((b) => b.bottom)), w = Math.max(24, rt - l), h = Math.max(24, bt - tp);
        return { left: (l + rt - w) / 2 - o.left, top: (tp + bt - h) / 2 - o.top, width: w, height: h };
      };
      const add = (sel: string, key: string, label: string, act: Act, has = true) => { const e = all(sel); if (e.length && has) out.push({ key, label, act, box: box([e[0]]) }); };
      if (pop !== "start" && pop !== "tray" && pop !== "launcher" && pop !== "notifications" && pop !== "overflow") { // a panel sits on top: what's under it can't be pressed
        add('[data-part="taskbar"] [data-item="apps"]', "apps", "Open an app", "windows"); // the apps group or pill: any items can be unticked, so each is looked for
        all('[data-part="dock"] > span:not([aria-hidden])').forEach((e, i) => out.push({ key: `dock${i}`, label: `Dock icon ${i + 1}`, act: "windows", box: box([e]) }));
      }
      // drawn after the apps so they sit on top: in the pills look Start is an icon inside the apps pill
      add('[data-part="taskbar"] [data-item="start"]', "start", "Start", "start", !mac && !!partOf(t, "start"));
      add('[data-part="taskbar"] [data-item="search"]', "search", "Search", "launcher", !mac && !!partOf(t, "launcher"));
      add('[data-part="taskbar"] [data-item="clock"]', "clock", "Clock and notifications", "notifications", !mac && !!partOf(t, "notifications")); // the clock opens the panel, as on Windows 11
      add('[data-part="taskbar"] [data-item="tray"]', "tray", "Quick settings", "tray", !mac && !!partOf(t, "tray"));
      add('[data-part="taskbar"] [data-toggle="volume"]', "volume", "Volume", "tray", !mac); // after the tray, so it sits on top of it in the bar look
      add('[data-part="taskbar"] [data-tray-chevron]', "overflow", "Show hidden icons", "overflow"); // after the tray and volume, so it sits on top; on a Mac too, other apps' icons aren't Windows only
      add('[data-part="window"] [data-item="close"]', "close", "Close window", "close");
      if (pop === "tray" && canToggle) all('[data-part="tray"] [data-switch]').forEach((e) => { // last, so they sit on top
        const k = e.getAttribute("data-switch") as Toggle;
        out.push({ key: `switch-${k}`, label: TOGGLE[k].label, act: "tray", toggle: k, box: box([e]) });
      });
      setSpots(out); setStageW(o.width);
    };
    find();
    // the clock's text and a late font move the tray and apps without resizing the stage, so each drawn group is watched too
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(find) : null;
    [el, ...el.querySelectorAll('[data-part="taskbar"] > *, [data-part="dock"]')].forEach((e) => ro?.observe(e));
    document.fonts?.ready.then(find);
    return () => ro?.disconnect();
  }, [t, pop, mac, canToggle]);
  return <>
    <span ref={mark} hidden />
    {spots.map((s) => s.key === "volume" ? (
    <div key={s.key} role="slider" tabIndex={0} aria-label="Volume" aria-valuemin={0} aria-valuemax={100} aria-valuenow={volume.vol}
      aria-valuetext={muted || volume.vol === 0 ? "Muted" : `${volume.vol}%`} aria-description="Preview only, your computer's volume stays as it is. Scroll or use the arrow keys."
      onWheel={volume.onWheel}
      onKeyDown={(e) => { if (tray && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); onPick("tray", e.currentTarget); } else volume.onKeyDown(e); }}
      onClick={(e) => { e.stopPropagation(); if (tray) onPick("tray", e.currentTarget); }} // as on Windows, a click (or Enter) opens Quick settings
      className="absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:shadow-[inset_0_0_0_4px_rgb(0_0_0/0.75)] forced-colors:focus-visible:outline-[Highlight]" style={s.box} />
    ) : s.toggle ? (
    <button key={s.key} type="button" aria-label={s.label} aria-pressed={ons.has(s.toggle)} onClick={(e) => { e.stopPropagation(); onToggle?.(s.toggle!); }}
      className="absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:shadow-[inset_0_0_0_4px_rgb(0_0_0/0.75)] forced-colors:focus-visible:outline-[Highlight]" style={s.box} />
    ) : (
    <button key={s.key} type="button" aria-label={s.label} aria-expanded={s.act === "start" || s.act === "tray" || s.act === "launcher" || s.act === "overflow" || s.act === "notifications" ? pop === s.act : s.act === "windows" ? pop === "windows" && win === s.key : undefined}
      onClick={(e) => { e.stopPropagation(); if (s.act === "windows") setWin(s.key); onPick(s.act, e.currentTarget); }}
      className="absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:shadow-[inset_0_0_0_4px_rgb(0_0_0/0.75)] forced-colors:focus-visible:outline-[Highlight]" style={s.box} />
    ))}
    {volume.shown && !partOf(t, "island")?.props.shows.includes("volume") /* the island is the flyout then */ && spots.some((s) => s.key === "volume") && <VolumeFlyout vol={volume.vol} muted={muted} near={spots.find((s) => s.key === "volume")!.box} below={below} width={stageW} />}
  </>;
}
