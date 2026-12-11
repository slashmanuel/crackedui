import "../zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { version as APP_VERSION } from "../../package.json";
import { parseThemeBytes } from "./raw";
import { MAX_WIDGETS, WIDGET_STYLE_GROUP, widgetComponent } from "./widgets";
import { shown } from "./text";

/*
 * The theme contract, schema version 7 (version 1: docs/architecture-decisions.md, Q2, approved 7 Dec 2026;
 * version 2: docs/format-v2-proposal.md, version 3: docs/format-v3-proposal.md and version 4: docs/format-v4-proposal.md,
 * all approved by Shimul 8 Dec 2026; version 5: docs/format-v5-proposal.md, approved 9 Dec 2026; version 6:
 * docs/format-v6-proposal.md, approved 9 Dec 2026; version 7:
 * docs/format-v7-proposal.md, built 10 Dec 2026).
 * An older file is a newer file that uses none of the newer parts, so every file still opens, and a theme says the
 * lowest version it needs.
 * Mirrored rule for rule in crates/theme. Both are tested against resources/default-themes and resources/theme-fixtures,
 * and src/schema/parity.test.ts checks they give the same verdict on every one of those files (run on GitHub, see CI).
 * A theme is data only: no field can hold code, CSS or shell commands. The one web address a theme can hold is a desktop
 * shortcut's https:// link, which an imported theme brings in switched off.
 * Order of checks: raw bytes (raw.ts) → header (is it a theme, and new enough for this app?) → strict shape → cross-references.
 */
export { APP_VERSION };

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "a colour like #5fe3cf");
// a label: no control characters, no space at either end. Plain rules, so crates/theme can match them exactly.
const label = z.string().min(1).max(40).regex(/^[^\u0000-\u001f ]([^\u0000-\u001f]*[^\u0000-\u001f ])?$/, "1 to 40 characters, no control characters, no space at either end");
const id = z.string().max(40).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase words joined by dashes");
const semver = z.string().regex(/^\d+\.\d+\.\d+$/, "a version like 1.0.0");
const whole = (min: number, max: number) => z.int().min(min).max(max);
// Windows treats these names as devices whatever the extension, and drops trailing spaces first: "nul .jpg" is not a file
const notDevice = (s: string) => !/^(con|prn|aux|nul|com[1-9\u00b9\u00b2\u00b3]|lpt[1-9\u00b9\u00b2\u00b3]|conin\$|conout\$)$/i.test(s.split(".")[0].trimEnd());
// a file name only, resolved inside the app's folder for that kind of asset: no folders, so no way out of it
const named = (ext: string, example: string) => z.string().max(80).regex(new RegExp(`^[a-z0-9][a-z0-9._-]*\\.(${ext})$`, "i"), `a file name like ${example}`).refine(notDevice, "a reserved Windows name");
const fileName = named("jpe?g|png|webp", "midnight-city.jpg");

/** A link to a design token: exactly {group.name}. Looked up in the theme's own tokens only, never by walking object properties. */
export const TOKEN_LINK = /^\{([a-z]+)\.([a-z0-9]+(?:-[a-z0-9]+)*)\}$/;
const link = TOKEN_LINK.source.slice(1, -1);
const colorValue = z.string().regex(new RegExp(`^(#[0-9a-fA-F]{6}|${link})$`), "a colour like #5fe3cf, or a token link like {color.accent}");
const radiusValue = z.union([whole(0, 48), z.string().regex(TOKEN_LINK, "a token link like {radius.md}")]);

