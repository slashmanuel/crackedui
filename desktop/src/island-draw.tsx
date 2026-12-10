import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BatteryCharging, BatteryFull, BatteryLow, BatteryMedium, Music2, Volume, Volume1, Volume2, VolumeX } from "lucide-react";
import { place, px } from "./frame";
import { canAnimate, EASE_OUT, reduced } from "./motion";
import { useBattery } from "./widgets-draw";
import { resolve, type IslandComponent, type Theme } from "./schema/theme";
import { isLive, press, useLoudness, useNowPlaying } from "./system-media";

/*
 * The island: a small pill that grows for a moment to show what changed, then shrinks back. At rest it only draws glyphs for
 * what it watches. Nothing here is invented: on the desktop the music and volume come from Windows (system-media.ts) and a
 * click on the pill plays or pauses; in the preview the volume is the preview's own level and the music says "Nothing playing".
 * The battery is what the browser reports.
 */
export const ISLAND_HOLD_MS = 2000;
/** The biggest the island grows, in screen px: the page and the tests keep other parts clear of this box. */
export const ISLAND_MAX = { w: 308, h: 44 }; // all three things, with the 14 px gaps between them
const REST_H = 28, OPEN_H = 44, GLYPH = 14;
/** Room each thing needs when pointed at: the words "Nothing playing", a level, a percentage. */
const ITEM_W = { media: 126, volume: 60, battery: 66 } as const;
const FLASH_W = 196;

/* ---------- the volume, shared with the full-size view (desktop-play.tsx) through a tiny store ---------- */
type Vol = { level: number; muted: boolean };
let state = { vol: null as Vol | null, n: 0 };
const subs = new Set<() => void>();
/** The volume changed on the taskbar's volume icon: the island shows it, as a phone does. */
export function announceVolume(level: number, muted: boolean) {
  state = { vol: { level, muted }, n: state.n + 1 };
  subs.forEach((f) => f());
}
const useVolumeStore = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

type Flash = { kind: "volume" } | { kind: "media" } | { kind: "battery"; why: "Charging" | "On battery" | "Battery low" };
const LOW = 20;

const volumeIcon = (v: Vol) => (v.muted || v.level === 0 ? VolumeX : v.level < 34 ? Volume : v.level < 67 ? Volume1 : Volume2);
const batteryIcon = (b: { level: number; charging: boolean }) => (b.charging ? BatteryCharging : b.level > 70 ? BatteryFull : b.level > 25 ? BatteryMedium : BatteryLow);

