import { WidgetView, type WidgetPart } from "./widgets-draw";
import { IslandView } from "./island-draw";
import { createContext, Fragment, useContext, type CSSProperties, type ReactNode } from "react";
import { AppWindow as AppsIcon, BatteryMedium, Bell, Bluetooth, ChevronDown, ChevronUp, Clock3, Focus, Globe, Languages, LayoutGrid, Minus, Moon, Pause, Power, Search, SkipBack, SkipForward, SlidersHorizontal, Square, Sun, UserRound, Volume2, VolumeX, Wifi, X } from "lucide-react";
import { FONT, place, px } from "./frame";
import { MENU_H, TrafficLights } from "./mac-draw";
import { trayAppsAt, useTrayApps, type Shape } from "./tray-apps";
import { Notifications } from "./notifications-draw";
import { resolve, type Component, type LauncherComponent, type NotificationsComponent, type StartComponent, type TaskbarComponent, type TaskbarItem, type Theme, type TrayComponent, type UiFont } from "./schema/theme";

/*
 * How the format 2 parts look in a preview. All of them are drawn by the app itself; none of this touches the real
 * Windows taskbar or Start menu. Placeholder apps are plain shapes, never invented app names or icons.
 */
export type Popup = "launcher" | "start" | "tray" | "notifications" | "windows" | "overflow";
type Of<T extends Component["type"]> = Extract<Component, { type: T }>;
export const partOf = <T extends Component["type"]>(t: Theme, type: T) => t.components.find((c): c is Of<T> => c.type === type);
/** Whether the theme reads as dark or light, from its background colour's brightness; null when that isn't a plain colour. */
export const themeMode = (t: Theme): "dark" | "light" | null => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(resolve(t, t.designTokens.color.background ?? "")));
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128 ? "dark" : "light";
};
/** The theme's own accent, for the Windows accent: a link to the accent token when there is one, so later changes carry over. */
export const themeAccent = (t: Theme) => ("accent" in t.designTokens.color ? "{color.accent}" : String(resolve(t, partOf(t, "dock")?.style.accent ?? "#5cd2ff")));

/** How far a bottom dock is lifted to sit above a bottom taskbar, in screen pixels. A hidden taskbar takes no room. */
export function taskbarLift(t: Theme) {
  const b = partOf(t, "taskbar");
  return b && b.props.position === "bottom" && !b.props.autoHide ? b.props.height : 0;
}

export const HOTKEY: Record<LauncherComponent["props"]["hotkey"], string> = {
  "alt+space": "Alt + Space", "ctrl+space": "Ctrl + Space", "ctrl+alt+space": "Ctrl + Alt + Space", "win+shift+space": "Win + Shift + Space",
};

export const TOGGLE: Record<TrayComponent["props"]["toggles"][number], { label: string; icon: typeof Wifi }> = {
  wifi: { label: "Wi-Fi", icon: Wifi }, bluetooth: { label: "Bluetooth", icon: Bluetooth }, volume: { label: "Volume", icon: Volume2 },
  brightness: { label: "Brightness", icon: Sun }, "night-light": { label: "Night light", icon: Moon }, focus: { label: "Focus", icon: Focus },
  battery: { label: "Battery", icon: BatteryMedium }, notifications: { label: "Notifications", icon: Bell }, language: { label: "Language", icon: Languages },
  power: { label: "Power", icon: Power },
};

export type Toggle = TrayComponent["props"]["toggles"][number];
/** Language and Power open menus on Windows, not switches: they're drawn, never turned on or off. */
export const isSwitch = (k: Toggle) => k !== "language" && k !== "power";
/** What's on when Quick settings first opens, as on a fresh Windows: connected, sound and notifications on, the rest off. */
export const TOGGLES_ON: ReadonlySet<Toggle> = new Set<Toggle>(["wifi", "bluetooth", "volume", "brightness", "notifications"]);
/** Which switches are on. The full-size view gives its own, so a press shows in the drawing; everywhere else it's TOGGLES_ON. */
export const TogglesCtx = createContext<ReadonlySet<Toggle>>(TOGGLES_ON);
/** A switch's icon, the speaker crossed out when the sound is off. */
const iconOf = (k: Toggle, on: ReadonlySet<Toggle>) => (k === "volume" && !on.has("volume") ? VolumeX : TOGGLE[k].icon);

