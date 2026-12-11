import { useEffect, useState, type CSSProperties } from "react";
import { BatteryCharging, BatteryFull, BatteryLow, BatteryMedium, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Moon, Music2, Pause, Play, SkipBack, SkipForward, StickyNote, Sun } from "lucide-react";
import { FONT, place, px } from "./frame";
import { resolve, type Theme, type UiFont } from "./schema/theme";
import type { WidgetProps } from "./schema/widgets";
import { sky, toF, useWeather, type Sky } from "./weather";
import { isLive, press, useNowPlaying, type MediaAction } from "./system-media";

/*
 * How each widget looks on the desktop, in its three looks. Drawn by the app; nothing here runs code from a theme.
 * What the app can't know yet says so (no media until the desktop app reads it, no battery where the browser hides it),
 * instead of showing made-up numbers.
 */
export type WidgetPart = { id: string; frame: Parameters<typeof place>[0]; style: { background: string; text: string; accent: string; radius: string | number; font: string }; props: WidgetProps };

const SKY: Record<Sky, typeof Sun> = { clear: Sun, partly: CloudSun, cloudy: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, snow: CloudSnow, storm: CloudLightning };
const i = (n: number, color?: string): CSSProperties => ({ width: px(n), height: px(n), flex: "none", color });
const dayName = (iso: string, long = false) => new Date(`${iso}T12:00:00`).toLocaleDateString([], { weekday: long ? "long" : "short" });

export function useBattery() { // the island reads it too
  const [b, setB] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    type Bat = EventTarget & { level: number; charging: boolean };
    const get = (navigator as { getBattery?: () => Promise<Bat> }).getBattery;
    if (!get) return; // Firefox and Safari don't say
    let bat: Bat | undefined, on = true;
    const read = () => bat && on && setB({ level: Math.round(bat.level * 100), charging: bat.charging });
    get.call(navigator).then((x) => { bat = x; read(); x.addEventListener("levelchange", read); x.addEventListener("chargingchange", read); }).catch(() => {});
    return () => { on = false; bat?.removeEventListener("levelchange", read); bat?.removeEventListener("chargingchange", read); };
  }, []);
  return b;
}

/** Example weather for the look cards only, so the three looks differ before a city is chosen. Never drawn on the desktop. */
function sampleWeather() {
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
  return { place: { name: "Example city" }, weather: { now: { temp: 21, code: 1, day: true }, days: [1, 2, 61, 0].map((code, n) => ({ date: day(n), code, high: 22 - n, low: 13 - n })) } };
}