export function IslandView({ t, p }: { t: Theme; p: IslandComponent }) {
  const bg = resolve(t, p.style.background), accent = resolve(t, p.style.accent), text = resolve(t, p.style.text);
  const { shows, expandOnHover } = p.props;
  const { vol: shared, n } = useVolumeStore(), bat = useBattery(), loud = useLoudness(), song = useNowPlaying();
  const vol = loud ?? shared; // on the desktop, Windows' own volume
  const [flash, setFlash] = useState<Flash | null>(null), [hover, setHover] = useState(false);
  const timer = useRef(0), shown = useRef<Flash | null>(null), seen = useRef(n), last = useRef(bat), body = useRef<HTMLSpanElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // what shows first when two things change at once: a lower place in `shows` wins, and the same kind just starts its 2 seconds again
  const grow = (f: Flash) => {
    if (!shows.includes(f.kind) || (shown.current && shows.indexOf(shown.current.kind) < shows.indexOf(f.kind))) return;
    shown.current = f; setFlash(f);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { shown.current = null; setFlash(null); }, ISLAND_HOLD_MS);
  };
  useEffect(() => { if (n !== seen.current) { seen.current = n; grow({ kind: "volume" }); } }); // only a change made while this island is on screen
  const heard = useRef(false), track = useRef<string | null>(null);
  useEffect(() => { // Windows' volume changed: the first reading is only remembered
    if (!loud) return;
    if (heard.current) grow({ kind: "volume" });
    heard.current = true;
  }, [loud?.level, loud?.muted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // a new song started: the island shows its name for a moment, as a phone does
    const k = song?.playing ? `${song.title}
${song.artist}` : null, was = track.current;
    track.current = k;
    if (k && k !== was) grow({ kind: "media" });
  }, [song?.title, song?.artist, song?.playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // charging started or stopped, or the level fell to low; the first reading is only remembered
    const was = last.current;
    last.current = bat;
    if (!bat || !was) return;
    if (bat.charging !== was.charging) grow({ kind: "battery", why: bat.charging ? "Charging" : "On battery" });
    else if (!bat.charging && bat.level <= LOW && was.level > LOW) grow({ kind: "battery", why: "Battery low" });
  }, [bat?.charging, bat?.level]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = flash ? flash.kind : expandOnHover && hover ? "hover" : "rest";
  const glyphs = shows.filter((k) => k !== "battery" || bat);
  const width = open === "rest" ? 22 + Math.max(1, glyphs.length) * (GLYPH + 8) : flash ? FLASH_W : 28 + shows.reduce((s, k) => s + ITEM_W[k], 0) + (shows.length - 1) * 14;
  const lowNow = !!bat && !bat.charging && bat.level <= LOW;
  useEffect(() => { // the words fade in a beat after the pill starts to grow; with reduced motion the fade is all there is
    const el = body.current;
    if (open !== "rest" && canAnimate(el)) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced() ? 150 : 220, delay: reduced() ? 0 : 90, easing: EASE_OUT, fill: "backwards" });
  }, [open, flash?.kind === "battery" ? flash.why : ""]); // eslint-disable-line react-hooks/exhaustive-deps

  // the pill grows by transform only (opacity does the words): it is laid out at its new size and scaled from the old one, from the top centre
  const size = useRef({ w: width, h: open === "rest" ? REST_H : OPEN_H });
  useLayoutEffect(() => {
    const el = me.current, h = open === "rest" ? REST_H : OPEN_H, was = size.current;
    size.current = { w: width, h };
    if (!canAnimate(el) || reduced() || (was.w === width && was.h === h)) return; // reduced motion: it jumps, the words still fade
    const at = getComputedStyle(el).transform.replace("none", ""); // keeps the centring the frame already puts in transform
    el.animate([{ transform: `${at} scale(${was.w / width}, ${was.h / h})` }, { transform: at || "none" }], { duration: 420, easing: EASE_OUT });
  }, [width, open]);

  // the bar of the trial or View full size sits on top of the desktop: when it would cover the pill, the pill goes just below it, as the volume flyout did
  const me = useRef<HTMLDivElement>(null), [drop, setDrop] = useState(0);
  useLayoutEffect(() => {
    const el = me.current, bar = el?.closest('[role="dialog"]')?.querySelector(".trial-bar");
    if (!el || !bar) return setDrop(0);
    const fit = () => setDrop((d) => {
      const a = el.getBoundingClientRect(), b = bar.getBoundingClientRect(), top = a.top - d;
      return a.left < b.right && a.right > b.left && top < b.bottom + 8 && top + a.height > b.top ? Math.max(0, b.bottom + 8 - top) : 0;
    });
    fit();
    bar.addEventListener("animationend", fit); // the bar slides in after the desktop is drawn
    return () => bar.removeEventListener("animationend", fit);
  }, [open, width]);

  const icon = (I: typeof Music2, color?: string) => <I aria-hidden style={{ width: px(GLYPH), height: px(GLYPH), flex: "none", color }} />;
  const VolIcon = volumeIcon(vol ?? { level: 50, muted: false });
  const BatIcon = bat ? batteryIcon(bat) : BatteryMedium;
  const songName = song ? (song.artist ? `${song.title} by ${song.artist}` : song.title) : "Nothing playing";
  const row = (k: (typeof shows)[number]) => k === "media" ? <span key={k} className="flex items-center" style={{ gap: px(6), maxWidth: px(ITEM_W.media) }}>{icon(Music2, accent)}<span className="truncate">{song ? song.title : "Nothing playing"}</span></span>
    : k === "volume" ? <span key={k} className="flex items-center" style={{ gap: px(6) }}>{icon(VolIcon, accent)}{vol ? (vol.muted ? "Muted" : vol.level) : "Volume"}</span>
    : <span key={k} className="flex items-center" style={{ gap: px(6) }}>{icon(BatIcon, accent)}{bat ? `${bat.level}%` : "No battery info"}</span>;
  const content = open === "rest"
    ? <>{glyphs.map((k) => k === "media" ? <span key={k} className="flex">{icon(Music2, song?.playing ? accent : `${text}b3`)}</span> : k === "volume" ? <span key={k} className="flex">{icon(VolIcon, `${text}b3`)}</span>
        : <span key={k} className="flex">{icon(BatIcon, lowNow ? accent : `${text}b3`)}</span>)}
      {!glyphs.length && <span style={{ width: px(6), height: px(6), borderRadius: 99, background: accent }} />}</>
    : flash?.kind === "volume" && vol ? <>
        {icon(volumeIcon(vol), accent)}
        <span className="flex-1 overflow-hidden" style={{ height: px(4), borderRadius: 99, background: `${text}33` }}><span className="block h-full" style={{ width: `${vol.muted ? 0 : vol.level}%`, borderRadius: 99, background: accent }} /></span>
        <span className="tabular-nums" style={{ minWidth: px(22), textAlign: "right" }}>{vol.muted ? "Muted" : vol.level}</span></>
    : flash?.kind === "media" && song ? <>{icon(Music2, accent)}<span className="min-w-0 flex-1 truncate text-left">{songName}</span></>
    : flash?.kind === "battery" && bat ? <>{icon(batteryIcon(bat), accent)}<span className="flex-1 text-left">{flash.why}</span><span className="tabular-nums">{bat.level}%</span></>
    : <>{shows.map(row)}</>;

  return (
    <div ref={me} data-part="island" data-state={open} aria-hidden onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
      onClick={() => { if (isLive() && song && shows.includes("media")) press("toggle"); }}
      // origin top centre so it grows downwards, as it sits at the top of the screen
      className="flex items-center justify-center overflow-hidden"
      style={{
        ...place({ ...p.frame, width: width, height: open === "rest" ? REST_H : OPEN_H }), cursor: isLive() && song && shows.includes("media") ? "pointer" : undefined, minWidth: "24px", minHeight: "24px", transformOrigin: "50% 0", translate: drop ? `0 ${drop}px` : undefined, color: text, fontSize: px(12), fontWeight: 600, whiteSpace: "nowrap",
        gap: px(8), padding: `0 ${px(14)}`, borderRadius: 999, background: `${bg}f2`, backdropFilter: "blur(14px)",
        boxShadow: `inset 0 0 0 1px ${text}1f, 0 ${px(6)} ${px(18)} rgba(0,0,0,.3)`,
      }}>
      <span ref={body} className="flex w-full items-center justify-center" style={{ gap: px(open === "rest" ? 8 : 14) }}>{content}</span>
    </div>
  );
}