/** What a taskbar can hold, as the Taskbar page lists them. */
export const TASKBAR_ITEM: Record<TaskbarItem, { label: string; icon: typeof Wifi }> = {
  start: { label: "Start button", icon: LayoutGrid }, search: { label: "Search", icon: Search }, apps: { label: "Apps", icon: AppsIcon },
  tray: { label: "Quick settings", icon: SlidersHorizontal }, clock: { label: "Clock", icon: Clock3 },
};
/** The taskbar's items, left to right. A theme that doesn't list them gets what each look always drew. */
export const taskbarItems = (b: TaskbarComponent): TaskbarItem[] => b.props.items ?? (b.props.look === "pills" ? ["clock", "start", "apps", "tray"] : ["start", "apps", "tray", "clock"]);
/** Items before the apps sit on the left, items after them on the right. Without apps, the last of two or more sits on the right. */
function sides(items: TaskbarItem[]) {
  const i = items.indexOf("apps"), n = i >= 0 ? i : Math.max(1, items.length - 1);
  return { left: items.slice(0, n), apps: i >= 0, right: items.slice(i >= 0 ? i + 1 : n) };
}

/** Buttons per row in quick settings, from its width: two when narrow, four when wide. */
export const columns = (width: number) => (width < 330 ? 2 : width < 430 ? 3 : 4);
const trayColumns = (r: TrayComponent) => columns(r.frame.width === "auto" ? 360 : r.frame.width);
/**
 * The quick settings icons on the taskbar: the ones picked for it, or else the Quick settings buttons (the first four on a bar,
 * all of them as pills), or Wi-Fi, volume and battery when there is no Quick settings.
 */
export function trayIconsOf(t: Theme, b: TaskbarComponent): TrayComponent["props"]["toggles"] {
  if (b.props.trayIcons) return b.props.trayIcons;
  const r = partOf(t, "tray"), keys = r?.props.toggles.length ? r.props.toggles : (["wifi", "volume", "battery"] as const);
  return b.props.look === "pills" ? [...keys] : keys.slice(0, 4);
}

/** Corner radius in pixels for each window corner style, as Windows 11 draws them. */
export const CORNER: Record<NonNullable<Theme["windows"]>["corners"], { px: number; label: string }> = {
  default: { px: 8, label: "Windows decides" }, round: { px: 8, label: "Round" }, small: { px: 4, label: "Slightly round" }, square: { px: 0, label: "Square" },
};

export const icon = (n: number, color?: string): CSSProperties => ({ width: px(n), height: px(n), flex: "none", color });
export const bar = (w: string, n: number, color: string): CSSProperties => ({ width: w, height: px(n), borderRadius: 99, background: color, flex: "none" });

/** Your language as a short tag, as a custom top bar shows it: "EN", "IT". */
const lang = () => (typeof navigator === "object" && navigator.language ? navigator.language.slice(0, 2).toUpperCase() : "EN");

/** Other apps' tray icons, as plain shapes (never real apps' icons): the pinned ones sit beside Quick settings, the rest wait in a flyout
 *  behind the chevron. Hidden ones aren't drawn. The flyout hangs off the chevron so it opens where the chevron is, in the bar's colours. */
