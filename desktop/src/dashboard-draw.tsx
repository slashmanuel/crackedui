import { useContext, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Pause, SkipBack, SkipForward, X } from "lucide-react";
import { FONT, px, ScreenCtx } from "./frame";
import { partOf } from "./shell-draw";
import { resolve, type Theme, type UiFont } from "./schema/theme";

/*
 * The dashboard (format 4) in a preview: a panel that grows out of one screen edge, joined to the frame with curved inner
 * corners, with tabs. Only the date and calendar are real; media, performance and the PC tile are empty example shapes, marked
 * as such, with no invented numbers. Nothing is read from the PC or sent anywhere. The preview opens it from a handle on the edge.
 */
type Dash = NonNullable<ReturnType<typeof partOf<"dashboard">>>;
type Tab = Dash["props"]["tabs"][number];
const TAB_NAME: Record<Tab, string> = { overview: "Overview", media: "Media", performance: "Performance", workspaces: "Workspaces" };
export const DASH_HOTKEY: Record<Dash["props"]["hotkey"], string> = { "win+shift+d": "Win + Shift + D", "ctrl+alt+shift+d": "Ctrl + Alt + Shift + D" };

const EASE = { spring: "cubic-bezier(.34,1.4,.64,1)", glide: "cubic-bezier(.22,1,.36,1)" } as const;
const MS = { calm: 520, normal: 360, quick: 220 } as const;
/** How panels move, from the theme's motion part. Reduced motion in Windows always wins and gives a short fade. */
export function motionOf(t: Theme) {
  const m = t.motion ?? { panels: "glide" as const, speed: "normal" as const };
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return { move: false, ms: 150, ease: "ease" };
  return m.panels === "still" ? { move: false, ms: 0, ease: "linear" } : { move: true, ms: MS[m.speed], ease: EASE[m.panels] };
}

/** A curved inner corner: a square filled with the panel's colour except for a quarter circle, so the panel flows into the frame. */
const fillet = (r: number, color: string, at: string): CSSProperties => ({
  position: "absolute", width: px(r), height: px(r), background: `radial-gradient(circle at ${at}, transparent ${px(r)}, ${color} calc(${px(r)} + 0.5px))`,
});

/** `interactive` is false on small previews (cards, thumbnails): the handle is drawn but isn't a button, so a card never
 *  gains a second tab stop or a button inside its own button. */