function Weather({ p, accent, sample }: { p: Extract<WidgetProps, { kind: "weather" }>; accent: string; sample?: boolean }) {
  const real = useWeather();
  useEffect(() => {
    const go = () => void useWeather.getState().refresh();
    go();
    const id = setInterval(go, 10 * 60_000);
    return () => clearInterval(id);
  }, [real.place]);
  const { place: city, weather } = sample && !(real.place && real.weather) ? sampleWeather() : real;
  const t = (c: number) => `${Math.round(p.units === "f" ? toF(c) : c)}°`;
  if (!city || !weather) return (
    <div className="flex h-full flex-col justify-center" style={{ gap: px(6) }}>
      <CloudSun aria-hidden style={i(p.look === "small" ? 26 : 34, accent)} />
      <span style={{ fontSize: px(13), opacity: 0.8 }}>{city ? "Getting the weather…" : "Choose a city in the widget's settings"}</span>
    </div>
  );
  const now = sky(weather.now.code), Icon = now.sky === "clear" && !weather.now.day ? Moon : SKY[now.sky];
  if (p.look === "small") return (
    <div className="flex h-full items-center" style={{ gap: px(12) }}>
      <Icon aria-hidden style={i(34, accent)} />
      <span className="flex flex-col"><span style={{ fontSize: px(26), fontWeight: 600, lineHeight: 1 }}>{t(weather.now.temp)}</span><span style={{ fontSize: px(12), opacity: 0.75 }}>{city.name}</span></span>
    </div>
  );
  if (p.look === "bold") return (
    <div className="flex h-full flex-col justify-between">
      <span style={{ fontSize: px(13), opacity: 0.8 }}>{city.name}</span>
      <span className="flex items-end justify-between"><span style={{ fontSize: px(64), fontWeight: 300, lineHeight: 0.9 }}>{t(weather.now.temp)}</span><Icon aria-hidden style={i(44, accent)} /></span>
      <span style={{ fontSize: px(13) }}>{now.label}</span>
    </div>
  );
  return (
    <div className="flex h-full flex-col" style={{ gap: px(10) }}>
      <div className="flex items-center justify-between">
        <span className="flex flex-col"><span style={{ fontSize: px(13), opacity: 0.8 }}>{city.name}</span><span style={{ fontSize: px(34), fontWeight: 600, lineHeight: 1.1 }}>{t(weather.now.temp)}</span><span style={{ fontSize: px(12), opacity: 0.8 }}>{now.label}</span></span>
        <Icon aria-hidden style={i(46, accent)} />
      </div>
      <div className="mt-auto grid grid-cols-4" style={{ gap: px(6), paddingTop: px(8), borderTop: "1px solid currentColor", borderColor: "color-mix(in srgb, currentColor 15%, transparent)" }}>
        {weather.days.slice(0, 4).map((d) => { const D = SKY[sky(d.code).sky]; return (
          <span key={d.date} className="flex flex-col items-center" style={{ gap: px(3), fontSize: px(11) }}>
            <span style={{ opacity: 0.75 }}>{dayName(d.date)}</span><D aria-hidden style={i(16, accent)} /><span>{t(d.high)} <span style={{ opacity: 0.6 }}>{t(d.low)}</span></span>
          </span>
        ); })}
      </div>
    </div>
  );
}

export function Calendar({ p, accent, now, bg }: { p: Extract<WidgetProps, { kind: "calendar" }>; accent: string; now: Date; bg: string }) {
  const month = now.toLocaleDateString([], { month: "long" });
  if (p.look === "small") return (
    <div className="flex h-full flex-col justify-center">
      <span style={{ fontSize: px(12), color: accent, fontWeight: 600 }}>{now.toLocaleDateString([], { weekday: "long" })}</span>
      <span style={{ fontSize: px(40), fontWeight: 600, lineHeight: 1 }}>{now.getDate()}</span>
    </div>
  );
  if (p.look === "bold") return (
    <div className="flex h-full flex-col justify-between">
      <span style={{ fontSize: px(13), opacity: 0.8 }}>{now.getFullYear()}</span>
      <span style={{ fontSize: px(44), fontWeight: 700, lineHeight: 0.95 }}>{month}</span>
      <span style={{ fontSize: px(14) }}>{now.toLocaleDateString([], { weekday: "long", day: "numeric" })}</span>
    </div>
  );
  const first = new Date(now.getFullYear(), now.getMonth(), 1), days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const shift = (first.getDay() - (p.weekStart === "monday" ? 1 : 0) + 7) % 7;
  const heads = Array.from({ length: 7 }, (_, k) => new Date(2024, 0, (p.weekStart === "monday" ? 1 : 7) + k).toLocaleDateString([], { weekday: "narrow" })); // 1 Jan 2024 was a Monday
  return (
    <div className="flex h-full flex-col" style={{ gap: px(6) }}>
      <span style={{ fontSize: px(14), fontWeight: 600 }}>{month} {now.getFullYear()}</span>
      <div className="grid grid-cols-7 text-center" style={{ gap: px(2), fontSize: px(10) }}>
        {heads.map((h, k) => <span key={`h${k}`} style={{ opacity: 0.6 }}>{h}</span>)}
        {Array.from({ length: shift }, (_, k) => <span key={`s${k}`} />)}
        {Array.from({ length: days }, (_, k) => (
          <span key={k} data-today={k + 1 === now.getDate() || undefined} className="grid place-items-center" style={{ height: px(16), borderRadius: 99, ...(k + 1 === now.getDate() && { background: accent, color: bg, fontWeight: 600 }) }}>{k + 1}</span>
        ))}
      </div>
    </div>
  );
}

