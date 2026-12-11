import { describe, expect, it } from "vitest";
import { checkTheme, checkThemeBytes, requiredCapabilities, resolve, settleVersion, TEMPLATES, type Theme } from "./theme";

// the same files crates/theme tests in Rust
const valid = import.meta.glob("../../resources/{default-themes,theme-fixtures/valid}/*.json", { eager: true, import: "default" });
const invalid = import.meta.glob("../../resources/theme-fixtures/invalid/*.json", { eager: true, import: "default" });
const name = (p: string) => p.split("/").pop()!.replace(".json", "");

// Each broken file must fail for its own reason: the first problem must start with this field path.
const BLAME: Record<string, string> = {
  "unknown-key": "components.0.props", "unknown-top-key": "file", "colour-not-hex": "designTokens.color.accent",
  "style-colour-not-hex": "components.0.style.accent", "wallpaper-escapes-folder": "assets.0.file", "wallpaper-full-path": "assets.0.file",
  "wallpaper-not-image": "assets.0.file", "wallpaper-device-name": "assets.0.file", "asset-bad-hash": "assets.0.sha256",
  "asset-ref-missing": "displays.0.wallpaper.asset", "asset-duplicate-id": "assets.1.id", "schema-version-8": "schemaVersion", "macos-needs-format-5": "schemaVersion", "macos-on-format-1": "schemaVersion",
  "newer-app": "compatibility.minimumAppVersion", "wrong-format": "format", "missing-displays": "displays", "two-displays": "displays",
  "display-ref-missing": "components.0.display", "icon-size-too-big": "components.0.props.iconSize", "radius-not-whole": "designTokens.radius.md",
  "pinned-not-exe": "components.0.props.pinned.0.path", "pinned-relative-path": "components.0.props.pinned.0.path",
  "pinned-no-file-name": "components.0.props.pinned.0.path", "pinned-file-stream": "components.0.props.pinned.0.path", "empty-name": "metadata.name", "name-control-char": "metadata.name",
  "name-space-at-end": "metadata.name", "id-with-spaces": "metadata.id", "token-link-missing": "components.0.style.accent",
  "token-link-wrong-group": "components.0.style.radius", "token-link-proto": "components.0.style.accent",
  "token-link-constructor": "components.0.style.accent", "token-name-bad": "designTokens.color", "unknown-component-type": "components.0",
  "duplicate-component-id": "components.1.id", "frame-bad-anchor": "components.0.frame.anchor", "frame-zero-width": "components.1.frame.width",
  "platform-unknown": "compatibility.platforms.0", "platform-repeated": "compatibility.platforms",
  // format 2
  "v1-with-format-2-parts": "schemaVersion", "cursor-is-a-picture": "cursor.arrow", "launcher-hotkey-not-allowed": "components.3.props.hotkey",
  "two-taskbars": "components", "sound-not-wav": "assets.3.file", "wallpaper-is-a-cursor": "displays.0.wallpaper.asset", "tray-toggle-twice": "components.5.props.toggles",
  "window-border-unknown-token": "windows.border",
  // format 3
  "shortcut-folder-runs-script": "shortcuts.1.target.value", "shortcut-folder-script-with-backslash": "shortcuts.1.target.value", "shortcut-folder-device-name": "shortcuts.1.target.value", "shortcut-app-device-name": "shortcuts.0.target.value", "shortcut-label-flips-text": "shortcuts.0.label", "shortcut-folder-script-with-space": "shortcuts.1.target.value", "shortcut-folder-script-with-dot": "shortcuts.1.target.value", "shortcut-folder-device-with-space": "shortcuts.1.target.value", "shortcut-link-hidden-character": "shortcuts.2.target.value", "shortcut-app-is-script": "shortcuts.0.target.value",
  "shortcut-link-not-https": "shortcuts.2.target.value", "shortcut-link-with-login": "shortcuts.2.target.value", "shortcut-link-javascript": "shortcuts.2.target.value",
  "shortcut-unknown-target": "shortcuts.0.target", "shortcut-icon-is-a-sound": "shortcuts.1.icon", "shortcut-hotkey-twice": "shortcuts",
  "shortcut-hotkey-not-allowed": "shortcuts.3.hotkey", "shortcuts-same-place": "shortcuts.3", "desktop-tint-too-strong": "desktop.tintStrength",
  "icon-too-big": "assets.4.bytes", "v2-with-format-3-parts": "schemaVersion", "v2-with-format-3-toggles": "schemaVersion",
  // format 4
  "v3-with-format-4-parts": "schemaVersion", "taskbar-item-twice": "components.2.props.items", "taskbar-icon-twice": "components.2.props.trayIcons", "v3-with-taskbar-items": "schemaVersion", "v3-with-taskbar-icons": "schemaVersion", "two-rails": "components", "dashboard-tab-twice": "components.8.props.tabs",
  "dashboard-hotkey-not-allowed": "components.8.props.hotkey", "edge-unknown-token": "edge.color", "edge-radius-wrong-group": "edge.radius",
  "motion-unknown": "motion.panels",
  // formats 6 and 7
  "v5-with-format-6-parts": "schemaVersion", "clock-face-unknown": "components.1.props.face", "dock-magnify-too-big": "components.0.props.magnify",
  "island-show-twice": "components.10.props.shows", "two-islands": "components", "notifications-extra-prop": "components.9.props", "layout-gap-not-offered": "layout.gap",
  "countdown-not-on-calendar": "components.11.props.date", "countdown-year-zero-leap-day": "components.11.props.date", "weather-with-note-text": "components.6.props",
  "note-flips-text": "components.12.props.text", "v6-with-system": "schemaVersion", "system-empty": "system", "system-one-mode": "system.appearance.apps",
  "system-lock-is-a-cursor": "system.lockScreen", "system-accent-unknown-token": "system.accent",
  // gaps a review found: nulls, lists where objects belong, limits and ranges, single-field slips
  "author-null": "metadata.author", "bytes-past-safe-integer": "assets.0.bytes", "cursor-unknown-role": "cursor", "dashboard-no-tabs": "components.8.props.tabs",
  "dock-props-as-a-list": "components.0.props", "island-shows-nothing": "components.10.props.shows", "launcher-too-narrow": "components.3.props.width", "layout-made-up": "layout.id",
  "magnify-null": "components.0.props.magnify", "motion-as-a-list": "motion", "nine-widgets": "components", "note-too-long": "components.12.props.text",
  "rail-too-wide": "components.7.props.width", "shortcut-id-twice": "shortcuts.3.id", "shortcut-off-the-grid": "shortcuts.3.col", "shortcut-page-not-an-id": "shortcuts.3.target.value",
  "shortcut-target-as-a-list": "shortcuts.3.target", "start-too-many-columns": "components.4.props.columns", "style-field-extra": "components.0.style", "style-field-missing": "components.0.style.radius",
  "system-extra-key": "system", "system-mode-dim": "system.appearance.windows", "taskbar-too-tall": "components.2.props.height", "windows-null": "windows",
};

