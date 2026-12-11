import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BatteryMedium, CalendarDays, Clock3, CloudSun, Hourglass, Link2, Music2, StickyNote, Trash2, type LucideIcon } from "lucide-react";
import { byId } from "./modules";
import { Header } from "./pages";
import { useDraft } from "./theme-state";
import { Preview, Row, Segmented, Stage } from "./preview";
import { EditBar } from "./edit-bar";
import { ColourInput, FontSelect, INSPECTORS, Linkable, Num, type Edit } from "./studio";
import { Spot } from "./shell-parts";
import { WidgetView, type WidgetPart } from "./widgets-draw";
import { MAX_WIDGETS, WIDGET_NAME, WidgetKind, type WidgetLook, type WidgetProps } from "./schema/widgets";
import { resolve, type Anchor, type Theme, type UiFont, type WidgetComponent } from "./schema/theme";
import { fetchWidget, readWidget, type WidgetFile } from "./widget-link";
import { findCity, useWeather, type Place } from "./weather";
import { HIDDEN } from "./schema/text";

/** Typed text without control or hidden characters, which a theme refuses; a line break becomes a space. */
const clean = (v: string) => v.replace(/[\u0000-\u0009\u000b-\u001f]/g, "").replace(/\n/g, " ").replace(new RegExp(HIDDEN.source, "gu"), "");

/*
 * Widgets: pick a kind from the tabs, pick one of its three looks, and it's on your desktop in the preview straight away.
 * Every setting sits under the widget it changes, with a line saying what it does, so nobody needs to know anything first.
 * A widget someone shared comes in from a link or a file, settings only.
 */
type Kind = WidgetKind;
type Tab = "clock" | Kind | "link";
export const KIND: Record<Tab, { name: string; icon: LucideIcon; about: string }> = {
  clock: { name: WIDGET_NAME.clock, icon: Clock3, about: "The time and date, big or small." },
  weather: { name: WIDGET_NAME.weather, icon: CloudSun, about: "Today's weather and the next days, for a city you choose." },
  calendar: { name: WIDGET_NAME.calendar, icon: CalendarDays, about: "Today's date, or the whole month at a glance." },
  countdown: { name: WIDGET_NAME.countdown, icon: Hourglass, about: "Days left until something you're waiting for." },
  note: { name: WIDGET_NAME.note, icon: StickyNote, about: "A few words you want to see every day." },
  battery: { name: WIDGET_NAME.battery, icon: BatteryMedium, about: "How much charge is left, and whether it's charging." },
  media: { name: WIDGET_NAME.media, icon: Music2, about: "What's playing, with play and skip buttons." },
  link: { name: "From a link", icon: Link2, about: "Add a widget someone shared, from a link or a file." },
};
const TABS: Tab[] = ["clock", ...WidgetKind.options, "link"];
const LOOKS = ["small", "detailed", "bold"] as const;
const LOOK: Record<WidgetLook, { name: string; about: string }> = {
  small: { name: "Small", about: "Just the key number." },
  detailed: { name: "Detailed", about: "Everything, neatly laid out." },
  bold: { name: "Bold", about: "Big type you can read from across the room." },
};
/** Size of each look on a 1280 px wide screen; the calendar's month needs a little more height. */
const size = (kind: Kind, look: WidgetLook) => look === "small" ? { width: 230, height: 86 } : look === "bold" ? { width: 260, height: 170 } : kind === "calendar" ? { width: 280, height: 250 } : { width: 300, height: 200 };

