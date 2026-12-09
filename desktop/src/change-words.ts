import type { TaskbarComponent, Theme } from "./schema/theme";
import { PART_NAME } from "./inside";
import { TASKBAR_ITEM, taskbarItems, TOGGLE, trayIconsOf } from "./shell-draw";

/*
 * A change in plain words, worked out from the theme before and after, so every page's edits get a name without each
 * control having to supply one: "Dock moved to the left", "Clock set to 12-hour". Null when nothing you can see changed
 * (a save only renames the theme).
 */
const comp = (t: Theme, type: string) => t.components.find((c) => c.type === type) as { frame: { anchor: string; x: number; y: number }; props: Record<string, unknown> } | undefined;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const side = (anchor: string) => (anchor.endsWith("left") ? "left" : anchor.endsWith("right") ? "right" : "bottom");

/** A change that touches several parts at once (a mood) names itself: call it inside edit() with the theme before and after.
 *  Keyed by what the theme looked like on both sides, not its name or object, so saving or renaming it keeps the name for Undo,
 *  and a hand edit that happens to land on the same look is still described as itself. */
const NAMED = new Map<string, string>();
const look = (t: Theme) => JSON.stringify({ ...t, metadata: null, schemaVersion: 0 }); // the version is settled after the name is given
const pair = (a: Theme, b: Theme) => look(a) + "|" + look(b);
export const nameChange = (before: Theme, after: Theme, words: string) => {
  NAMED.set(pair(before, after), words);
  if (NAMED.size > 100) NAMED.delete(NAMED.keys().next().value!); // as long as the undo history, no longer
};

/** Takes back a name given with nameChange, when the change it named was only a step on the way (a drag's frame). */
export const forgetName = (before: Theme, after: Theme) => { NAMED.delete(pair(before, after)); };

export function describe(a: Theme, b: Theme): string | null {
  const named = NAMED.size ? NAMED.get(pair(a, b)) : undefined;
  if (named) return named;
  if (a.metadata.id !== b.metadata.id && b.assets.some((x) => !a.assets.some((y) => y.sha256 === x.sha256))) return `Switched to ${b.metadata.name}`;
  const da = comp(a, "dock"), db = comp(b, "dock"), ca = comp(a, "clock"), cb = comp(b, "clock");
  if (da && db && !same(da, db)) {
    const made = ca && cb && side(ca.frame.anchor) !== side(cb.frame.anchor) ? `, clock to the ${side(cb.frame.anchor)}` : ""; // the clock makes way
    if (side(da.frame.anchor) !== side(db.frame.anchor)) return `Dock moved to the ${side(db.frame.anchor)}${made}`;
    if (da.props.iconSize !== db.props.iconSize) return `Dock icons set to ${db.props.iconSize} px`;
    const gap = (d: typeof da) => Math.abs(d.frame.anchor === "bottom-center" ? d.frame.y : d.frame.x);
    if (gap(da) !== gap(db)) return `Dock gap set to ${gap(db)} px`;
    if (da.props.autoHide !== db.props.autoHide) return db.props.autoHide ? "Dock hides until pointed at" : "Dock always shows";
  }
  const ta = a.components.find((c): c is TaskbarComponent => c.type === "taskbar"), tb = b.components.find((c): c is TaskbarComponent => c.type === "taskbar");
  if (ta && tb && ta.props.position !== tb.props.position) return `Taskbar moved to the ${tb.props.position}`; // before the clock: a top clock makes way for it
  if (ta && tb && (ta.props.items || tb.props.items) && !same(taskbarItems(ta), taskbarItems(tb))) { // a look switch alone changes only the default order
    const ia = taskbarItems(ta), ib = taskbarItems(tb), added = ib.find((k) => !ia.includes(k)), gone = ia.find((k) => !ib.includes(k));
    return added ? `${TASKBAR_ITEM[added].label} added to the taskbar` : gone ? `${TASKBAR_ITEM[gone].label} taken off the taskbar` : "Taskbar items reordered";
  }
  if (ta && tb && (ta.props.trayIcons || tb.props.trayIcons) && !same(trayIconsOf(a, ta), trayIconsOf(b, tb))) {
    const ia = trayIconsOf(a, ta), ib = trayIconsOf(b, tb), added = ib.find((k) => !ia.includes(k)), gone = ia.find((k) => !ib.includes(k));
    return added ? `${TOGGLE[added].label} icon added to the taskbar` : gone ? `${TOGGLE[gone].label} icon taken off the taskbar` : "Taskbar icons reordered";
  }
  if (!ca !== !cb) return cb ? "Clock switched on" : "Clock switched off";
  if (ca && cb && !same(ca, cb)) {
    if (ca.props.hour12 !== cb.props.hour12) return `Clock set to ${cb.props.hour12 ? "12" : "24"}-hour`;
    if (ca.props.showDate !== cb.props.showDate) return cb.props.showDate ? "Date shown under the clock" : "Date hidden";
    if (!same(ca.frame, cb.frame)) return "Clock moved";
  }
  if (a.designTokens.color.accent !== b.designTokens.color.accent) return "Accent colour changed"; // a matched pair names itself (match-wall.ts)
  if (!same(a.displays, b.displays)) return "Wallpaper changed";
  const changed = (Object.keys(PART_NAME) as (keyof typeof PART_NAME)[]).filter((p) =>
    p === "wallpaper" ? false : p in a || p in b ? !same(a[p as keyof Theme], b[p as keyof Theme]) : !same(comp(a, p), comp(b, p)));
  if (changed.length) return `${PART_NAME[changed[0]]}${changed.length > 1 ? ` and ${changed.length - 1} more` : ""} changed`;
  if (!same(a.designTokens, b.designTokens)) return "Colours and fonts changed";
  return null;
}
