import type { CSSProperties } from "react";
import { BatteryFull, Search, SlidersHorizontal, Wifi } from "lucide-react";
import { px } from "./frame";

/*
 * How a Mac draws its own parts, for previews drawn as on a Mac. Apple's menu bar and Dock stay on a Mac, so they're drawn
 * the way macOS draws them, not in the theme's colours: what changes is what CrackedUI can change (the Dock's place and size,
 * the wallpaper, widgets, its own bar under the menu bar). No Apple logo or app icons: a plain mark and plain shapes.
 */
export const MENU_H = 24; // the menu bar's height on a 1280 px wide screen, as macOS draws it

/** Apple's menu bar: the app in front and its menus on the left, status icons, the date and the time on the right. */
export function MacMenuBar({ now }: { now: Date }) {
  const ic = (s: number): CSSProperties => ({ width: px(s), height: px(s), flex: "none" });
  return (
    <div data-part="menubar" aria-hidden className="absolute inset-x-0 top-0 flex items-center text-white"
      style={{ height: px(MENU_H), padding: `0 ${px(14)}`, gap: px(18), fontSize: px(13), background: "rgba(20,20,24,.32)", backdropFilter: `blur(${px(30)}) saturate(1.6)`,
        textShadow: "0 1px 2px rgba(0,0,0,.25)", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', system-ui, sans-serif", letterSpacing: "-0.01em" }}>
      <span style={{ width: px(12), height: px(12), borderRadius: px(3.5), background: "rgba(255,255,255,.92)", flex: "none" }} />
      <span style={{ fontWeight: 700 }}>Finder</span>
      {["File", "Edit", "View", "Go", "Window", "Help"].map((m) => <span key={m} style={{ fontWeight: 450, opacity: 0.95 }}>{m}</span>)}
      <span className="flex-1" />
      <span className="flex items-center" style={{ gap: px(16) }}>
        <BatteryFull aria-hidden style={ic(17)} /><Wifi aria-hidden style={ic(14)} /><Search aria-hidden style={ic(13)} /><SlidersHorizontal aria-hidden style={ic(13)} />
        <span style={{ fontWeight: 450, whiteSpace: "nowrap" }}>
          {now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}&nbsp;&nbsp;{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </span>
    </div>
  );
}

/** Apple's Dock glass, for a dock with icons of `icon` px: light frosted glass with a fine bright edge, and squircle icons. */
export const macDock = (icon: number): CSSProperties => ({
  background: "rgba(255,255,255,.17)", backdropFilter: `blur(${px(28)}) saturate(1.8)`, borderRadius: px(Math.round(icon * 0.36 + 6)),
  boxShadow: `inset 0 0 0 ${px(1)} rgba(255,255,255,.28), 0 ${px(10)} ${px(30)} rgba(0,0,0,.25)`, gap: px(6), padding: px(5),
});
export const macIcon = (icon: number): CSSProperties => ({ borderRadius: px(icon * 0.225) });

/** The window buttons a Mac puts at the top left: close, minimise, full screen. */
export function TrafficLights({ size = 12 }: { size?: number }) {
  return (
    <span className="flex items-center" style={{ gap: px(8) }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => (
        <span key={c} data-item={i === 0 ? "close" : undefined} style={{ width: px(size), height: px(size), borderRadius: "50%", background: c, boxShadow: `inset 0 0 0 ${px(0.5)} rgba(0,0,0,.18)` }} />
      ))}
    </span>
  );
}