const isoIn = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString("sv"); }; // "sv" writes YYYY-MM-DD
function defaults(kind: Kind, look: WidgetLook): WidgetProps {
  switch (kind) {
    case "weather": return { kind, look, units: navigator.language === "en-US" ? "f" : "c" };
    case "calendar": return { kind, look, weekStart: navigator.language === "en-US" ? "sunday" : "monday" };
    case "countdown": return { kind, look, label: "Holiday", date: isoIn(30) };
    case "note": return { kind, look, text: "" };
    default: return { kind, look } as WidgetProps;
  }
}
const link = (t: Theme, group: "color" | "typography", name: string, own: string) => (name in t.designTokens[group] ? `{${group}.${name}}` : own);
const widgets = (t: Theme) => t.components.filter((c): c is WidgetComponent => c.type === "widget");
const widgetOf = (t: Theme, kind: Kind) => widgets(t).find((w) => w.props.kind === kind);

/** A new widget in the theme's own colours, below any others on the left. */
function fresh(t: Theme, props: WidgetProps, style?: Partial<WidgetComponent["style"]>): WidgetComponent {
  const used = new Set(t.components.map((c) => c.id));
  let id = `widget-${props.kind}`;
  for (let n = 2; used.has(id); n++) id = `widget-${props.kind}-${n}`;
  const y = widgets(t).filter((w) => w.frame.anchor === "top-left").reduce((top, w) => Math.max(top, w.frame.y + (w.frame.height === "auto" ? 120 : w.frame.height) + 16), 32);
  const dock = t.components.find((c) => c.type === "dock");
  return {
    id, display: t.displays[0].id, layer: "desktop", type: "widget",
    frame: { anchor: "top-left", x: 32, y: Math.min(y, 700), ...size(props.kind, props.look) },
    style: {
      background: link(t, "color", "surface", dock?.type === "dock" ? dock.style.background : "#1b1b1b"), text: link(t, "color", "text", "#ffffff"),
      accent: link(t, "color", "accent", "#5cd2ff"), radius: dock?.type === "dock" ? dock.style.radius : 12, font: link(t, "typography", "ui", "system"), ...style,
    },
    props,
  };
}

/** A look drawn small: the real widget in a box of its own, so it scales with the card instead of the page. */
function Mini({ t, part, now }: { t: Theme; part: WidgetPart; now: Date }) {
  const w = part.frame.width === "auto" ? 300 : part.frame.width, h = part.frame.height === "auto" ? 160 : part.frame.height;
  return (
    <div aria-hidden className="relative w-full overflow-hidden" style={{ aspectRatio: `${w} / ${h}` }}>
      {/* px() measures in this box's width: 1280/w times the card, so the widget fills the card exactly */}
      <div className="absolute left-0 top-0 h-full" style={{ containerType: "inline-size", width: `${(1280 / w) * 100}%` }}>
        <WidgetView t={t} w={{ ...part, frame: { ...part.frame, anchor: "top-left", x: 0, y: 0 } }} now={now} sample />
      </div>
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  return now;
}

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <div className="border-t border-line py-3 first:border-t-0 first:pt-0">
    <div className="text-[13px] text-ink">{title}</div>
    {hint && <p className="mb-2 text-[12px] text-ink-3">{hint}</p>}
    {children}
  </div>
);

/** The three looks as cards: pick one to add the widget, or to change its look once it's on the desktop. */
function Looks({ t, kind, now, current, onPick }: { t: Theme; kind: Kind; now: Date; current?: WidgetLook; onPick: (l: WidgetLook) => void }) {
  return (
    <div role="radiogroup" aria-label={`${KIND[kind].name} look`} className="grid gap-2" onKeyDown={(e) => {
      const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (Math.max(0, LOOKS.indexOf(current ?? "small")) + d + 3) % 3;
      if (current) onPick(LOOKS[i]); // before a widget exists, arrows only move focus: picking would add it
      (e.currentTarget.children[i] as HTMLElement).focus();
    }}>
      {LOOKS.map((l) => (
        <button key={l} role="radio" aria-checked={current === l} aria-label={`${LOOK[l].name}. ${LOOK[l].about}`} onClick={() => onPick(l)}
          tabIndex={(current ?? "small") === l ? 0 : -1}
          className={`grid grid-cols-[96px_1fr] items-center gap-3 rounded-lg border p-2 text-left transition-colors ${current === l ? "border-accent bg-surface-2" : "border-control hover:border-ink-3"}`}>
          <span className="rounded-md bg-[#0b1220] p-1.5"><Mini t={t} now={now} part={fresh({ ...t, components: [] }, defaults(kind, l))} /></span>
          <span><span className="block text-[13px] font-medium text-ink">{LOOK[l].name}</span><span className="block text-[12px] text-ink-3">{LOOK[l].about}</span></span>
        </button>
      ))}
    </div>
  );
}

