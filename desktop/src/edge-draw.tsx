import type { CSSProperties } from "react";
import { Power, Volume2, Wifi } from "lucide-react";
import { px } from "./frame";
import { partOf } from "./shell-draw";
import { resolve, type Theme } from "./schema/theme";

/*
 * The Edge shell parts (format 4) in a preview: a frame around the screen and a slim side rail growing out of it.
 * The frame is one rounded hole with a huge shadow around it, so wherever the hole's corners curve the frame curves
 * inward too, and the rail reads as part of the same shape. Drawn under the clock, dock and taskbar, so it never hides them.
 */
/** The screen space the frame and rail take on each side, in screen px, so other parts (shortcuts, layouts) leave it free. */
export function edgeInsets(t: Theme) {
  const band = t.edge?.thickness ?? 0, r = partOf(t, "rail"), w = r ? r.props.width + (band ? 0 : 8) : 0; // a floating rail sits 8 px in
  return { top: band, bottom: band, left: band + (r?.props.side === "left" ? w : 0), right: band + (r?.props.side === "right" ? w : 0) };
}

export function EdgeLayer({ t, now }: { t: Theme; now: Date }) {
  const e = t.edge, r = partOf(t, "rail");
  if (!e && !r) return null;
  const band = e?.thickness ?? 0, w = r?.props.width ?? 0, left = r?.props.side === "left";
  const hole: CSSProperties = { top: px(band), bottom: px(band), left: px(band + (left ? w : 0)), right: px(band + (r && !left ? w : 0)) };
  return (
    <div data-part="edge" aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {e && <div className="absolute" style={{ ...hole, borderRadius: px(Number(resolve(t, e.radius))), boxShadow: `0 0 0 ${px(4000)} ${resolve(t, e.color)}` }} />}
      {r && <Rail t={t} r={r} band={band} now={now} />}
    </div>
  );
}

type RailPart = NonNullable<ReturnType<typeof partOf<"rail">>>;

/** The rail: workspace dots at the top, a stacked clock and three quick icons at the bottom. Inside a frame it sits in the
 *  frame's band with no edge of its own; without one it floats as a rounded bar. */
function Rail({ t, r, band, now }: { t: Theme; r: RailPart; band: number; now: Date }) {
  const bg = resolve(t, r.style.background), accent = resolve(t, r.style.accent), text = resolve(t, r.style.text);
  const { width: w, side, clock, workspaces, autoHide } = r.props, inFrame = band > 0, gap = inFrame ? band : 8;
  const bar = partOf(t, "taskbar"), barH = bar && !bar.props.autoHide ? bar.props.height + 6 : 0; // the rail stops short of a taskbar
  const icon = Math.round(w * 0.34), dot = Math.max(5, Math.round(w * 0.16));
  const [hh, mm] = [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, "0")); // stacked, so no locale separator to split on
  return (
    <div data-part="rail" className={`absolute flex flex-col items-center justify-between transition-opacity ${autoHide ? "opacity-40" : ""}`}
      style={{
        [side]: px(gap), top: px(gap + (bar?.props.position === "top" ? barH : 0)), bottom: px(gap + (bar?.props.position === "bottom" ? barH : 0)), width: px(w), padding: `${px(w * 0.3)} 0`, color: text, boxSizing: "border-box",
        ...(inFrame ? {} : { background: `${bg}e0`, borderRadius: px(Number(resolve(t, r.style.radius)) + 4), backdropFilter: "blur(14px)", boxShadow: `inset 0 0 0 1px ${text}1f` }),
      }}>
      <div className="flex flex-col items-center" style={{ gap: px(dot * 0.9) }}>
        {Array.from({ length: workspaces }, (_, i) => (
          <span key={i} style={{ width: px(dot), height: px(i === 0 ? dot * 2.6 : dot), borderRadius: 99, background: i === 0 ? accent : `${text}${i < 3 ? "8c" : "40"}` }} />
        ))}
      </div>
      <div className="flex flex-col items-center" style={{ gap: px(w * 0.28) }}>
        {clock && (
          <div className="text-center font-semibold leading-none tabular-nums" style={{ fontSize: px(w * 0.32) }}>
            <div>{hh}</div><div style={{ marginTop: px(3), opacity: 0.7 }}>{mm}</div>
          </div>
        )}
        {[Wifi, Volume2].map((I, i) => <I key={i} style={{ width: px(icon), height: px(icon) }} />)}
        <span className="flex items-center justify-center rounded-full" style={{ width: px(w * 0.62), height: px(w * 0.62), background: accent, color: bg }}>
          <Power style={{ width: px(icon * 0.8), height: px(icon * 0.8) }} />
        </span>
      </div>
    </div>
  );
}
