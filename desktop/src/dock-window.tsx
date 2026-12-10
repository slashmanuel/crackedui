import { useEffect, useRef, useState, type CSSProperties } from "react";
import { invoke } from "@tauri-apps/api/core";
import { dockIcons, dockRect, type Rect } from "./dock-fit";
import { REACH, useDockMagnify } from "./dock-magnify";
import { dockTile } from "./preview";
import { checkTheme, resolve, type DockComponent, type Theme } from "./schema/theme";

/*
 * The dock on the real screen (docs/plans/native-apply.md, order of work, step 2). Apply in the app saves the theme here and asks
 * the Rust side (src-tauri/src/dock.rs) for a see-through window that stays on top; this page draws the dock inside it, the same
 * way the preview does (dockRect, dockTile, useDockMagnify), at real size. Clicking an app's tile opens it.
 */
export const DOCK_KEY = "crackedui.dock";
/** The work area the window was sized for, so the page draws the dock from the same numbers (Windows gives fractions when scaled). */
const AREA_KEY = "crackedui.dock.area";
type Area = { w: number; h: number };
const dockOf = (t: Theme) => t.components.find((c): c is DockComponent => c.type === "dock")!;
// the Windows taskbar stays, and the work area already leaves it out, so the theme's own taskbar takes no room
const onWindows = (t: Theme): Theme => ({ ...t, components: t.components.filter((c) => c.type !== "taskbar") });

/** The dock window's box in the work area, in logical px: the dock, plus room for icons to grow into when magnification is on. */
export function dockWindow(t: Theme, area: Area): Rect {
  const w = onWindows(t), r = dockRect(w, area), { icon, side } = dockIcons(w, area), d = dockOf(t), grow = (d.props.magnify ?? 100) / 100 - 1;
  const out = grow > 0 ? Math.ceil(icon * grow + 8) : 0, along = grow > 0 ? Math.ceil(icon * grow * REACH) : 0, a = d.frame.anchor;
  const box = side
    ? { x: r.x - (a.endsWith("right") ? out : 0), y: r.y - along, w: r.w + out, h: r.h + 2 * along }
    : { x: r.x - along, y: r.y - (a.startsWith("top") ? 0 : out), w: r.w + 2 * along, h: r.h + out };
  return { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
}

/** Where in its window the dock takes the pointer: the dock and the room its icons grow into, not the room at its ends. */
export function dockHot(t: Theme, area: Area): Rect {
  const win = dockWindow(t, area), r = dockRect(onWindows(t), area), { side } = dockIcons(onWindows(t), area);
  return side ? { x: 0, y: Math.round(r.y - win.y), w: win.w, h: Math.round(r.h) } : { x: Math.round(r.x - win.x), y: 0, w: Math.round(r.w), h: win.h };
}

/** Puts the theme's dock on the screen. `ownPins` is false for a theme file someone else made: its apps are left out. */
export async function showDock(t: Theme, ownPins: boolean) {
  if (!dockOf(t)) return hideDock(); // a theme without a dock takes the last one away
  const kept: Theme = structuredClone(t);
  if (!ownPins) dockOf(kept).props.pinned = [];
  const area = await invoke<Area>("work_area");
  localStorage.setItem(DOCK_KEY, JSON.stringify(kept));
  localStorage.setItem(AREA_KEY, JSON.stringify(area));
  await invoke("show_dock", { list: dockOf(kept).props.pinned.map((p) => p.path), place: dockWindow(kept, area), inside: dockHot(kept, area) });
}
export async function hideDock() {
  localStorage.removeItem(DOCK_KEY);
  localStorage.removeItem(AREA_KEY);
  await invoke("hide_dock");
}
/** The last dock comes back when the app starts again; a saved theme that no longer passes the rules is dropped. */
export function savedDock(): Theme | null {
  try { const r = checkTheme(JSON.parse(localStorage.getItem(DOCK_KEY) ?? "null")); return r.ok && r.theme.components.some((c) => c.type === "dock") ? r.theme : null; }
  catch { return null; }
}
function savedArea(): Area {
  try { const a = JSON.parse(localStorage.getItem(AREA_KEY) ?? "null"); if (a && a.w > 0 && a.h > 0) return { w: a.w, h: a.h }; } catch { /* the screen's own size below */ }
  return { w: window.screen.availWidth, h: window.screen.availHeight };
}
export const restoreDock = () => { const t = savedDock(); return t ? showDock(t, true) : Promise.resolve(); };

/** The page inside the dock window. */
export function DockWindow() {
  const [t] = useState(savedDock), stage = useRef<HTMLDivElement>(null), [failed, setFailed] = useState<{ i: number; why: string } | null>(null), timer = useRef(0);
  useDockMagnify(stage, t ?? ({ components: [] } as unknown as Theme), !!t);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!t) return null;
  const area = savedArea(), w = onWindows(t);
  const d = dockOf(t), r = dockRect(w, area), { icon, slots, side } = dockIcons(w, area), a = d.frame.anchor;
  const accent = resolve(t, d.style.accent), surface = resolve(t, d.style.background), radius = Number(resolve(t, d.style.radius));
  const text = t.designTokens.color.text ?? "#ffffff";
  // pinned to the window's edge the dock grows away from: the window was sized around it with room on that side (dockWindow)
  const at: CSSProperties = side
    ? { top: "50%", translate: "0 -50%", [a.endsWith("left") ? "left" : "right"]: 0 }
    : { left: "50%", translate: "-50% 0", [a.startsWith("top") ? "top" : "bottom"]: 0 };
  const open = (i: number) => invoke("launch_pin", { i }).then(() => setFailed(null), (e) => {
    setFailed({ i, why: String(e) }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setFailed(null), 4000);
  });
  return (
    <div ref={stage} data-dock-stage style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      <p role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>{failed ? `${d.props.pinned[failed.i]?.name} couldn't be opened: ${failed.why}` : ""}</p>
      <nav data-part="dock" aria-label="Dock" style={{
        position: "absolute", ...at, width: r.w, height: r.h, boxSizing: "border-box", display: "flex", flexDirection: side ? "column" : "row",
        alignItems: "center", justifyContent: "center", gap: 10, padding: 10, borderRadius: radius + 8, background: `${surface}ee`, border: `1px solid ${text}22`,
        fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif',
      }}>
        {Array.from({ length: slots }, (_, i) => {
          const app = d.props.pinned[i];
          const tile: CSSProperties = { flex: "none", width: icon, height: icon, borderRadius: Math.min(radius, icon / 2), ...dockTile(!!app, { accent, text }) };
          return app ? (
            <span key={i} role="button" tabIndex={0} aria-label={`Open ${app.name}`} title={failed?.i === i ? `${app.name} couldn't be opened` : app.name}
              onClick={() => open(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(i); } }}
              style={{ ...tile, display: "grid", placeItems: "center", cursor: "pointer", color: surface, fontWeight: 600, fontSize: Math.round(icon * 0.42),
                outline: failed?.i === i ? "2px solid #ff6b6b" : undefined, outlineOffset: 2 }}>
              {[...app.name][0].toUpperCase()}
            </span>
          ) : <span key={i} style={tile} />;
        })}
      </nav>
    </div>
  );
}