describe("theme contract v1", () => {
  it("ships the seven templates, each with a unique id and its own wallpaper", () => {
    expect(TEMPLATES).toHaveLength(7);
    expect(new Set(TEMPLATES.map((t) => t.metadata.id)).size).toBe(7);
    expect(new Set(TEMPLATES.map((t) => t.assets[0].sha256)).size).toBe(7);
  });

  it.each(Object.entries(valid))("accepts %s", (_, json) => {
    expect(checkTheme(json)).toMatchObject({ ok: true });
  });

  it.each(Object.entries(invalid).map(([p, j]) => [name(p), j] as const))("rejects %s, blaming the right field", (n, json) => {
    const r = checkTheme(json);
    expect(r.ok).toBe(false);
    expect(BLAME[n], `add ${n} to BLAME`).toBeTruthy();
    expect(r.ok === false && r.problems[0]).toMatch(new RegExp(`^${BLAME[n].replace(/\./g, "\\.")}[.:]`));
  });

  it("explains a theme that is too new instead of listing unknown keys", () => {
    const t = { ...structuredClone(TEMPLATES[0]), schemaVersion: 8, somethingNew: true };
    expect(checkTheme(t)).toEqual({ ok: false, problems: [expect.stringMatching(/made for a newer CrackedUI/)] });
  });

  it("reads macos as a format 5 platform, and keeps a Windows-only theme at its own format", () => {
    const t = structuredClone(TEMPLATES[0]);
    const before = settleVersion(structuredClone(t)).schemaVersion;
    expect(before).toBeLessThan(5); // listing only windows needs nothing new
    t.compatibility.platforms = ["windows", "macos"];
    expect(settleVersion(t).schemaVersion).toBe(5);
    expect(checkTheme(t).ok).toBe(true);
    expect(checkTheme({ ...t, schemaVersion: 4 })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^schemaVersion: this theme lists macos/)] });
    expect(checkTheme({ ...t, compatibility: { ...t.compatibility, platforms: ["macos", "macos"] } }).ok).toBe(false);
  });

  it("reads clock faces, the notification panel and the island as format 6, one panel and one island at most", () => {
    const t = structuredClone(TEMPLATES[0]);
    expect(settleVersion(structuredClone(t)).schemaVersion).toBeLessThan(6);
    const clock = t.components.find((c) => c.type === "clock");
    if (clock?.type === "clock") {
      clock.props.face = "analog";
      expect(settleVersion(structuredClone(t)).schemaVersion).toBe(6);
      expect(checkTheme({ ...t, schemaVersion: 5 })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^schemaVersion: this theme uses theme format 6 parts/)] });
      delete clock.props.face; // left out, the clock reads as it always has
    }
    const display = t.displays[0].id;
    const notes = { id: "notes-panel", type: "notifications", display, layer: "above-windows", frame: { anchor: "bottom-right", x: -12, y: -60, width: 380, height: "auto" },
      style: { background: "#1e1e2e", accent: "#cba6f7", text: "#cdd6f4", radius: 12 }, props: { showCalendar: true } } as const;
    const island = { id: "island", type: "island", display, layer: "above-windows", frame: { anchor: "top-center", x: 0, y: 8, width: "auto", height: "auto" },
      style: { background: "#000000", accent: "#cba6f7", text: "#ffffff" }, props: { shows: ["media", "battery"], expandOnHover: true } } as const;
    const v6 = settleVersion({ ...structuredClone(t), components: [...t.components, notes, island] } as Theme);
    expect(v6.schemaVersion).toBe(6);
    expect(checkTheme(v6)).toEqual({ ok: true, theme: expect.anything() });
    expect(checkTheme({ ...v6, components: [...v6.components, { ...island, id: "island-2" }] })).toMatchObject({ ok: false, problems: [expect.stringMatching(/at most one island/)] });
    expect(checkTheme({ ...v6, components: [...t.components, { ...island, props: { shows: ["media", "media"], expandOnHover: false } }] }).ok).toBe(false);
    expect(checkTheme({ ...v6, components: [...t.components, { ...island, props: { shows: [], expandOnHover: false } }] }).ok).toBe(false);
    expect(checkTheme({ ...v6, components: [...t.components, { ...notes, props: { showCalendar: true, extra: 1 } }] }).ok).toBe(false); // unknown fields are refused
  });

  it("reads dock magnification and a window layout as format 6, within their limits", async () => {
    const t = structuredClone(TEMPLATES[0]);
    const dock = t.components.find((c) => c.type === "dock")!;
    if (dock.type !== "dock") throw new Error("the first template has a dock");
    dock.props.magnify = 160;
    expect(settleVersion(structuredClone(t)).schemaVersion).toBe(6);
    expect(checkTheme(settleVersion(structuredClone(t))).ok).toBe(true);
    dock.props.magnify = 250;
    expect(checkTheme(settleVersion(structuredClone(t))).ok).toBe(false);
    delete dock.props.magnify;
    expect(settleVersion(structuredClone(t)).schemaVersion).toBeLessThan(6);
    const laid = settleVersion({ ...structuredClone(t), layout: { id: "main-notes", gap: 8 } });
    expect(laid.schemaVersion).toBe(6);
    expect(checkTheme(laid).ok).toBe(true);
    expect(checkTheme({ ...laid, layout: { id: "made-up", gap: 8 } }).ok).toBe(false);
    expect(checkTheme({ ...laid, layout: { id: "side", gap: 12 } }).ok).toBe(false);
    expect(checkTheme({ ...laid, schemaVersion: 5 })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^schemaVersion: this theme uses theme format 6/)] });
    const { LAYOUTS, GAPS } = await import("../layouts"); // the file can name only layouts and gaps the app has
    expect(LAYOUTS.map((l) => l.id)).toEqual(["side", "main-notes", "stack", "three", "wide-centre", "grid", "focus"]);
    expect(GAPS.map((g) => g.v)).toEqual([0, 8, 16]);
  });

  it("reads Windows' own look (light or dark, accent, lock screen) as format 7, and checks what it points at", () => {
    const t = structuredClone(TEMPLATES[0]);
    expect(settleVersion(structuredClone(t)).schemaVersion).toBeLessThan(7);
    const wall = t.displays[0].wallpaper.asset;
    const v7 = settleVersion({ ...structuredClone(t), system: { appearance: { windows: "dark", apps: "light" }, accent: "#ec2f8a", lockScreen: wall } } as Theme);
    expect(v7.schemaVersion).toBe(7);
    expect(checkTheme(v7)).toEqual({ ok: true, theme: expect.anything() });
    // each part is optional on its own, but an empty block says nothing
    expect(checkTheme(settleVersion({ ...structuredClone(t), system: { accent: "#ec2f8a" } } as Theme)).ok).toBe(true);
    expect(checkTheme(settleVersion({ ...structuredClone(t), system: {} } as Theme))).toMatchObject({ ok: false, problems: [expect.stringMatching(/^system:/)] });
    expect(checkTheme({ ...v7, schemaVersion: 6 })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^schemaVersion: this theme sets Windows' own look/)] });
    expect(checkTheme({ ...v7, system: { appearance: { windows: "dim", apps: "light" } } }).ok).toBe(false);
    expect(checkTheme({ ...v7, system: { appearance: { windows: "dark" } } }).ok).toBe(false); // both modes, as Windows has both
    expect(checkTheme({ ...v7, system: { lockScreen: "nope" } })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^system\.lockScreen: no asset called "nope"/)] });
    const withCursor = { ...v7, assets: [...v7.assets, { id: "arrow", kind: "cursor", file: "arrow.cur", sha256: "a".repeat(64), bytes: 10 }], system: { lockScreen: "arrow" } };
    expect(checkTheme(withCursor)).toMatchObject({ ok: false, problems: [expect.stringMatching(/^system\.lockScreen: "arrow" is a cursor, not a picture/)] });
    expect(checkTheme({ ...v7, system: { accent: "{color.nope}" } })).toMatchObject({ ok: false, problems: [expect.stringMatching(/^system\.accent: there's no token called/)] });
    expect(checkTheme({ ...v7, system: { accent: "#ec2f8a", extra: 1 } }).ok).toBe(false);
  });

  it("follows token links, and leaves literals alone", () => {
    const t = TEMPLATES.find((x) => x.metadata.id === "midnight-city")!;
    const dock = t.components.find((c) => c.type === "dock")!;
    expect(resolve(t, dock.style.accent)).toBe("#5cd2ff");
    expect(resolve(t, dock.style.radius)).toBe(14);
    expect(resolve(t, "#123456")).toBe("#123456");
  });

  it("works out what the runtime must support from the content", () => {
    expect(requiredCapabilities(TEMPLATES[0])).toEqual(["wallpaper.static", "component.dock", "component.clock"]);
    expect(requiredCapabilities({ ...TEMPLATES[0], components: [] } as Theme)).toEqual(["wallpaper.static"]);
  });

  it("says version 2 only when a theme uses a version 2 part", () => {
    const t = structuredClone(TEMPLATES[0]);
    expect(settleVersion(t).schemaVersion).toBe(1);
    t.windows = { border: "#ffffff", corners: "square" };
    expect(settleVersion(t).schemaVersion).toBe(2);
    expect(checkTheme(t)).toMatchObject({ ok: true });
    expect(requiredCapabilities(t)).toContain("windows.frame");
    delete t.windows;
    expect(settleVersion(t).schemaVersion).toBe(1);
  });

  it("the first six templates are still version 1 files; new ones ship whole, as format 3", () => {
    for (const t of TEMPLATES) expect(t.schemaVersion).toBe(t.metadata.id === "catppuccin-mocha" ? 3 : 1);
  });

  it("says version 4 only when a theme uses an Edge shell part, and names what the runtime needs", () => {
    const t = structuredClone(TEMPLATES[0]);
    t.edge = { thickness: 8, color: "#101018", radius: 16 };
    expect(settleVersion(t).schemaVersion).toBe(4);
    expect(checkTheme(t)).toMatchObject({ ok: true });
    expect(requiredCapabilities(t)).toContain("shell.edge");
    delete t.edge;
    t.motion = { panels: "glide", speed: "calm" };
    expect(settleVersion(t).schemaVersion).toBe(4);
    expect(requiredCapabilities(t)).toContain("shell.motion");
    delete t.motion;
    expect(settleVersion(t).schemaVersion).toBe(1);
  });

  it("runs the raw checks first when given bytes", () => {
    const text = JSON.stringify(TEMPLATES[0]);
    expect(checkThemeBytes(new TextEncoder().encode(text))).toMatchObject({ ok: true });
    const doubled = text.replace('"accent":', '"accent":"#000000","accent":');
    expect(checkThemeBytes(new TextEncoder().encode(doubled))).toEqual({ ok: false, problems: [expect.stringMatching(/"accent" appears twice/)] });
  });
});
