import type { Theme } from "./schema/theme";

/*
 * What a theme holds and what it can't do, worked out from the file alone, so the summary can't disagree with it.
 * The safety lines rest on the format: every field is checked, unknown fields are refused, and files are named, never linked.
 */
type Part = Theme["components"][number]["type"] | "wallpaper" | "windows" | "cursor" | "sounds" | "desktop" | "shortcuts" | "edge" | "motion" | "layout" | "system";
export const PART_NAME: Record<Part, string> = {
  wallpaper: "Wallpaper", dock: "Dock", clock: "Clock", taskbar: "Taskbar", launcher: "Launcher", start: "Start panel",
  tray: "Quick settings", windows: "Window style", cursor: "Cursor", sounds: "Sounds", desktop: "Desktop", shortcuts: "Desktop shortcuts", widget: "Widgets",
  rail: "Side rail", dashboard: "Dashboard", edge: "Screen frame", motion: "Motion", notifications: "Notification panel", island: "Island", layout: "Window layout",
  system: "Windows look",
};
/** Format 4 parts, the island and a window layout add something a theme on Windows never had, so a theme without them leaves nothing alone. */
export const EXTRAS: Part[] = ["rail", "dashboard", "edge", "motion", "island", "layout"];
const FILE_NAME = { image: ["picture", "pictures"], cursor: ["cursor", "cursors"], sound: ["sound", "sounds"], icon: ["icon", "icons"] } as const;
/** The fields this summary reads, and the ones it knowingly leaves out because they don't change what you see. */
export const READS: (keyof Theme)[] = ["assets", "displays", "components", "windows", "cursor", "sounds", "desktop", "shortcuts", "edge", "motion", "layout", "system"];
export const SKIPS: (keyof Theme)[] = ["format", "schemaVersion", "metadata", "compatibility", "designTokens"];

export function inside(t: Theme) {
  const has = new Set<Part>(["wallpaper", ...t.components.map((c) => c.type)]);
  if (t.windows) has.add("windows");
  if (t.cursor && Object.values(t.cursor).some(Boolean)) has.add("cursor");
  if (t.sounds && Object.values(t.sounds).some(Boolean)) has.add("sounds");
  if (t.desktop) has.add("desktop");
  if (t.edge) has.add("edge");
  if (t.motion) has.add("motion");
  if (t.layout) has.add("layout");
  if (t.system) has.add("system");
  const cuts = t.shortcuts ?? [];
  if (cuts.length) has.add("shortcuts");
  const all = Object.keys(PART_NAME) as Part[];
  // only files the theme uses count: a valid theme may list one it never uses
  const used = new Set<string>([...t.displays.map((d) => d.wallpaper.asset), ...Object.values(t.cursor ?? {}), ...Object.values(t.sounds ?? {}), ...cuts.map((c) => c.icon), t.system?.lockScreen].filter((x): x is string => !!x));
  const unused = t.assets.filter((a) => !used.has(a.id)).length;
  const files = (["image", "cursor", "sound", "icon"] as const).flatMap((kind) => {
    const of = t.assets.filter((a) => a.kind === kind && used.has(a.id));
    if (!of.length) return [];
    const types = [...new Set(of.map((a) => "." + a.file.split(".").pop()!.toLowerCase()))].sort();
    return [`${of.length} ${FILE_NAME[kind][of.length === 1 ? 0 : 1]} (${types.join(", ")})`];
  });
  let pins = 0, webSearch = false;
  for (const c of t.components) {
    if (c.type === "dock" || c.type === "start") pins += c.props.pinned.length;
    if (c.type === "launcher" && c.props.webSearch) webSearch = true;
  }
  // shortcuts that open something: programs and folders on this computer, or pages online
  const opens = cuts.filter((c) => c.target.kind === "app" || c.target.kind === "folder").length, links = cuts.filter((c) => c.target.kind === "link").length;
  return { parts: all.filter((p) => has.has(p)).map((p) => PART_NAME[p]), leavesAlone: all.filter((p) => !has.has(p) && !EXTRAS.includes(p)).map((p) => PART_NAME[p]), files, unused, pins, webSearch, opens, links };
}