const where = (p: Place) => [p.name, p.region, p.country].filter(Boolean).join(", ");
/** Find a city by name. Only the name you type leaves this computer, to Open-Meteo. */
function CityPicker() {
  const { place, setPlace, error, loading } = useWeather();
  const [q, setQ] = useState(""), [found, setFound] = useState<Place[] | null>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState("");
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    const stop = new AbortController(), wait = setTimeout(() => {
      setBusy(true);
      findCity(q, stop.signal).then((r) => { setFound(r); setWhy(""); }).catch((e) => { if (!stop.signal.aborted) setWhy(e instanceof Error && e.name === "AbortError" ? "" : "Can't reach the weather service right now."); }).finally(() => setBusy(false));
    }, 350); // wait for a pause in typing, so every letter isn't a request
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q]);
  return (
    <div className="space-y-2">
      {place && <p className="text-[13px] text-ink">{where(place)} {loading && <span className="text-ink-3">· updating</span>}</p>}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={place ? "Change the city" : "Type a city, like Lisbon"} aria-label="City for the weather" maxLength={80}
        className="w-full rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
      <p role="status" className={busy ? "text-[12px] text-ink-3" : "sr-only"}>{busy ? "Looking…" : found ? (found.length ? `${found.length} ${found.length === 1 ? "place" : "places"} found` : "") : ""}</p>
      {found && !busy && (found.length
        ? <ul className="space-y-1">{found.map((p) => (
          <li key={`${p.latitude},${p.longitude}`}><button onClick={() => { setPlace(p); setQ(""); setFound(null); }} className="w-full rounded-md px-2 py-1 text-left text-[13px] text-ink-2 hover:bg-surface-2 hover:text-ink">{where(p)}</button></li>
        ))}</ul>
        : <p className="text-[12px] text-ink-3">No city by that name. Try its English name.</p>)}
      {(why || error) && <p role="status" className="text-[12px] text-warn">{why || error}</p>}
      <p className="text-[12px] text-ink-3">The city's name goes to Open-Meteo to find it and fetch the forecast. It's never saved into the theme. <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="text-accent underline-offset-2 hover:underline">Weather data by Open-Meteo.com</a></p>
    </div>
  );
}

/** The countdown's name: typed freely (spaces and all), saved trimmed; an empty name goes back to the last one. */
function LabelInput({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]); // undo, or a new file
  const save = (v: string) => { const s = clean(v).trim().slice(0, 40); if (s) onCommit(s); };
  return (
    <input aria-label="Countdown name" value={text} maxLength={40} onChange={(e) => { setText(e.target.value); save(e.target.value); }} onBlur={() => setText(value)}
      className="rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
  );
}