const SHAPE: Record<Shape, CSSProperties> = {
  circle: { borderRadius: "50%" }, square: { borderRadius: "22%" },
  triangle: { clipPath: "polygon(50% 8%, 96% 92%, 4% 92%)" }, diamond: { clipPath: "polygon(50% 2%, 98% 50%, 50% 98%, 2% 50%)" },
};
function TrayApps({ b, bg, accent, text, size, open, style, className }: { b: TaskbarComponent; bg: string; accent: string; text: string; size: number; open?: Popup; style?: CSSProperties; className?: string }) {
  const place = useTrayApps((s) => s.place), pinned = trayAppsAt(place, "taskbar"), rest = trayAppsAt(place, "overflow"), top = b.props.position === "top";
  if (!pinned.length && !rest.length) return null;
  const shape = (a: { id: string; shape: Shape }, i: number) => <span key={a.id} data-tray-app={a.id} style={{ ...icon(size), ...SHAPE[a.shape], background: i % 2 ? `${text}b0` : accent }} />;
  const Chevron = top ? ChevronDown : ChevronUp;
  return (
    <span data-tray-apps className={`flex items-center ${className ?? ""}`} style={{ gap: px(8), ...style }}>
      {pinned.map(shape)}
      {rest.length > 0 && (
        <span data-tray-chevron className="relative flex">
          <Chevron aria-hidden style={icon(size)} />
          {open === "overflow" && (
            <span data-part="overflow" className="absolute flex items-center" style={{
              [top ? "top" : "bottom"]: `calc(100% + ${px((b.props.height - size) / 2 + 10)})`, left: "50%", transform: "translateX(-50%)", gap: px(10), padding: px(10), borderRadius: px(10),
              background: `${bg}f2`, color: text, boxShadow: `inset 0 0 0 1px ${text}24, 0 ${px(12)} ${px(32)} rgba(0,0,0,.4)`, backdropFilter: "blur(18px)",
            }}>{rest.map(shape)}</span>
          )}
        </span>
      )}
    </span>
  );
}

/*
 * The pills look (format 3): no bar, just floating capsules, the way many custom top bars look. The date and time sit on the
 * left, the apps in the middle, and each quick settings button in its own pill on the right, ending with the pill that opens
 * Quick settings. Shapes only, no invented numbers: the battery shows its icon, not a made-up charge.
 */
function Pills({ t, b, now, open }: { t: Theme; b: TaskbarComponent; now: Date; open?: Popup }) {
  const ons = useContext(TogglesCtx);
  const bg = resolve(t, b.style.background), accent = resolve(t, b.style.accent), text = resolve(t, b.style.text);
  const h = b.props.height, top = b.props.position === "top", tall = h - 8, size = Math.round(h * 0.36);
  const pill = (pad = tall * 0.42): CSSProperties => ({
    display: "flex", alignItems: "center", height: px(tall), padding: `0 ${px(pad)}`, gap: px(8), borderRadius: px(tall / 2), color: text,
    background: `${bg}d9`, backdropFilter: "blur(14px)", boxShadow: `inset 0 0 0 1px ${text}1f, 0 ${px(4)} ${px(14)} rgba(0,0,0,.22)`, whiteSpace: "nowrap",
  });
  const keys = trayIconsOf(t, b);
  const items = taskbarItems(b), { left, apps, right } = sides(items);
  const joined = apps && items[items.indexOf("apps") - 1] === "start"; // a start button just before the apps rides in their pill
  const one = (k: TaskbarItem) =>
    k === "clock" ? <span key={k} data-item={k} style={pill()}>{now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
    : k === "start" ? <span key={k} data-item={k} style={pill(tall * 0.32)}><LayoutGrid aria-hidden style={icon(size, accent)} /></span>
    : k === "search" ? <span key={k} data-item={k} style={pill()}><Search aria-hidden style={icon(size)} /><span style={bar(px(40), 5, `${text}55`)} /></span>
    : k === "tray" ? <Fragment key={k}>{/* each button is its own pill in the group */}
        <TrayApps b={b} bg={bg} accent={accent} text={text} size={size} open={open} style={pill(tall * 0.32)} />
        {keys.map((x) => { const I = iconOf(x, ons); return <span key={x} data-toggle={x} style={pill(tall * 0.32)}><I aria-hidden style={icon(size)} />{x === "language" && <span>{lang()}</span>}</span>; })}
        <span data-item="tray" style={{ ...pill(tall * 0.32), background: `${accent}e6`, color: bg }}><SlidersHorizontal aria-hidden style={icon(size)} /></span>
      </Fragment>
    : null;
  const group = (ks: TaskbarItem[], end: boolean) => <span className="flex items-center" style={{ justifySelf: end ? "end" : "start", gap: px(6) }}>{ks.map(one)}</span>;
  return (
    <div data-part="taskbar" data-look="pills" aria-hidden className={`absolute grid items-center transition-opacity ${b.props.autoHide ? "opacity-40" : ""}`}
      style={{ left: px(8), right: px(8), [top ? "top" : "bottom"]: px(6), height: px(h), gridTemplateColumns: "1fr auto 1fr", gap: px(8), fontSize: px(h * 0.3), fontWeight: 600 }}>
      {group(joined ? left.slice(0, -1) : left, false)}
      {apps ? (
        <span data-item="apps" style={{ ...pill(tall * 0.3), gap: px(6) }}>
          {joined && <span data-item="start" className="flex"><LayoutGrid aria-hidden style={icon(size, accent)} /></span>}
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="flex items-center" style={{ gap: px(5) }}>
              <span style={{ ...icon(size), borderRadius: px(size / 3), background: i === 0 ? accent : `${text}38` }} />
              {b.props.labels && i === 0 && <span style={bar(px(30), 5, `${text}66`)} />}
            </span>
          ))}
        </span>
      ) : <span />}
      {group(right, true)}
    </div>
  );
}