export function DashboardLayer({ t, now, start = false, interactive = true }: { t: Theme; now: Date; start?: boolean; interactive?: boolean }) {
  const d = partOf(t, "dashboard"), screen = useContext(ScreenCtx), id = useId();
  const [open, setOpen] = useState(start), [tab, setTab] = useState<Tab>(d?.props.tabs[0] ?? "overview");
  const panel = useRef<HTMLDivElement>(null), handle = useRef<HTMLButtonElement>(null), was = useRef(open);
  useEffect(() => { // focus goes into the panel when someone opens it, and back to the handle when it closes
    if (was.current === open) return; // not on first draw, so a page never opens with focus on the preview
    was.current = open;
    if (open) panel.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus(); else handle.current?.focus();
  }, [open]);
  if (!d) return null;
  const bg = resolve(t, d.style.background), accent = resolve(t, d.style.accent), text = resolve(t, d.style.text);
  const radius = Number(resolve(t, d.style.radius)), m = motionOf(t), edge = d.props.edge, top = edge === "top";
  const band = t.edge?.thickness ?? 0, r = partOf(t, "rail"), railW = r && r.props.side === edge ? r.props.width + (band ? 0 : 8) : 0;
  // never bigger than the screen minus the frame, so the tabs and the close button always stay in view
  const w = Math.min(d.frame.width === "auto" ? 720 : d.frame.width, screen.w - 2 * band - railW - 24);
  const h = Math.min(d.frame.height === "auto" ? 360 : d.frame.height, screen.h - 2 * band - 24), R = Math.max(radius, 8);
  const bar = partOf(t, "taskbar"), barTop = bar && bar.props.position === "top" && !bar.props.autoHide ? bar.props.height + 6 : 0; // the handle sits below a top taskbar
  const tabs = d.props.tabs.includes(tab) ? tab : d.props.tabs[0];
  const at = top ? { top: px(band), left: "50%", width: px(w), height: px(h) } : { [edge]: px(band + railW), top: "50%", width: px(w), height: px(h) };
  const shut = top ? "translate(-50%, -104%)" : `translate(${edge === "left" ? "-104%" : "104%"}, -50%)`;
  const shown = top ? "translate(-50%, 0)" : "translate(0, -50%)";
  const corners = top ? `0 0 ${px(R)} ${px(R)}` : edge === "left" ? `0 ${px(R)} ${px(R)} 0` : `${px(R)} 0 0 ${px(R)}`;
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  const keys = (e: KeyboardEvent<HTMLDivElement>) => { // Esc closes; arrows, Home and End move between tabs
    if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); setOpen(false); return; }
    if (!(e.target as HTMLElement).matches("[role=tab]")) return;
    const list = d.props.tabs, at = list.indexOf(tabs), go = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[e.key];
    if (go === undefined) return;
    e.preventDefault();
    const next = list[(go + list.length) % list.length];
    setTab(next);
    panel.current?.querySelector<HTMLElement>(`[data-tab=${next}]`)?.focus();
  };
  const grip: CSSProperties = top ? { top: `calc(${px(band + barTop)} - 8px)`, left: "50%", width: px(64), height: 24, transform: "translateX(-50%)" }
    : { [edge]: `calc(${px(band + railW)} - 8px)`, top: "50%", width: 24, height: px(64), transform: "translateY(-50%)" };
  const mark = <span aria-hidden className="block rounded-full" style={top ? { width: "100%", height: px(5), marginTop: 11 } : { height: "100%", width: px(5), [edge === "left" ? "marginLeft" : "marginRight"]: 11, [edge === "left" ? "marginRight" : "marginLeft"]: "auto" }} />;
  return (
    <div data-part="dashboard" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ fontFamily: FONT[resolve(t, d.style.font) as UiFont] }}>
      {!open && (interactive
        ? <button ref={handle} type="button" aria-label={`Open the dashboard. Theme shortcut: ${DASH_HOTKEY[d.props.hotkey]}`} onPointerDown={stop} onClick={() => setOpen(true)}
            className="pointer-events-auto absolute flex opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2" style={{ ...grip, color: accent, outlineColor: accent }}>
            <span className="contents [&>span]:bg-current">{mark}</span>
          </button>
        : <span aria-hidden className="absolute flex opacity-70 [&>span]:bg-current" style={{ ...grip, color: accent }}>{mark}</span>)}
      <div ref={panel} role="dialog" aria-label="Dashboard" aria-hidden={!open} inert={!open} onPointerDown={stop} onKeyDown={keys}
        className={`absolute ${open ? "pointer-events-auto" : ""}`}
        style={{ ...at, transform: open || !m.move ? shown : shut, opacity: open ? 1 : 0, transition: `transform ${m.ms}ms ${m.ease}, opacity ${m.move ? m.ms * 0.6 : m.ms}ms ease`,
          background: bg, color: text, borderRadius: corners, padding: px(16), boxSizing: "border-box", display: "flex", flexDirection: "column", gap: px(12) }}>
        {band > 0 && top && <><span aria-hidden style={{ ...fillet(R, bg, "bottom left"), top: 0, right: "100%" }} /><span aria-hidden style={{ ...fillet(R, bg, "bottom right"), top: 0, left: "100%" }} /></>}
        {band > 0 && !top && <><span aria-hidden style={{ ...fillet(R, bg, `top ${edge === "left" ? "right" : "left"}`), bottom: "100%", [edge]: 0 }} /><span aria-hidden style={{ ...fillet(R, bg, `bottom ${edge === "left" ? "right" : "left"}`), top: "100%", [edge]: 0 }} /></>}
        <div className="flex items-start" style={{ gap: px(8), fontSize: px(13), fontWeight: 600 }}>
          <div role="tablist" aria-label="Dashboard pages" className="flex min-w-0 flex-1 flex-wrap items-center" style={{ gap: px(4) }}>
            {d.props.tabs.map((k) => (
              <button key={k} id={`${id}-${k}`} data-tab={k} type="button" role="tab" aria-selected={k === tabs} aria-controls={`${id}-panel`} tabIndex={k === tabs ? 0 : -1} onClick={() => setTab(k)}
                className="rounded-full focus-visible:outline-2" style={{ padding: `${px(5)} ${px(12)}`, color: k === tabs ? bg : text, background: k === tabs ? accent : "transparent", outlineColor: accent, transition: `background ${m.ms}ms ${m.ease}, color ${m.ms}ms` }}>
                {TAB_NAME[k]}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Close the dashboard" onClick={() => setOpen(false)} className="flex-none rounded-full focus-visible:outline-2" style={{ padding: px(4), outlineColor: accent }}>
            <X aria-hidden style={{ width: px(16), height: px(16) }} />
          </button>
        </div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tabs}`} key={tabs} className="min-h-0 flex-1 overflow-hidden"
          style={{ animation: m.ms ? `dash-in ${m.ms}ms ${m.move ? m.ease : "ease"} both` : undefined, ["--dash-y" as string]: m.move ? px(10) : "0px" }}>
          <Tiles tab={tabs} now={now} bg={bg} accent={accent} text={text} radius={radius} workspaces={r?.props.workspaces || 4} />
        </div>
        {(tabs === "media" || tabs === "performance") && <span className="absolute" style={{ right: px(18), bottom: px(8), fontSize: px(11), opacity: 0.6 }}>Example layout</span>}
      </div>
    </div>
  );
}

function Tiles({ tab, now, bg, accent, text, radius, workspaces }: { tab: Tab; now: Date; bg: string; accent: string; text: string; radius: number; workspaces: number }) {
  const tile: CSSProperties = { borderRadius: px(Math.max(radius - 4, 6)), background: `${text}0f`, boxShadow: `inset 0 0 0 1px ${text}14`, padding: px(12), minHeight: 0, overflow: "hidden" };
  const bar = (wd: string, o = "40"): CSSProperties => ({ width: wd, height: px(6), borderRadius: 99, background: `${text}${o}` });
  if (tab === "media") return (
    <div className="grid h-full" style={{ gridTemplateColumns: "auto 1fr", gap: px(12), ...tile }}>
      <div style={{ aspectRatio: "1", height: "100%", borderRadius: px(Math.max(radius - 6, 4)), background: `linear-gradient(140deg, ${accent}, ${accent}33)` }} />
      <div className="flex flex-col justify-center" style={{ gap: px(10) }}>
        <div style={bar("60%", "99")} /><div style={bar("38%")} />
        <div style={{ height: px(4), borderRadius: 99, background: `${text}26`, marginTop: px(6) }} />
        <div className="flex items-center" style={{ gap: px(18), marginTop: px(4) }}>
          {[SkipBack, Pause, SkipForward].map((I, i) => <I key={i} aria-hidden style={{ width: px(i === 1 ? 22 : 16), height: px(i === 1 ? 22 : 16), color: i === 1 ? accent : text }} />)}
        </div>
      </div>
    </div>
  );
  if (tab === "performance") return (
    <div className="grid h-full grid-cols-3" style={{ gap: px(12) }}>
      {["Processor", "Memory", "Disk"].map((name) => (
        <div key={name} className="flex flex-col items-center justify-center" style={{ ...tile, gap: px(10) }}>
          <svg viewBox="0 0 40 40" aria-hidden style={{ width: "60%", maxHeight: "70%" }}>
            <circle cx="20" cy="20" r="16" fill="none" stroke={`${text}26`} strokeWidth="4" />
          </svg>
          <span style={{ fontSize: px(12), fontWeight: 600 }}>{name}</span>
        </div>
      ))}
    </div>
  );
  if (tab === "workspaces") return (
    <div className="grid h-full" style={{ gridTemplateColumns: `repeat(${Math.min(workspaces, 5)}, 1fr)`, gap: px(10), alignContent: "center" }}>
      {Array.from({ length: workspaces }, (_, i) => (
        <div key={i} style={{ aspectRatio: "16 / 10", borderRadius: px(Math.max(radius - 6, 4)), background: i === 0 ? `${accent}33` : `${text}0f`, boxShadow: `inset 0 0 0 ${px(i === 0 ? 2 : 1)} ${i === 0 ? accent : `${text}1f`}` }} />
      ))}
    </div>
  );
  // overview: the date stacked big, this month, and the computer
  const first = new Date(now.getFullYear(), now.getMonth(), 1), days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1.3fr 1fr", gap: px(12) }}>
      <div className="flex flex-col justify-center" style={tile}>
        <span style={{ fontSize: px(13), opacity: 0.75 }}>{now.toLocaleDateString([], { weekday: "long" })}</span>
        <span className="font-bold leading-none tabular-nums" style={{ fontSize: px(64), color: accent }}>{now.getDate()}</span>
        <span style={{ fontSize: px(15), fontWeight: 600 }}>{now.toLocaleDateString([], { month: "long", year: "numeric" })}</span>
      </div>
      <div className="grid grid-cols-7 content-center text-center tabular-nums" style={{ ...tile, gap: px(3), fontSize: px(11) }}>
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {Array.from({ length: days }, (_, i) => (
          <span key={i} className="rounded-full" style={{ padding: `${px(2)} 0`, background: i + 1 === now.getDate() ? accent : undefined, color: i + 1 === now.getDate() ? bg : undefined, fontWeight: i + 1 === now.getDate() ? 700 : 400 }}>{i + 1}</span>
        ))}
      </div>
      <div className="flex flex-col justify-center" style={{ ...tile, gap: px(10) }}>
        <span style={{ fontSize: px(13), fontWeight: 600 }}>This PC <span style={{ opacity: 0.6, fontWeight: 400 }}>(example)</span></span>
        <div style={bar("80%")} /><div style={bar("56%")} /><div style={bar("68%")} />
      </div>
    </div>
  );
}