/** Everything about one widget that's on the desktop: its look, what it shows, where it sits and how it looks. */
export function WidgetSettings({ t, w, edit, now }: { t: Theme; w: WidgetComponent; edit: Edit; now: Date }) {
  const set = (fn: (x: WidgetComponent) => void, merge?: string) => edit((d) => { const x = d.components.find((c) => c.id === w.id); if (x?.type === "widget") fn(x); }, merge);
  const style = (k: keyof WidgetComponent["style"], v: string | number) => set((x) => { (x.style as Record<string, string | number>)[k] = v; }, `${w.id}-${k}`);
  const p = w.props, name = KIND[p.kind].name;
  const colour = (k: "background" | "text" | "accent", label: string) => (
    <Linkable of={name} label={label} group="color" t={t} value={w.style[k]} own={resolve(t, w.style[k])} onChange={(v) => style(k, v)}>
      <ColourInput label={`${name} ${label.toLowerCase()} colour`} value={resolve(t, w.style[k])} onChange={(v) => style(k, v)} />
    </Linkable>
  );
  return (
    <>
      <Section title="Look" hint="Pick how much it shows. Your colours and place stay the same.">
        <Looks t={t} kind={p.kind} now={now} current={p.look} onPick={(l) => set((x) => { x.props = { ...x.props, look: l } as WidgetProps; x.frame = { ...x.frame, ...size(p.kind, l) }; })} />
      </Section>
      {p.kind === "weather" && (
        <Section title="City" hint="Whose weather to show."><CityPicker />
          <div className="mt-3"><Row label="Temperature in"><Segmented name="Temperature units" value={p.units} options={[{ v: "c", label: "°C" }, { v: "f", label: "°F" }]} onChange={(u) => set((x) => { if (x.props.kind === "weather") x.props.units = u; })} /></Row></div>
        </Section>
      )}
      {p.kind === "calendar" && (
        <Section title="Weeks start on"><Segmented name="Weeks start on" value={p.weekStart} options={[{ v: "monday", label: "Monday" }, { v: "sunday", label: "Sunday" }]} onChange={(v) => set((x) => { if (x.props.kind === "calendar") x.props.weekStart = v; })} /></Section>
      )}
      {p.kind === "countdown" && (
        <Section title="What you're counting down to" hint="It's saved in the theme, so anyone you share it with sees it too.">
          <div className="grid gap-2">
            <LabelInput value={p.label} onCommit={(v) => set((x) => { if (x.props.kind === "countdown") x.props.label = v; }, `${w.id}-label`)} />
            <input type="date" aria-label="Countdown date" value={p.date} onChange={(e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) set((x) => { if (x.props.kind === "countdown") x.props.date = e.target.value; }); }}
              className="rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
          </div>
        </Section>
      )}
      {p.kind === "note" && (
        <Section title="Your note" hint="Up to 200 characters. It's saved in the theme, so don't write anything private.">
          <textarea aria-label="Note text" value={p.text} maxLength={200} rows={3} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} onChange={(e) => { const v = clean(e.target.value); set((x) => { if (x.props.kind === "note") x.props.text = v; }, `${w.id}-text`); }}
            className="w-full resize-none rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
        </Section>
      )}
      {p.kind === "battery" && <Section title="Battery" hint="It shows this computer's real charge. Some browsers keep it hidden, and then the widget says so." >{null}</Section>}
      {p.kind === "media" && <Section title="Music" hint="It shows what's playing once the desktop app can read it. Until then it says nothing is playing.">{null}</Section>}
      <Section title="Place on screen" hint="Choose a spot, then nudge it in pixels.">
        <div className="flex items-start gap-4">
          <span id={`${w.id}-spot`} className="sr-only">Place the {name.toLowerCase()} widget</span>
          <Spot value={w.frame.anchor} labelledBy={`${w.id}-spot`} onChange={(a: Anchor) => set((x) => {
            const [v, h] = a === "center" ? ["center", "center"] : a.split("-");
            x.frame = { ...x.frame, anchor: a, x: h === "left" ? 32 : h === "right" ? -32 : 0, y: v === "top" ? 32 : v === "bottom" ? -32 : 0 };
          })} />
          <div className="grid gap-2">
            <label className="flex items-center justify-between gap-3 text-[12px] text-ink-2">Across <Num label={`Move the ${name.toLowerCase()} widget across, in px`} value={w.frame.x} min={-1200} max={1200} onChange={(n) => set((x) => { x.frame.x = n; }, `${w.id}-x`)} /></label>
            <label className="flex items-center justify-between gap-3 text-[12px] text-ink-2">Down <Num label={`Move the ${name.toLowerCase()} widget down, in px`} value={w.frame.y} min={-800} max={800} onChange={(n) => set((x) => { x.frame.y = n; }, `${w.id}-y`)} /></label>
          </div>
        </div>
      </Section>
      <Section title="Colours, font and corners" hint="Follow the theme, so it changes with it, or pick your own.">
        {colour("background", "Background")}{colour("text", "Text")}{colour("accent", "Accent")}
        <Linkable of={name} label="Font" group="typography" t={t} value={w.style.font} own={resolve(t, w.style.font)} onChange={(v) => style("font", v)}>
          <FontSelect label={`${name} font`} value={resolve(t, w.style.font) as UiFont} onChange={(v) => style("font", v)} />
        </Linkable>
        <Linkable of={name} label="Corners" group="radius" t={t} value={w.style.radius} own={Number(resolve(t, w.style.radius))} onChange={(v) => style("radius", v)}>
          <Num label={`${name} corner radius in px`} value={Number(resolve(t, w.style.radius))} min={0} max={48} onChange={(v) => style("radius", v)} />
        </Linkable>
      </Section>
      <div className="border-t border-line pt-3">
        <button onClick={() => edit((d) => { d.components = d.components.filter((c) => c.id !== w.id); })} className="btn btn-ghost btn-sm text-ink-2"><Trash2 size={14} aria-hidden /> Remove from desktop</button>
      </div>
    </>
  );
}