/** The last five are format 3 and bundled with the app, so they look the same on every PC. */
export const UiFont = z.enum(["system", "rounded", "serif", "mono", "tech", "display", "handwritten", "condensed", "modern", "geometric"]);
export const V3_FONTS: readonly string[] = ["display", "handwritten", "condensed", "modern", "geometric"];
export type UiFont = z.infer<typeof UiFont>;
const fontValue = z.union([UiFont, z.string().regex(TOKEN_LINK, "a token link like {typography.ui}")]);
export const WallpaperFit = z.enum(["cover", "contain", "center", "tile"]);
export const Anchor = z.enum(["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]);
export type Anchor = z.infer<typeof Anchor>;
export const Layer = z.enum(["above-windows", "desktop"]);

/** Where a component sits: its anchor point is pinned to the same point of the display, then moved by x and y.
 *  Lengths are device-independent pixels (pixels at 100% scaling). "auto" lets the component size itself. */
const length = z.union([whole(1, 10000), z.literal("auto")]);
const Frame = z.strictObject({ anchor: Anchor, x: whole(-10000, 10000), y: whole(-10000, 10000), width: length, height: length });

/** A pinned app: a Windows path to an .exe or a shortcut. Templates ship with none, because paths differ per computer.
 *  Passing this check doesn't make a pin safe to launch: pins in an imported theme need the person's yes, one by one
 *  (docs/architecture-decisions.md, Security, decided 7 Dec 2026). */
// characters that don't show, or that flip the order of what follows, so a path or name could read as something else
/** A Windows path that reads as what it is: no folder or file named like a device (nul, com1), none ending in a space or dot. */
// a name ending in a space or dot is one Windows silently trims, so "run.bat ." would open run.bat
const plainPath = (p: string) => shown(p) && p.split("\\").slice(1).filter(Boolean).every((s) => notDevice(s) && !/[ .]$/.test(s));
export const PinnedApp = z.strictObject({
  name: label.refine(shown, "a name with no hidden characters"),
  path: z.string().max(260).regex(/^[a-z]:\\[^<>"|?*:\u0000-\u001f]+\.(exe|lnk)$/i, "a full path to an .exe or .lnk file")
    .refine(plainPath, "a path with no device names (like nul or com1), no name ending in a space or dot, and no hidden characters"),
});

const base = { id, display: id, layer: Layer, frame: Frame };
export const DockComponent = z.strictObject({
  ...base,
  type: z.literal("dock"),
  style: z.strictObject({ background: colorValue, accent: colorValue, radius: radiusValue }),
  // magnify (format 6): how big the icon under the pointer grows, in percent of iconSize, as on a Mac. Left out, icons stay still
  props: z.strictObject({ iconSize: whole(32, 80), autoHide: z.boolean(), pinned: z.array(PinnedApp).max(24), magnify: whole(110, 200).optional() }),
});
export const ClockComponent = z.strictObject({
  ...base,
  type: z.literal("clock"),
  style: z.strictObject({ color: colorValue, font: fontValue }),
  // face (format 6): how the time is drawn. Left out, it's "digital", the look every older theme has
  props: z.strictObject({ hour12: z.boolean(), showDate: z.boolean(), face: z.enum(["digital", "stacked", "analog", "ring"]).optional() }),
});
/* ---------- version 2 parts: all drawn by the app itself; none touches the real Windows taskbar, Start menu or Explorer ---------- */
const panelStyle = z.strictObject({ background: colorValue, accent: colorValue, radius: radiusValue });
export const TrayToggle = z.enum(["wifi", "bluetooth", "volume", "brightness", "night-light", "focus", "battery", "notifications", "language", "power"]);
/** What a taskbar can hold (format 4). */
export const TaskbarItem = z.enum(["start", "search", "apps", "tray", "clock"]);
export const TaskbarComponent = z.strictObject({
  ...base,
  type: z.literal("taskbar"),
  style: z.strictObject({ background: colorValue, accent: colorValue, text: colorValue, radius: radiusValue }),
  // look (format 3): "pills" draws separate floating capsules instead of one bar; left out, it is a bar
  // items (format 4): what the taskbar holds, left to right; left out, the start button, apps, quick settings and the clock
  // trayIcons (format 4): which quick settings icons sit on the taskbar, in order; left out, they follow the Quick settings buttons
  props: z.strictObject({
    position: z.enum(["bottom", "top"]), height: whole(32, 64), labels: z.boolean(), centered: z.boolean(), autoHide: z.boolean(), look: z.enum(["bar", "pills"]).optional(),
    items: z.array(TaskbarItem).max(5).refine((t) => new Set(t).size === t.length, "each item once").optional(),
    trayIcons: z.array(TrayToggle).max(10).refine((t) => new Set(t).size === t.length, "each icon once").optional(),
  }),
});
/** Hotkeys the launcher may take: a short list, so a theme can't grab a key Windows or another app relies on. */
export const LauncherHotkey = z.enum(["alt+space", "ctrl+space", "ctrl+alt+space", "win+shift+space"]);
export const LauncherComponent = z.strictObject({
  ...base,
  type: z.literal("launcher"),
  style: z.strictObject({ background: colorValue, accent: colorValue, radius: radiusValue, font: fontValue }),
  props: z.strictObject({ hotkey: LauncherHotkey, width: whole(480, 900), results: whole(4, 12), webSearch: z.boolean() }),
});
export const StartComponent = z.strictObject({
  ...base,
  type: z.literal("start"),
  style: panelStyle,
  props: z.strictObject({ columns: whole(3, 8), showRecent: z.boolean(), pinned: z.array(PinnedApp).max(48) }),
});
/** Quick settings buttons added in theme format 3: a theme that shows one needs schemaVersion 3. */
export const V3_TOGGLES: readonly string[] = ["notifications", "language", "power"];
export const TrayComponent = z.strictObject({
  ...base,
  type: z.literal("tray"),
  style: panelStyle,
  props: z.strictObject({ toggles: z.array(TrayToggle).max(10).refine((t) => new Set(t).size === t.length, "each toggle once"), showMedia: z.boolean() }),
});
const V2_TYPES = ["taskbar", "launcher", "start", "tray"] as const;

/** A widget (format 3): one of the kinds the app draws itself, see ./widgets. */
export const WidgetComponent = widgetComponent(base, colorValue, radiusValue, fontValue);

/* ---------- version 4 parts, the Edge shell (docs/format-v4-proposal.md): drawn by the app in its own layer, like the rest ---------- */
/** A slim vertical bar. A part of its own, so the taskbar and everything that measures it stay as they are. */
export const RailComponent = z.strictObject({
  ...base,
  type: z.literal("rail"),
  style: z.strictObject({ background: colorValue, accent: colorValue, text: colorValue, radius: radiusValue }),
  props: z.strictObject({ side: z.enum(["left", "right"]), width: whole(36, 72), clock: z.boolean(), workspaces: whole(0, 10), autoHide: z.boolean() }),
});
export const DashboardTab = z.enum(["overview", "media", "performance", "workspaces"]);
/** With Shift, for the same AltGr reason as the shortcut keys; Win+D alone is Windows' own "show desktop". */
export const DashboardHotkey = z.enum(["win+shift+d", "ctrl+alt+shift+d"]);
/** A panel that grows out of one screen edge, with tabs of tiles. */
export const DashboardComponent = z.strictObject({
  ...base,
  type: z.literal("dashboard"),
  style: z.strictObject({ background: colorValue, accent: colorValue, text: colorValue, radius: radiusValue, font: fontValue }),
  props: z.strictObject({ edge: z.enum(["top", "left", "right"]), tabs: z.array(DashboardTab).min(1).max(4).refine((t) => new Set(t).size === t.length, "each tab once"), hotkey: DashboardHotkey }),
});
const V4_TYPES = ["rail", "dashboard"] as const;

/* ---------- version 6 parts (docs/format-v6-proposal.md): drawn by the app in its own layer; Windows' own panels are never touched ---------- */
/** The notification panel: opened from the taskbar clock, as on Windows 11. Sample notifications are shapes, never invented text. */
export const NotificationsComponent = z.strictObject({
  ...base,
  type: z.literal("notifications"),
  style: z.strictObject({ background: colorValue, accent: colorValue, text: colorValue, radius: radiusValue }),
  props: z.strictObject({ showCalendar: z.boolean() }),
});
/** What the island can show, in order of what it shows first when several change at once. */
export const ISLAND_SHOWS = ["media", "volume", "battery"] as const;
/** The island: a pill near the top that grows for a moment when the music, the volume or the battery changes. */
export const IslandComponent = z.strictObject({
  ...base,
  type: z.literal("island"),
  style: z.strictObject({ background: colorValue, accent: colorValue, text: colorValue }),
  props: z.strictObject({ shows: z.array(z.enum(ISLAND_SHOWS)).min(1).max(3).refine((s) => new Set(s).size === s.length, "each one once"), expandOnHover: z.boolean() }),
});
const V6_TYPES = ["notifications", "island"] as const;

export const Component = z.discriminatedUnion("type", [DockComponent, ClockComponent, TaskbarComponent, LauncherComponent, StartComponent, TrayComponent, WidgetComponent, RailComponent, DashboardComponent, NotificationsComponent, IslandComponent]);
export type DockComponent = z.infer<typeof DockComponent>;
export type ClockComponent = z.infer<typeof ClockComponent>;
export type TaskbarComponent = z.infer<typeof TaskbarComponent>;
export type TaskbarItem = z.infer<typeof TaskbarItem>;
export type LauncherComponent = z.infer<typeof LauncherComponent>;
export type StartComponent = z.infer<typeof StartComponent>;
export type TrayComponent = z.infer<typeof TrayComponent>;
export type WidgetComponent = z.infer<typeof WidgetComponent>;
export type RailComponent = z.infer<typeof RailComponent>;
export type DashboardComponent = z.infer<typeof DashboardComponent>;
export type NotificationsComponent = z.infer<typeof NotificationsComponent>;
export type IslandComponent = z.infer<typeof IslandComponent>;
export type Component = z.infer<typeof Component>;

/** Which token group each style field may link to. */
const panel = { background: "color", accent: "color", radius: "radius" } as const;
const STYLE_GROUP: Record<Component["type"], Record<string, keyof Theme["designTokens"]>> = {
  dock: { ...panel },
  clock: { color: "color", font: "typography" },
  taskbar: { ...panel, text: "color" },
  launcher: { ...panel, font: "typography" },
  start: { ...panel },
  tray: { ...panel },
  widget: { ...WIDGET_STYLE_GROUP },
  rail: { ...panel, text: "color" },
  dashboard: { ...panel, text: "color", font: "typography" },
  notifications: { ...panel, text: "color" },
  island: { background: "color", accent: "color", text: "color" },
};

/** The window layouts the app ships (src/layouts.ts LAYOUTS, kept equal by a test), and the gaps it offers between windows. */
export const LAYOUT_IDS = ["side", "main-notes", "stack", "three", "wide-centre", "grid", "focus"] as const;
/** A theme's window layout (format 6): one of the app's layouts and its gap. Windows are arranged by the app, never by the file. */
const ThemeLayout = z.strictObject({ id: z.enum(LAYOUT_IDS), gap: z.union([z.literal(0), z.literal(8), z.literal(16)]) });

/** Border colour and corner style, for the app's own windows only: Windows lets an app set these on its own windows and no others. */
export const WindowCorners = z.enum(["default", "round", "small", "square"]);
const WindowStyle = z.strictObject({ border: colorValue, corners: WindowCorners });
/** The pointer shapes a cursor scheme can replace, in Windows' own order. */
export const CURSOR_ROLES = ["arrow", "help", "working", "busy", "precision", "text", "unavailable", "resize-vertical", "resize-horizontal", "resize-diagonal-1", "resize-diagonal-2", "move", "link"] as const;
const CursorScheme = z.strictObject(Object.fromEntries(CURSOR_ROLES.map((r) => [r, id.optional()])) as Record<(typeof CURSOR_ROLES)[number], z.ZodOptional<typeof id>>);
/** The moments the app's own parts can make a sound. */
export const SOUND_EVENTS = ["click", "open", "close", "notify"] as const;
const SoundSet = z.strictObject(Object.fromEntries(SOUND_EVENTS.map((e) => [e, id.optional()])) as Record<(typeof SOUND_EVENTS)[number], z.ZodOptional<typeof id>>);

/* ---------- version 3 parts: drawn by the app in its own layer over the wallpaper; Explorer's own icons are never touched ---------- */
export const DesktopCorner = z.enum(["top-left", "top-right", "bottom-left", "bottom-right"]);
const DesktopStyle = z.strictObject({
  corner: DesktopCorner, iconSize: whole(32, 96), spacingX: whole(0, 64), spacingY: whole(0, 64),
  label: colorValue, labelShadow: z.boolean(), tint: colorValue, tintStrength: whole(0, 60),
});
// file types Windows runs rather than opens: a "folder" ending in one of these could start a program
const RUNS = /\.(appinstaller|application|appref-ms|appx|appxbundle|bat|chm|cmd|com|cpl|diagcab|dll|exe|gadget|hta|inf|iso|jar|jnlp|js|jse|library-ms|lnk|msc|msi|msix|msixbundle|msp|pif|ps1|psc1|psm1|reg|scf|scr|sct|search-ms|settingcontent-ms|theme|themepack|url|vbe|vbs|vhd|vhdx|ws|wsc|wsf|wsh|xll)$/i;
/** Where a desktop shortcut goes: an app, a folder, an https:// page, or a page of CrackedUI itself. Nothing else. */
export const ShortcutTarget = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("app"), value: PinnedApp.shape.path }),
  z.strictObject({ kind: z.literal("folder"), value: z.string().max(260).regex(/^[a-z]:\\([^<>"|?*:\u0000-\u001f]*[^<>"|?*:\u0000-\u001f .])?$/i, "a full path to a folder, like C:\\Users")
    .refine((p) => !RUNS.test(p.replace(/\\+$/, "")), "a folder, not a file Windows would run")
    .refine(plainPath, "a path with no device names (like nul or com1), no name ending in a space or dot, and no hidden characters") }),
  z.strictObject({ kind: z.literal("link"), value: z.string().max(2000).regex(/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?(\/[^\s"<>\\^`{|}\u0000-\u001f]*)?$/i, "an https:// web address").refine(shown, "an address with no hidden characters") }),
  z.strictObject({ kind: z.literal("page"), value: id }),
]);
/** Hotkeys a shortcut may take: a short list, so a theme can't grab a key Windows or another app relies on. */
// with Shift, because on many keyboards (German, Polish, French) Ctrl+Alt is AltGr, and Ctrl+Alt+7 types a character
export const ShortcutHotkey = z.enum(["ctrl+alt+shift+1", "ctrl+alt+shift+2", "ctrl+alt+shift+3", "ctrl+alt+shift+4", "ctrl+alt+shift+5", "ctrl+alt+shift+6", "ctrl+alt+shift+7", "ctrl+alt+shift+8", "ctrl+alt+shift+9"]);
// `enabled` is false for every app, folder and link shortcut an imported theme brings, until you say yes to each one
const Shortcut = z.strictObject({ id, label: label.refine(shown, "a name with no hidden characters"), target: ShortcutTarget, icon: id.optional(), hotkey: ShortcutHotkey.optional(), col: whole(0, 31), row: whole(0, 31), enabled: z.boolean() });

/** Version 4: a frame around the whole screen that the rail and the dashboard grow out of. */
const EdgeStyle = z.strictObject({ thickness: whole(2, 24), color: colorValue, radius: radiusValue });
/** Version 4: how the app's own panels move. Reduced motion in Windows always wins and gives a short fade. */
export const MotionStyle = z.strictObject({ panels: z.enum(["spring", "glide", "still"]), speed: z.enum(["calm", "normal", "quick"]) });

/** Format 7: settings Windows draws itself, written into a .theme file on Apply. Each part is optional; an empty block says nothing.
 *  Windows has two modes, one for its own parts (taskbar, Start) and one for apps, so a theme names both. */
export const Mode = z.enum(["light", "dark"]);
const SystemLook = z.strictObject({ appearance: z.strictObject({ windows: Mode, apps: Mode }).optional(), accent: colorValue.optional(), lockScreen: id.optional() })
  .refine((s) => Object.values(s).some((v) => v !== undefined), "set at least one of appearance, accent or lockScreen, or leave system out");

const hash = z.string().regex(/^[0-9a-f]{64}$/, "64 lowercase hex characters");
const Asset = z.discriminatedUnion("kind", [
  z.strictObject({ id, kind: z.literal("image"), file: fileName, sha256: hash, bytes: whole(1, 50_000_000) }),
  z.strictObject({ id, kind: z.literal("cursor"), file: named("cur|ani", "arrow.cur"), sha256: hash, bytes: whole(1, 1_000_000) }),
  z.strictObject({ id, kind: z.literal("sound"), file: named("wav", "click.wav"), sha256: hash, bytes: whole(1, 2_000_000) }),
  z.strictObject({ id, kind: z.literal("icon"), file: named("png|webp|ico", "folder.png"), sha256: hash, bytes: whole(1, 512_000) }),
]);
const tokens = <T extends z.ZodType>(value: T) => z.record(z.string().max(32).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "token names are lowercase words joined by dashes"), value)
  .refine((r) => Object.keys(r).length <= 64, "at most 64 tokens in a group");

const Shape = z.strictObject({
  format: z.literal("crackedui.theme"),
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]),
  metadata: z.strictObject({
    id,
    name: label,
    version: semver,
    author: label.optional(),
    description: z.string().max(280).regex(/^[^\u0000-\u001f]*$/, "no control characters").optional(),
  }),
  compatibility: z.strictObject({
    minimumAppVersion: semver,
    minimumRuntimeVersion: semver,
    // "macos" (format 5): the theme was also made for a Mac. Listing it is optional; a theme that lists only "windows" reads as it always has
    platforms: z.array(z.enum(["windows", "macos"])).min(1).refine((p) => new Set(p).size === p.length, "each platform once"),
  }),
  designTokens: z.strictObject({ color: tokens(hex), typography: tokens(UiFont), radius: tokens(whole(0, 48)) }),
  assets: z.array(Asset).max(64),
  displays: z.array(z.strictObject({ id, match: z.literal("primary"), wallpaper: z.strictObject({ asset: id, fit: WallpaperFit }) }))
    .length(1, "exactly one display for now"),
  components: z.array(Component).max(32),
  windows: WindowStyle.optional(),
  cursor: CursorScheme.optional(),
  sounds: SoundSet.optional(),
  desktop: DesktopStyle.optional(),
  shortcuts: z.array(Shortcut).max(48).optional(),
  edge: EdgeStyle.optional(),
  motion: MotionStyle.optional(),
  layout: ThemeLayout.optional(),
  system: SystemLook.optional(),
});
export type Theme = z.infer<typeof Shape>;
/** Every top-level field a theme can have, so summaries of a theme can prove they cover all of them. */
export const THEME_KEYS = Object.keys(Shape.shape) as (keyof Theme)[];
export type Asset = Theme["assets"][number];

/** True when a theme uses any version 2 part, so it must say schemaVersion 2. */
export const usesV2 = (t: Pick<Theme, "components" | "assets"> & Partial<Pick<Theme, "windows" | "cursor" | "sounds">>) =>
  t.components.some((c) => (V2_TYPES as readonly string[]).includes(c.type)) || t.assets.some((a) => a.kind !== "image") || !!(t.windows || t.cursor || t.sounds);
/** Set schemaVersion to the lowest version the theme needs, so files stay readable by older builds whenever they can. */
export function settleVersion(t: Theme) { t.schemaVersion = usesV7(t) ? 7 : usesV6(t) ? 6 : usesV5(t) ? 5 : usesV4(t) ? 4 : usesV3(t) ? 3 : usesV2(t) ? 2 : 1; return t; }
/** True when a theme uses any version 3 part, so it must say schemaVersion 3. */
export const usesV3 = (t: Pick<Theme, "assets" | "components"> & Partial<Pick<Theme, "desktop" | "shortcuts" | "designTokens">>) => !!(t.desktop || t.shortcuts) || t.assets.some((a) => a.kind === "icon")
  || t.components.some((c) => c.type === "widget" || (c.type === "tray" && c.props.toggles.some((k) => V3_TOGGLES.includes(k))) || (c.type === "taskbar" && c.props.look === "pills")
    || ("font" in c.style && V3_FONTS.includes(c.style.font as string)))
  || Object.values(t.designTokens?.typography ?? {}).some((f) => V3_FONTS.includes(f));
/** True when a theme uses any version 4 part, so it must say schemaVersion 4. */
export const usesV4 = (t: Pick<Theme, "components"> & Partial<Pick<Theme, "edge" | "motion">>) => !!(t.edge || t.motion)
  || t.components.some((c) => (V4_TYPES as readonly string[]).includes(c.type) || (c.type === "taskbar" && (c.props.items !== undefined || c.props.trayIcons !== undefined)));
/** True when a theme uses anything from version 5, so it must say schemaVersion 5: so far, listing "macos" as a platform. */
export const usesV5 = (t: Partial<Pick<Theme, "compatibility">>) => !!t.compatibility?.platforms.includes("macos");
/** True when a theme uses anything from version 6, so it must say schemaVersion 6: a clock face, the notification panel, the
 *  island, dock magnification or a window layout. */
export const usesV6 = (t: Pick<Theme, "components"> & Partial<Pick<Theme, "layout">>) => !!t.layout
  || t.components.some((c) => (V6_TYPES as readonly string[]).includes(c.type) || (c.type === "clock" && c.props.face !== undefined) || (c.type === "dock" && c.props.magnify !== undefined));
/** True when a theme sets Windows' own look (format 7), so it must say schemaVersion 7. */
export const usesV7 = (t: Partial<Pick<Theme, "system">>) => !!t.system;

const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** References inside the theme: ids are unique, every asset and display named exists, every token link fits. */
function crossCheck(t: Theme, ctx: z.RefinementCtx) {
  const say = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  const dupes = (ids: string[]) => ids.findIndex((x, i) => ids.indexOf(x) !== i);
  const da = dupes(t.assets.map((a) => a.id));
  if (da >= 0) say(["assets", da, "id"], "this asset id is used twice");
  const dc = dupes(t.components.map((c) => c.id));
  if (dc >= 0) say(["components", dc, "id"], "this component id is used twice");
  const kindOf = (ref: string) => t.assets.find((a) => a.id === ref)?.kind;
  t.displays.forEach((d, i) => {
    const k = kindOf(d.wallpaper.asset);
    if (!k) say(["displays", i, "wallpaper", "asset"], `no asset called "${d.wallpaper.asset}"`);
    else if (k !== "image") say(["displays", i, "wallpaper", "asset"], `"${d.wallpaper.asset}" is a ${k}, not a picture`);
  });
  if (t.schemaVersion === 1 && usesV2(t)) say(["schemaVersion"], "this theme uses theme format 2 parts, so schemaVersion must be 2");
  if (t.schemaVersion < 3 && usesV3(t)) say(["schemaVersion"], "this theme uses theme format 3 parts, so schemaVersion must be 3");
  if (t.schemaVersion < 4 && usesV4(t)) say(["schemaVersion"], "this theme uses theme format 4 parts, so schemaVersion must be 4");
  if (t.schemaVersion < 5 && usesV5(t)) say(["schemaVersion"], "this theme lists macos, a theme format 5 platform, so schemaVersion must be 5");
  if (t.schemaVersion < 6 && usesV6(t)) say(["schemaVersion"], "this theme uses theme format 6 parts, so schemaVersion must be 6");
  if (t.schemaVersion < 7 && usesV7(t)) say(["schemaVersion"], "this theme sets Windows' own look, a theme format 7 part, so schemaVersion must be 7");
  for (const type of [...V2_TYPES, ...V4_TYPES, ...V6_TYPES]) {
    const n = t.components.filter((c) => c.type === type).length;
    if (n > 1) say(["components"], `a theme has at most one ${type}`);
  }
  const refs = (group: "cursor" | "sounds", want: "cursor" | "sound") => {
    for (const [role, ref] of Object.entries(t[group] ?? {})) {
      if (ref === undefined) continue;
      const k = kindOf(ref);
      if (!k) say([group, role], `no asset called "${ref}"`);
      else if (k !== want) say([group, role], `"${ref}" is a ${k}, not a ${want}`);
    }
  };
  refs("cursor", "cursor"); refs("sounds", "sound");
  const colour = (path: string[], value: string | undefined) => {
    const m = value === undefined ? null : TOKEN_LINK.exec(value);
    if (m && m[1] !== "color") say(path, `links to ${value}, but ${path[path.length - 1]} needs a color token`);
    else if (m && !own(t.designTokens.color, m[2])) say(path, `there's no token called ${value}`);
  };
  colour(["windows", "border"], t.windows?.border);
  colour(["desktop", "label"], t.desktop?.label); colour(["desktop", "tint"], t.desktop?.tint);
  colour(["edge", "color"], t.edge?.color);
  colour(["system", "accent"], t.system?.accent);
  const lock = t.system?.lockScreen, lk = lock === undefined ? null : kindOf(lock) ?? "missing";
  if (lk === "missing") say(["system", "lockScreen"], `no asset called "${lock}"`);
  else if (lk && lk !== "image") say(["system", "lockScreen"], `"${lock}" is a ${lk}, not a picture`);
  const er = typeof t.edge?.radius === "string" ? TOKEN_LINK.exec(t.edge.radius) : null;
  if (er && er[1] !== "radius") say(["edge", "radius"], `links to ${t.edge!.radius}, but radius needs a radius token`);
  else if (er && !own(t.designTokens.radius, er[2])) say(["edge", "radius"], `there's no token called ${t.edge!.radius}`);
  const cuts = t.shortcuts ?? [];
  const ds = dupes(cuts.map((c) => c.id));
  if (ds >= 0) say(["shortcuts", ds, "id"], "this shortcut id is used twice");
  const dh = dupes(cuts.flatMap((c) => (c.hotkey ? [c.hotkey] : [])));
  if (dh >= 0) say(["shortcuts"], `two shortcuts use ${cuts.filter((c) => c.hotkey)[dh].hotkey}`);
  const dp = dupes(cuts.map((c) => `${c.col},${c.row}`));
  if (dp >= 0) say(["shortcuts", dp], "two shortcuts are in the same place on the grid");
  cuts.forEach((c, i) => {
    if (c.icon === undefined) return;
    const k = kindOf(c.icon);
    if (!k) say(["shortcuts", i, "icon"], `no asset called "${c.icon}"`);
    else if (k !== "icon") say(["shortcuts", i, "icon"], `"${c.icon}" is a ${k}, not an icon`);
  });
  if (t.components.filter((c) => c.type === "widget").length > MAX_WIDGETS) say(["components"], `at most ${MAX_WIDGETS} widgets`);
  t.components.forEach((c, i) => {
    if (!t.displays.some((d) => d.id === c.display)) say(["components", i, "display"], `no display called "${c.display}"`);
    for (const [key, value] of Object.entries(c.style)) {
      const m = typeof value === "string" ? TOKEN_LINK.exec(value) : null;
      if (!m) continue;
      const want = STYLE_GROUP[c.type][key];
      if (m[1] !== want) say(["components", i, "style", key], `links to ${value}, but ${key} needs a ${want} token`);
      else if (!own(t.designTokens[want], m[2])) say(["components", i, "style", key], `there's no token called ${value}`);
    }
  });
}
export const ThemeSchema = Shape.superRefine(crossCheck);
export const SCHEMA_VERSION = 7;

const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

/** Read leniently first, so an old app says "update CrackedUI" instead of a confusing "unknown key". */
function header(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "file: not a theme (expected a JSON object)";
  const h = raw as { format?: unknown; schemaVersion?: unknown; compatibility?: { minimumAppVersion?: unknown } };
  if (h.format !== "crackedui.theme") return 'format: not a CrackedUI theme (expected "crackedui.theme")';
  if (typeof h.schemaVersion === "number" && h.schemaVersion > SCHEMA_VERSION) return `schemaVersion: made for a newer CrackedUI (theme format ${h.schemaVersion}). Update CrackedUI to open it.`;
  const need = h.compatibility && typeof h.compatibility === "object" ? h.compatibility.minimumAppVersion : undefined;
  if (typeof need === "string" && /^\d+\.\d+\.\d+$/.test(need) && newer(need, APP_VERSION)) return `compatibility.minimumAppVersion: needs CrackedUI ${need} or newer (this is ${APP_VERSION})`;
  return null;
}

export type Checked = { ok: true; theme: Theme } | { ok: false; problems: string[] };

/** Check parsed JSON. Problems name the field, like "components.0.props.iconSize: Too big…". */
export function checkTheme(raw: unknown): Checked {
  const h = header(raw);
  if (h) return { ok: false, problems: [h] };
  const r = ThemeSchema.safeParse(raw);
  if (r.success) return { ok: true, theme: r.data };
  return { ok: false, problems: r.error.issues.map((i) => `${i.path.join(".") || "file"}: ${i.message}`) };
}

/** Check a theme file's bytes: the full path an imported file takes. */
export function checkThemeBytes(bytes: Uint8Array): Checked {
  const p = parseThemeBytes(bytes);
  return p.ok ? checkTheme(p.json) : p;
}

/** What applying this theme needs from the runtime, worked out from its content so it can't disagree with it. */
export const requiredCapabilities = (t: Theme) => [
  "wallpaper.static", ...new Set(t.components.map((c) => `component.${c.type}`)),
  ...(t.windows ? ["windows.frame"] : []), ...(t.cursor && Object.values(t.cursor).some(Boolean) ? ["cursor.scheme"] : []), ...(t.sounds && Object.values(t.sounds).some(Boolean) ? ["sounds.events"] : []),
  ...(t.desktop ? ["desktop.grid"] : []), ...(t.shortcuts?.length ? ["desktop.shortcuts"] : []),
  ...(t.edge ? ["shell.edge"] : []), ...(t.motion ? ["shell.motion"] : []),
];

/** A style value with its token link followed. Only call on a theme that passed checkTheme. */
export function resolve<T extends string | number>(t: Theme, value: T): T {
  const m = typeof value === "string" ? TOKEN_LINK.exec(value) : null;
  if (!m) return value;
  const group = t.designTokens[m[1] as keyof Theme["designTokens"]] as Record<string, T>;
  return group[m[2]];
}

// The bundled templates, read from the same JSON files the Rust tests use.
const files = import.meta.glob<Theme>("../../resources/default-themes/*.json", { eager: true, import: "default" });
export const TEMPLATES: Theme[] = Object.values(files).map((f) => ThemeSchema.parse(f));