/** Whole days from today to the date, counting today as 0. */
export const daysTo = (date: string, now: Date) => Math.round((new Date(`${date}T00:00:00`).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);

function Countdown({ p, accent, now }: { p: Extract<WidgetProps, { kind: "countdown" }>; accent: string; now: Date }) {
  const n = daysTo(p.date, now), what = n > 1 ? `${n} days` : n === 1 ? "1 day" : n === 0 ? "Today" : `${-n} day${n === -1 ? "" : "s"} ago`;
  const when = new Date(`${p.date}T12:00:00`).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
  if (p.look === "small") return (
    <div className="flex h-full flex-col justify-center"><span style={{ fontSize: px(24), fontWeight: 600, color: accent, lineHeight: 1.1 }}>{what}</span><span style={{ fontSize: px(12), opacity: 0.8 }}>{p.label}</span></div>
  );
  if (p.look === "bold") return (
    <div className="flex h-full flex-col justify-center" style={{ gap: px(4) }}>
      <span style={{ fontSize: px(60), fontWeight: 700, lineHeight: 0.9, color: accent }}>{n > 0 ? n : what}</span>
      <span style={{ fontSize: px(14) }}>{n > 0 ? `${n === 1 ? "day" : "days"} until ${p.label}` : p.label}</span>
    </div>
  );
  return (
    <div className="flex h-full flex-col justify-between">
      <span style={{ fontSize: px(14), fontWeight: 600 }}>{p.label}</span>
      <span style={{ fontSize: px(36), fontWeight: 600, color: accent, lineHeight: 1 }}>{what}</span>
      <span style={{ fontSize: px(12), opacity: 0.75 }}>{when}</span>
    </div>
  );
}

function Note({ p, accent }: { p: Extract<WidgetProps, { kind: "note" }>; accent: string }) {
  const text = p.text || "Write your note in the widget's settings";
  if (p.look === "bold") return <p className="flex h-full items-center" style={{ fontSize: px(22), fontWeight: 600, lineHeight: 1.25, margin: 0, overflow: "hidden" }}>{text}</p>;
  return (
    <div className="flex h-full flex-col" style={{ gap: px(6) }}>
      {p.look === "detailed" && <span className="flex items-center" style={{ gap: px(6), fontSize: px(12), color: accent, fontWeight: 600 }}><StickyNote aria-hidden style={i(14)} />Note</span>}
      <p style={{ fontSize: px(p.look === "small" ? 13 : 14), lineHeight: 1.4, margin: 0, overflow: "hidden", whiteSpace: "pre-wrap", opacity: p.text ? 1 : 0.7 }}>{text}</p>
    </div>
  );
}

function Battery({ p, accent }: { p: Extract<WidgetProps, { kind: "battery" }>; accent: string }) {
  const b = useBattery();
  if (!b) return <div className="flex h-full items-center" style={{ gap: px(10), fontSize: px(13), opacity: 0.8 }}><BatteryMedium aria-hidden style={i(26)} />This computer doesn't share its battery level here</div>;
  const Icon = b.charging ? BatteryCharging : b.level > 70 ? BatteryFull : b.level > 25 ? BatteryMedium : BatteryLow;
  if (p.look === "small") return <div className="flex h-full items-center" style={{ gap: px(10) }}><Icon aria-hidden style={i(30, accent)} /><span style={{ fontSize: px(24), fontWeight: 600 }}>{b.level}%</span></div>;
  if (p.look === "bold") return <div className="flex h-full flex-col justify-center"><span style={{ fontSize: px(60), fontWeight: 700, lineHeight: 0.9 }}>{b.level}%</span><span style={{ fontSize: px(13), opacity: 0.8 }}>{b.charging ? "Charging" : "On battery"}</span></div>;
  return (
    <div className="flex h-full flex-col justify-center" style={{ gap: px(8) }}>
      <span className="flex items-center justify-between" style={{ fontSize: px(13) }}><span>{b.charging ? "Charging" : "On battery"}</span><span style={{ fontWeight: 600 }}>{b.level}%</span></span>
      <span style={{ height: px(10), borderRadius: 99, background: "color-mix(in srgb, currentColor 15%, transparent)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${b.level}%`, background: accent, borderRadius: 99 }} /></span>
    </div>
  );
}

function Media({ p, accent }: { p: Extract<WidgetProps, { kind: "media" }>; accent: string }) {
  // on the desktop: what Windows says is playing, and buttons that work (the desk takes the pointer over this widget only);
  // in the preview: "Nothing playing" and buttons drawn faint, as nothing can be pressed there
  const song = useNowPlaying(), live = isLive();
  const btn = (a: MediaAction, I: typeof Pause, size: number, label: string) => live
    ? <button type="button" aria-label={label} onClick={() => press(a)} className="grid place-items-center" style={{ background: "none", border: 0, padding: px(4), color: "inherit", cursor: "pointer" }}><I aria-hidden style={i(size)} /></button>
    : <I aria-hidden style={i(size)} />;
  const controls = <span className="flex items-center" style={{ gap: px(live ? 4 : 12), opacity: live ? 0.9 : 0.55 }}>
    {btn("previous", SkipBack, 14, "Previous")}{btn("toggle", song?.playing ? Pause : Play, 18, song?.playing ? "Pause" : "Play")}{btn("next", SkipForward, 14, "Next")}</span>;
  const title = song?.title ?? "Nothing playing";
  const sub = song ? (song.artist || (song.playing ? "Playing" : "Paused")) : live ? "Play music in any app and it shows here" : "Music shows here once the desktop app can read it";
  if (p.look === "small") return <div className="flex h-full items-center justify-between" style={{ gap: px(10) }}><span className="flex min-w-0 items-center" style={{ gap: px(8), fontSize: px(13) }}><Music2 aria-hidden style={i(18, accent)} /><span className="truncate">{title}</span></span>{controls}</div>;
  return (
    <div className={`flex h-full ${p.look === "bold" ? "flex-col justify-between" : "items-center"}`} style={{ gap: px(12) }}>
      <span className="grid place-items-center" style={{ width: px(p.look === "bold" ? 64 : 52), height: px(p.look === "bold" ? 64 : 52), borderRadius: px(10), background: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 30%, transparent))`, flex: "none" }}><Music2 aria-hidden style={i(22)} /></span>
      <span className="flex min-w-0 flex-1 flex-col" style={{ gap: px(6) }}><span className="truncate" style={{ fontSize: px(14), fontWeight: 600 }}>{title}</span><span className="truncate" style={{ fontSize: px(11), opacity: 0.7 }}>{sub}</span>{controls}</span>
    </div>
  );
}

/** One widget, where its frame puts it, in its theme colours. */
/** sample: the look cards on the Widgets page, which show example weather until a city is chosen. */
export function WidgetView({ t, w, now, selected, sample }: { t: Theme; w: WidgetPart; now: Date; selected?: boolean; sample?: boolean }) {
  const bg = resolve(t, w.style.background), text = resolve(t, w.style.text), accent = resolve(t, w.style.accent), r = Number(resolve(t, w.style.radius));
  const p = w.props;
  return (
    <div data-part="widget" data-widget={p.kind} data-id={w.id} className="overflow-hidden" style={{
      ...place(w.frame), textAlign: "left", boxSizing: "border-box", color: text, fontFamily: FONT[resolve(t, w.style.font) as UiFont] ?? FONT.system,
      padding: px(16), background: `${bg}d9`, borderRadius: px(r + 4), boxShadow: `inset 0 0 0 1px ${text}1f, 0 ${px(12)} ${px(32)} rgba(0,0,0,.28)`, backdropFilter: "blur(16px)",
      ...(selected && { outline: `${px(2)} solid ${accent}`, outlineOffset: px(3) }),
    }}>
      {p.kind === "weather" ? <Weather p={p} accent={accent} sample={sample} />
        : p.kind === "calendar" ? <Calendar p={p} accent={accent} now={now} bg={bg} />
        : p.kind === "countdown" ? <Countdown p={p} accent={accent} now={now} />
        : p.kind === "note" ? <Note p={p} accent={accent} />
        : p.kind === "battery" ? <Battery p={p} accent={accent} />
        : <Media p={p} accent={accent} />}
    </div>
  );
}