/** A widget someone shared: paste a link or open a file, see it, then add it. */
function FromLink({ t, edit, now, onAdded }: { t: Theme; edit: Edit; now: Date; onAdded: (k: Kind) => void }) {
  const [url, setUrl] = useState(""), [got, setGot] = useState<WidgetFile | null>(null), [why, setWhy] = useState(""), [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const take = (r: Awaited<ReturnType<typeof fetchWidget>>) => { if (r.ok) { setGot(r.file); setWhy(""); } else { setGot(null); setWhy(r.why); } };
  const full = widgets(t).length >= MAX_WIDGETS, same = got ? widgetOf(t, got.widget.props.kind) : undefined;
  const add = () => {
    if (!got) return;
    edit((d) => {
      const old = widgetOf(d, got.widget.props.kind);
      const w = fresh({ ...d, components: d.components.filter((c) => c !== old) }, got.widget.props, got.widget.style);
      d.components = [...d.components.filter((c) => c !== old), old ? { ...w, id: old.id, frame: { ...old.frame, ...size(w.props.kind, w.props.look) } } : w];
    });
    onAdded(got.widget.props.kind);
  };
  return (
    <>
      <Section title="Paste a link" hint="A link to a .crackedui-widget.json file. GitHub page links work too. A widget file holds settings only, never code, so it can't run anything on your computer.">
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (busy) return; setBusy(true); try { take(await fetchWidget(url)); } finally { setBusy(false); } }}>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" aria-label="Link to a widget file" className="min-w-0 flex-1 rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
          <button type="submit" disabled={busy || !url.trim()} className="btn btn-secondary">{busy ? "Getting it…" : "Get widget"}</button>
        </form>
        <button onClick={() => file.current?.click()} className="btn btn-ghost btn-sm mt-2 text-ink-2">Or open a file from this computer</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.size > 64_000) return take({ ok: false, why: "That file is too big to be a widget (the limit is 64 KB)." }); try { take(readWidget(await f.text())); } catch { take({ ok: false, why: "Couldn't read that file." }); } }} />
        {why && <p role="alert" className="mt-2 text-[12px] text-warn">{why}</p>}
      </Section>
      {got && (
        <Section title={got.name} hint={`${KIND[got.widget.props.kind].name}, ${LOOK[got.widget.props.look].name.toLowerCase()} look${got.author ? `, by ${got.author}` : ""}.`}>
          <div className="mb-3 rounded-md bg-[#0b1220] p-2"><Mini t={t} now={now} part={fresh({ ...t, components: [] }, got.widget.props, got.widget.style)} /></div>
          <button onClick={add} disabled={full && !same} className="btn btn-primary">{same ? `Replace your ${KIND[got.widget.props.kind].name.toLowerCase()} widget` : "Add to desktop"}</button>
          {full && !same && <p className="mt-2 text-[12px] text-ink-3">The desktop has {MAX_WIDGETS} widgets, the most a theme can hold. Remove one first.</p>}
        </Section>
      )}
    </>
  );
}