function Taskbar({ t, b, now, open }: { t: Theme; b: TaskbarComponent; now: Date; open?: Popup }) {
  const ons = useContext(TogglesCtx);
  if (b.props.look === "pills") return <Pills t={t} b={b} now={now} open={open} />;
  const bg = resolve(t, b.style.background), accent = resolve(t, b.style.accent), text = resolve(t, b.style.text), r = Number(resolve(t, b.style.radius));
  const h = b.props.height, top = b.props.position === "top", float = r > 0, size = Math.round(h * 0.5), edge = float ? 8 : 0;
  const items = taskbarItems(b), { left, apps, right } = sides(items), group: CSSProperties = { gap: px(8), fontSize: px(h * 0.26), whiteSpace: "nowrap" };
  const one = (k: TaskbarItem, i: number, ks: TaskbarItem[]) =>
    k === "start" ? <span key={k} data-item={k} className="flex"><LayoutGrid aria-hidden style={icon(size * 0.8, accent)} /></span>
    : k === "search" ? <span key={k} data-item={k} className="flex items-center" style={{ height: px(h - 16), gap: px(6), padding: `0 ${px(10)}`, borderRadius: 99, background: `${text}14` }}><Search aria-hidden style={icon(h * 0.3)} /><span style={bar(px(48), 5, `${text}55`)} /></span>
    : k === "tray" ? <Fragment key={k}><TrayApps b={b} bg={bg} accent={accent} text={text} size={h * 0.3} open={open} />{/* beside Quick settings, not inside it, so its button doesn't cover them */}
        <span data-item={k} className="flex items-center" style={{ gap: px(8) }}>{trayIconsOf(t, b).length ? trayIconsOf(t, b).map((x) => { const I = iconOf(x, ons); return <I key={x} data-toggle={x} aria-hidden style={icon(h * 0.3)} />; }) : <SlidersHorizontal aria-hidden style={icon(h * 0.3)} />/* none picked: still something that opens Quick settings */}</span></Fragment>
    : k === "clock" ? <span key={k} data-item={k} style={{ marginLeft: ks[i - 1] === "tray" ? px(4) : undefined }}>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
    : null;
  return (
    <div data-part="taskbar" className={`absolute flex items-center transition-opacity ${b.props.autoHide ? "opacity-40" : ""}`}
      style={{
        left: px(edge), right: px(edge), [top ? "top" : "bottom"]: px(edge), height: px(h), padding: `0 ${px(10)}`, gap: px(8), color: text,
        background: `${bg}d9`, borderRadius: px(r), backdropFilter: "blur(14px)", boxShadow: `inset 0 0 0 1px ${text}1a`,
      }}>
      {left.length > 0 && <div className="flex items-center" style={group}>{left.map(one)}</div>}
      {apps ? <div data-item="apps" className="flex min-w-0 flex-1" style={{ justifyContent: b.props.centered ? "center" : "flex-start", gap: px(4) }}>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="relative flex items-center" style={{ height: px(h - 10), gap: px(6), padding: `0 ${px(6)}`, borderRadius: px(Math.min(r, 8) + 4), background: i === 0 ? `${text}14` : undefined }}>
            <span style={{ ...icon(size), borderRadius: px(Math.max(4, Math.min(r, size / 2))), background: i === 0 ? accent : `${text}38` }} />
            {b.props.labels && <span style={bar(px(30 + ((i * 13) % 24)), 5, `${text}66`)} />}
            {i < 3 && <span className="absolute left-1/2 -translate-x-1/2" style={{ bottom: px(2), ...bar(px(i === 0 ? 14 : 5), 3, i === 0 ? accent : `${text}80`) }} />}
          </span>
        ))}
      </div> : <div className="flex-1" />}
      {right.length > 0 && <div className="flex items-center" style={group}>{right.map(one)}</div>}
    </div>
  );
}

