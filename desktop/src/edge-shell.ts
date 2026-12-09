import { partOf } from "./shell-draw";
import { settleVersion, type Component, type Theme } from "./schema/theme";

/*
 * The Edge shell as one switch: a frame round the screen, a side rail and a dashboard from the top edge, all in the theme's
 * own colours (the dock's shared styles), so turning it on needs no other step. Turning it off takes all of it away and the
 * file goes back to the oldest format that can hold it. A clock or widget moved clear of the rail stays where it was moved.
 */
const link = (t: Theme, group: "color" | "typography", name: string, own: string) => (name in t.designTokens[group] ? `{${group}.${name}}` : own);

export const hasEdgeShell = (t: Theme) => !!(t.edge || partOf(t, "rail") || partOf(t, "dashboard"));

export function setEdgeShell(d: Theme, on: boolean) {
  if (!on) {
    delete d.edge; delete d.motion;
    d.components = d.components.filter((c) => c.type !== "rail" && c.type !== "dashboard");
    return settleVersion(d);
  }
  const dock = partOf(d, "dock")!, display = d.displays[0].id, text = link(d, "color", "text", "#ffffff");
  const panel = { background: dock.style.background, accent: dock.style.accent, text, radius: dock.style.radius };
  d.edge ??= { thickness: 8, color: dock.style.background, radius: dock.style.radius };
  d.motion ??= { panels: "spring", speed: "normal" };
  const add: Component[] = [], side = dock.frame.anchor.endsWith("left") ? "right" as const : "left" as const; // never under a side dock
  if (!partOf(d, "rail")) add.push({ id: "rail", type: "rail", display, layer: "above-windows", frame: { anchor: `center-${side}`, x: 0, y: 0, width: 48, height: "auto" }, style: panel, props: { side, width: 48, clock: !partOf(d, "clock"), workspaces: 5, autoHide: false } });
  if (!partOf(d, "dashboard")) add.push({ id: "dashboard", type: "dashboard", display, layer: "above-windows", frame: { anchor: "top-center", x: 0, y: 0, width: 640, height: 320 }, style: { ...panel, font: link(d, "typography", "ui", "system") }, props: { edge: "top", tabs: ["overview", "media", "performance", "workspaces"], hotkey: "win+shift+d" } });
  d.components.push(...add);
  clearRail(d);
  return settleVersion(d);
}

/** The clock and widgets on the rail's side move clear of it and of the frame, in the file itself, as a clock moves below a
 *  top taskbar. Run again whenever the rail changes side or the frame gets thicker. */
export function clearRail(d: Theme) {
  const r = partOf(d, "rail"), band = d.edge?.thickness ?? 0;
  if (!r) return;
  const need = band + r.props.width + 12, sign = r.props.side === "left" ? 1 : -1;
  for (const c of d.components) if ((c.type === "clock" || c.type === "widget") && c.frame.anchor.endsWith(r.props.side) && c.frame.x * sign < need) c.frame = { ...c.frame, x: need * sign };
}