export function WidgetsPage() {
  const t = useDraft((s) => s.draft), edit = useDraft((s) => s.edit), now = useNow();
  const [tab, setTab] = useState<Tab>("clock");
  const tabs = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => { // arrow keys move between tabs, as in any tab list
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const i = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (TABS.indexOf(tab) + d + TABS.length) % TABS.length;
    setTab(TABS[i]);
    (tabs.current?.children[i] as HTMLElement | undefined)?.focus();
  };
  const kind = tab === "clock" || tab === "link" ? null : tab, all = kind ? widgets(t).filter((x) => x.props.kind === kind) : [], full = widgets(t).length >= MAX_WIDGETS;
  const Clock = INSPECTORS.clock;
  return (
    <>
      <Header m={byId("widgets")!}>
        <p className="mt-0.5 text-ink-2">Small helpers on your desktop. Pick a kind, pick a look, and it's on the preview straight away. Every setting says what it does.</p>
      </Header>
      <div className="@container space-y-4 px-8 py-6">
        <EditBar />
        <div ref={tabs} role="tablist" aria-label="Kinds of widget" onKeyDown={onKey} className="flex flex-wrap gap-1.5">
          {TABS.map((k) => { const K = KIND[k], on = k === "clock" ? t.components.some((c) => c.type === "clock") : k !== "link" && !!widgetOf(t, k); return (
            <button key={k} role="tab" id={`wtab-${k}`} aria-selected={tab === k} aria-controls="wpanel" tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors ${tab === k ? "border-accent bg-surface-2 text-ink forced-colors:outline-2 forced-colors:outline-offset-1 forced-colors:outline-[Highlight]" : "border-control text-ink-2 hover:text-ink"}`}>
              <K.icon size={14} aria-hidden />{K.name}{on && <><span aria-hidden className="size-1.5 rounded-full bg-ok" /><span className="sr-only">, on the desktop</span></>}
            </button>
          ); })}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="stage-col space-y-3 @3xl:sticky @3xl:top-6 @3xl:self-start">
            <Stage><Preview t={t} /></Stage>
            <p className="text-[12px] text-ink-3">Drawn by the app on top of your wallpaper.</p>
          </div>
          <section id="wpanel" role="tabpanel" tabIndex={0} aria-labelledby={`wtab-${tab}`} className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
            <h2 className="text-[13px] font-semibold text-ink-2">{KIND[tab].name}</h2>
            <p className="mb-3 text-[12px] text-ink-3">{KIND[tab].about}</p>
            {tab === "clock" ? <Clock t={t} edit={edit} />
              : tab === "link" ? <FromLink t={t} edit={edit} now={now} onAdded={setTab} />
              : all.length ? all.map((w, n) => (
                <div key={w.id} className={n ? "mt-5 border-t-2 border-line pt-4" : ""}>
                  {all.length > 1 && <h3 className="mb-2 text-[13px] font-semibold text-ink">{KIND[w.props.kind].name} {n + 1} of {all.length}</h3>}
                  <WidgetSettings t={t} w={w} edit={edit} now={now} />
                </div>
              ))
              : (
                <Section title="Choose a look to add it" hint={full ? `The desktop has ${MAX_WIDGETS} widgets, the most a theme can hold. Remove one to add this.` : "You can change the look, colours and place afterwards."}>
                  {!full && <Looks t={t} kind={kind!} now={now} onPick={(l) => edit((d) => { d.components.push(fresh(d, defaults(kind!, l))); })} />}
                </Section>
              )}
          </section>
        </div>
      </div>
    </>
  );
}