/** The full-size view gives the launcher a working search to draw inside its frame; everywhere else it's null and the launcher is a drawing. */
export const LauncherPlayCtx = createContext<((t: Theme, l: LauncherComponent) => ReactNode) | null>(null);

function Launcher({ t, l }: { t: Theme; l: LauncherComponent }) {
  const play = useContext(LauncherPlayCtx);
  const bg = resolve(t, l.style.background), accent = resolve(t, l.style.accent), r = Number(resolve(t, l.style.radius));
  const text = t.designTokens.color.text ?? "#ffffff";
  return (
    <div data-part="launcher" style={{
      ...place({ ...l.frame, width: l.props.width }), textAlign: "left", fontFamily: FONT[resolve(t, l.style.font) as UiFont], color: text,
      background: `${bg}f2`, borderRadius: px(r + 6), padding: px(10), boxShadow: `inset 0 0 0 1px ${text}24, 0 ${px(24)} ${px(64)} rgba(0,0,0,.45)`, backdropFilter: "blur(18px)",
    }}>
      {play ? play(t, l) : <>
      <div className="flex items-center" style={{ gap: px(10), height: px(48), padding: `0 ${px(12)}`, borderRadius: px(r), background: `${text}0f` }}>
        <Search aria-hidden style={icon(18, accent)} />
        <span className="flex-1 truncate" style={{ fontSize: px(17), opacity: 0.55 }}>Search apps and files</span>
        <span style={{ fontSize: px(11), opacity: 0.6, padding: `${px(2)} ${px(6)}`, borderRadius: px(5), boxShadow: `inset 0 0 0 1px ${text}33`, whiteSpace: "nowrap" }}>{HOTKEY[l.props.hotkey]}</span>
      </div>
      <div style={{ marginTop: px(8) }}>
        {Array.from({ length: l.props.results }, (_, i) => (
          <div key={i} className="flex items-center" style={{ gap: px(12), height: px(40), padding: `0 ${px(10)}`, borderRadius: px(Math.max(4, r - 4)), background: i === 0 ? `${accent}2e` : undefined }}>
            <span style={{ ...icon(24), borderRadius: px(6), background: i === 0 ? accent : `${text}2e` }} />
            <span style={bar(`${38 + ((i * 23) % 40)}%`, 7, `${text}${i === 0 ? "99" : "4d"}`)} />
          </div>
        ))}
        {l.props.webSearch && (
          <div className="flex items-center" style={{ gap: px(12), height: px(40), padding: `0 ${px(10)}`, marginTop: px(4), borderTop: `1px solid ${text}1a` }}>
            <Globe aria-hidden style={icon(20, accent)} />
            <span style={{ fontSize: px(14), opacity: 0.75 }}>Search the web</span>
          </div>
        )}
      </div>
      </>}
    </div>
  );
}

/** A floating panel's look, shared by Start, Tray and the notification panel. */
export function panel(t: Theme, p: StartComponent | TrayComponent | NotificationsComponent): CSSProperties {
  const text = t.designTokens.color.text ?? "#ffffff";
  return {
    ...place(p.frame), textAlign: "left", color: text, padding: px(18), background: `${resolve(t, p.style.background)}f2`, borderRadius: px(Number(resolve(t, p.style.radius)) + 4),
    boxShadow: `inset 0 0 0 1px ${text}24, 0 ${px(24)} ${px(64)} rgba(0,0,0,.45)`, backdropFilter: "blur(18px)",
  };
}

