import { partOf } from "./shell-draw";
import type { Theme } from "./schema/theme";

/*
 * Where the taskbar sits, and the parts that follow it: Start always opens from its edge, Quick settings while it sits there,
 * and a top clock moves just below a top taskbar. The Taskbar page, the preview's drag and the Studio all move it through here.
 */
/** Start and Tray open from the taskbar's edge, just clear of it; without a taskbar, from the bottom. */
export function edge(t: Theme) {
  const b = partOf(t, "taskbar"), top = b?.props.position === "top", gap = (b ? b.props.height : 0) + 12;
  return { v: top ? "top" : "bottom", y: top ? gap : -gap } as const;
}
/** Quick settings is "next to the taskbar" while it opens from the taskbar's edge, just clear of it. Anywhere else, you put it there. */
export function onEdge(t: Theme) {
  const r = partOf(t, "tray"), { v, y } = edge(t);
  return !!r && r.frame.anchor.startsWith(`${v}-`) && r.frame.y === y;
}
export const SIDE_X = { left: 12, center: 0, right: -12 } as const;
/** Start always follows the taskbar; Quick settings only if it was on the taskbar's edge before the change, keeping its side. */
export function sync(t: Theme, trayFollows = true) {
  const { v, y } = edge(t), b = partOf(t, "taskbar");
  const below = b && b.props.position === "top" && !b.props.autoHide ? b.props.height + 16 : 0; // pills float 6 px down, plus a gap
  for (const p of t.components) {
    // a top taskbar would cover a clock in the top corners: the clock moves just below it, in the file itself, so the file,
    // the picture and dragging in the Studio all agree
    if (p.type === "clock" && p.frame.anchor.startsWith("top") && p.frame.y < below) p.frame = { ...p.frame, y: below };
    if (p.type === "island" && p.frame.anchor.startsWith("top") && p.frame.y < below) p.frame = { ...p.frame, y: below }; // the island too, so it never covers the bar
    if (p.type === "start") p.frame = { ...p.frame, anchor: `${v}-center`, y };
    if (p.type === "notifications") p.frame = { ...p.frame, anchor: `${v}-right`, y }; // opens from the clock's end of the taskbar
    if (p.type === "tray" && trayFollows) {
      const side = p.frame.anchor === "center" ? "right" : (p.frame.anchor.split("-")[1] as keyof typeof SIDE_X);
      p.frame = { ...p.frame, anchor: `${v}-${side}`, y };
    }
  }
}

/** Puts the taskbar on the top or bottom edge, and brings along what follows it. */
export function moveTaskbar(t: Theme, to: "top" | "bottom") {
  const b = partOf(t, "taskbar");
  if (!b) return;
  const keep = onEdge(t);
  b.props.position = to;
  b.frame.anchor = `${to}-center`;
  sync(t, keep);
}