function Start({ t, s }: { t: Theme; s: StartComponent }) {
  const text = t.designTokens.color.text ?? "#ffffff", accent = resolve(t, s.style.accent), n = s.props.columns;
  const tile = Math.min(44, Math.floor((Number(s.frame.width === "auto" ? 620 : s.frame.width) - 36) / n) - 22);
  return (
    <div data-part="start" className="flex flex-col" style={{ ...panel(t, s), gap: px(16) }}>
      <div className="flex items-center" style={{ gap: px(10), height: px(36), padding: `0 ${px(12)}`, borderRadius: 99, background: `${text}0f` }}>
        <Search aria-hidden style={icon(15, accent)} /><span style={{ fontSize: px(13), opacity: 0.55 }}>Search apps and files</span>
      </div>
      <div style={{ fontSize: px(13), fontWeight: 600, opacity: 0.8 }}>Pinned</div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, rowGap: px(16) }}>
        {Array.from({ length: n * 3 }, (_, i) => (
          <div key={i} className="flex flex-col items-center" style={{ gap: px(8) }}>
            <span style={{ ...icon(tile), borderRadius: px(Math.min(12, tile / 3)), background: i === 0 ? accent : `${text}${i % 3 ? "2e" : "40"}` }} />
            <span style={bar(px(tile * 0.9), 4, `${text}4d`)} />
          </div>
        ))}
      </div>
      {s.props.showRecent && (
        <>
          <div style={{ fontSize: px(13), fontWeight: 600, opacity: 0.8 }}>Recent</div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center" style={{ gap: px(12) }}>
              <span style={{ ...icon(28), borderRadius: px(6), background: `${text}26` }} />
              <span className="flex flex-col" style={{ gap: px(6) }}><span style={bar(px(160 - i * 30), 5, `${text}66`)} /><span style={bar(px(90), 4, `${text}33`)} /></span>
            </div>
          ))}
        </>
      )}
      <div className="mt-auto flex items-center justify-between" style={{ paddingTop: px(12), borderTop: `1px solid ${text}1a` }}>
        <UserRound aria-hidden style={icon(22)} /><Power aria-hidden style={icon(18)} />
      </div>
    </div>
  );
}

function Tray({ t, r }: { t: Theme; r: TrayComponent }) {
  const text = t.designTokens.color.text ?? "#ffffff", accent = resolve(t, r.style.accent), rad = Number(resolve(t, r.style.radius)), ons = useContext(TogglesCtx);
  return (
    <div data-part="tray" className="flex flex-col" style={{ ...panel(t, r), gap: px(14) }}>
      {r.props.toggles.length > 0 && (
        <div className="grid" style={{ gap: px(10), gridTemplateColumns: `repeat(${trayColumns(r)}, 1fr)` }}>
          {r.props.toggles.map((k) => {
            const { label } = TOGGLE[k], Icon = iconOf(k, ons), on = isSwitch(k) && ons.has(k);
            return (
              <div key={k} className="flex flex-col items-center" style={{ gap: px(6), fontSize: px(11) }}>
                <span data-switch={isSwitch(k) ? k : undefined} data-on={on || undefined} className="flex w-full items-center justify-center" style={{ height: px(44), borderRadius: px(Math.max(4, rad - 6)), background: on ? accent : `${text}14`, color: on ? resolve(t, r.style.background) : text }}>
                  <Icon aria-hidden style={icon(18)} />
                </span>
                <span className="whitespace-nowrap" style={{ opacity: 0.8 }}>{label}</span>
              </div>
            );
          })}
        </div>
      )}
      {r.props.showMedia && (
        <div className="flex items-center" style={{ gap: px(12), padding: px(12), borderRadius: px(Math.max(4, rad - 6)), background: `${text}0f` }}>
          <span style={{ ...icon(48), borderRadius: px(8), background: `linear-gradient(135deg, ${accent}, ${text}33)` }} />
          <span className="flex flex-1 flex-col" style={{ gap: px(7) }}><span style={bar(px(120), 6, `${text}80`)} /><span style={bar(px(70), 4, `${text}40`)} /></span>
          <SkipBack aria-hidden style={icon(14)} /><Pause aria-hidden style={icon(18, accent)} /><SkipForward aria-hidden style={icon(14)} />
        </div>
      )}
    </div>
  );
}

/** One of the app's own windows, with the theme's border colour and corners. Other apps' windows stay as Windows draws them. */
function AppWindow({ t, w, mac }: { t: Theme; w: NonNullable<Theme["windows"]>; mac?: boolean }) {
  const c = t.designTokens.color, text = c.text ?? "#ffffff", r = mac && w.corners === "default" ? 10 : CORNER[w.corners].px; // macOS rounds its windows a little more
  return (
    <div data-part="window" className="absolute left-1/2 top-[44%] flex -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden"
      style={{ width: px(600), height: px(360), color: text, background: c.surface ?? "#1b1b1b", borderRadius: px(r), boxShadow: `0 0 0 1px ${resolve(t, w.border)}, 0 ${px(20)} ${px(60)} rgba(0,0,0,.5)` }}>
      <div className="flex items-center" style={{ height: px(34), padding: `0 0 0 ${px(14)}`, fontSize: px(12), background: `${text}0a` }}>
        {mac ? <><TrafficLights /><span className="flex-1 text-center" style={{ opacity: 0.8, paddingRight: px(66) }}>CrackedUI</span></> : <>
        <span className="flex-1" style={{ opacity: 0.8 }}>CrackedUI</span>
        {[Minus, Square, X].map((I, i) => <span key={i} data-item={i === 2 ? "close" : undefined} className="flex h-full items-center justify-center" style={{ width: px(44) }}><I aria-hidden style={icon(i === 1 ? 10 : 13)} /></span>)}</>}
      </div>
      <div className="flex flex-1" style={{ gap: px(16), padding: px(16) }}>
        <div className="flex flex-col" style={{ width: px(130), gap: px(10) }}>{[70, 90, 60, 80].map((n, i) => <span key={i} style={bar(`${n}%`, 6, i === 0 ? resolve(t, w.border) : `${text}33`)} />)}</div>
        <div className="grid flex-1 grid-cols-2" style={{ gap: px(12) }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ borderRadius: px(Math.max(0, r - 2)), background: `${text}0f` }} />)}</div>
      </div>
    </div>
  );
}

/** The theme's widgets, on the wallpaper. */
export const WidgetsLayer = ({ t, now }: { t: Theme; now: Date }) =>
  <>{(t.components as unknown as WidgetPart[]).filter((c) => (c as { type?: string }).type === "widget").map((w) => <WidgetView key={w.id} t={t} w={w} now={now} />)}</>;

/** Every format 2 part in the theme, plus the pop-up the page asked to show open. Drawn as on a Mac, the preview draws the widgets
 *  itself, in the area under the menu bar, and the bar sits under the menu bar where it can't be dragged to another edge. */
export function ShellLayer({ t, open, now, mac }: { t: Theme; open?: Popup; now: Date; mac?: boolean }) {
  const b = partOf(t, "taskbar"), l = partOf(t, "launcher"), s = partOf(t, "start"), r = partOf(t, "tray"), isle = partOf(t, "island"), n = partOf(t, "notifications");
  const pop = open === "launcher" && l ? <Launcher t={t} l={l} />
    : open === "start" && s ? <Start t={t} s={s} />
    : open === "tray" && r ? <Tray t={t} r={r} />
    : open === "notifications" && n ? <Notifications t={t} n={n} now={now} />
    : open === "windows" && t.windows ? <AppWindow t={t} w={t.windows} mac={mac} /> : null;
  // on a Mac, CrackedUI's bar sits under Apple's menu bar, and there's no Start button: the Start panel is Windows only
  const bar = b && mac ? { ...b, props: { ...b.props, position: "top" as const, items: taskbarItems(b).filter((k) => k !== "start") } } : b;
  return (
    <>
      {/* widgets sit on the wallpaper, under the taskbar and any pop-up */}
      {!mac && <WidgetsLayer t={t} now={now} />}
      {bar && (mac ? <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ top: px(MENU_H) }}><Taskbar t={t} b={bar} now={now} open={open} /></div> : <Taskbar t={t} b={bar} now={now} open={open} />)}
      {/* on a Mac it sits under the menu bar, like the taskbar; the strip lets the pointer through to everything but the pill */}
      {isle && (mac ? <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ top: px(MENU_H) }}><IslandView t={t} p={isle} /></div> : <IslandView t={t} p={isle} />)}
      {pop && open !== "windows" && <div aria-hidden className="absolute inset-0 bg-black/25" />}
      {pop}
    </>
  );
}
