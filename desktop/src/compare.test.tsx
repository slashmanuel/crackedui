import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Theme } from "./schema/theme";
import { changes } from "./compare";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import everyPart from "../resources/theme-fixtures/valid/format-2-every-part.json";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const base = () => structuredClone(everyPart) as unknown as Theme;
beforeEach(() => {
  localStorage.setItem("crackedui.welcome", "done");
  useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

/** Every leaf of a value, as a path. */
function leaves(v: unknown, path: (string | number)[] = []): (string | number)[][] {
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => leaves(x, [...path, Array.isArray(v) ? Number(k) : k]));
  return [path];
}
function change(t: Theme, path: (string | number)[]) {
  let o = t as unknown as Record<string | number, unknown>;
  for (const k of path.slice(0, -1)) o = o[k] as Record<string | number, unknown>;
  const k = path[path.length - 1], v = o[k];
  o[k] = typeof v === "number" ? v + 1 : typeof v === "boolean" ? !v : k === "anchor" ? (v === "top-left" ? "bottom-right" : "top-left") : k === "layer" ? (v === "desktop" ? "above-windows" : "desktop") : `${v}x`;
}

describe("what changed between two versions", () => {
  it("reports a change to any field, except the ones that can't be seen", () => {
    // a made-up part type isn't a theme, so type is never changed
    const silent = leaves(base()).filter((p) => p[p.length - 1] !== "type").filter((p) => { const t = base(); change(t, p); return changes(base(), t).length === 0; }).map((p) => p.join("."));
    expect(silent.filter((p) => !/^(format|schemaVersion|metadata\.(id|version)|compatibility\..*|assets\.\d+\.(id|kind|bytes)|displays\.0\.(id|match)|components\.\d+\.(id|type|display|frame\.(width|height))|components\.[2-5]\.frame\..*)$/.test(p))).toEqual([]);
  });

  it("says it in plain words", () => {
    const a = base(), b = base();
    b.designTokens.color.accent = "#ff7a59";
    const dock = b.components.find((c) => c.type === "dock")!; dock.frame.anchor = "center-left";
    expect(changes(a, b)).toEqual([`Theme accent colour ${a.designTokens.color.accent} to #ff7a59`, "Dock position bottom to left"]); // one line per action
  });

  it("names each change the way the app's own controls do, never with raw ids", () => {
    const a = base(), b = base(), c = (t: Theme, type: string) => t.components.find((x) => x.type === type)!;
    a.assets[0].file = "midnight-city.jpg"; b.assets[0].file = "arena.jpg";
    const clock = c(b, "clock"); if (clock.type === "clock") clock.props.hour12 = !clock.props.hour12;
    const l = c(b, "launcher"); if (l.type === "launcher") l.props.hotkey = l.props.hotkey === "alt+space" ? "win+shift+space" : "alt+space";
    const tray = c(b, "tray"); if (tray.type === "tray") tray.props.toggles = ["night-light"];
    const lines = changes(a, b);
    expect(lines).toContain("Wallpaper picture midnight-city.jpg to arena.jpg");
    expect(lines).toContain(`Clock 12-hour time turned ${clock.type === "clock" && clock.props.hour12 ? "on" : "off"}`);
    expect(lines.find((x) => x.startsWith("Launcher shortcut"))).toMatch(/(Alt|Win) \+/);
    expect(lines.find((x) => x.startsWith("Quick settings buttons"))).toMatch(/to Night light$/);
    for (const x of lines) expect(x).not.toMatch(/\{|night-light|alt\+|hour12|[a-z][A-Z]/);
  });

  it("tells a dock at the top from one at the bottom, and a clock moved by hand from one moved to a corner", () => {
    const a = base(), b = base(), dock = (t: Theme) => t.components.find((x) => x.type === "dock")!;
    dock(b).frame.anchor = "top-center";
    expect(changes(a, b)).toEqual(["Dock position bottom to top"]);
    const c = base(), clock = c.components.find((x) => x.type === "clock")!; clock.frame.x += 40;
    expect(changes(a, c)).toEqual(["Clock moved to a new spot"]);
  });

  it("pinned apps: added, taken out, reordered, or pointed at another program, with any number of them", () => {
    const bs = String.fromCharCode(92);
    const pins = (t: Theme, names: string[], dir = "Tools") => { const d = t.components.find((x) => x.type === "dock")!; if (d.type === "dock") d.props.pinned = names.map((n) => ({ name: n, path: `C:${bs}${dir}${bs}${n.toLowerCase()}.exe` })); return t; };
    const six = ["Notes", "Paint", "Mail", "Files", "Music", "Photos"];
    expect(changes(base(), pins(base(), ["Notes"]))).toEqual(["Dock pinned apps: added Notes"]);
    expect(changes(pins(base(), six), pins(base(), [...six.slice(0, 5), "Clock"]))).toEqual(["Dock pinned apps: added Clock; took out Photos"]);
    expect(changes(pins(base(), six), pins(base(), [...six].reverse()))).toEqual(["Dock pinned apps put in a new order"]);
    expect(changes(pins(base(), six), pins(base(), six, "Other"))).toEqual(["Dock pinned apps now open different programs"]);
    const d = pins(base(), ["Notes"]).components.find((x) => x.type === "dock")!;
    expect(d.type === "dock" && d.props.pinned[0].path).toBe(`C:${bs}Tools${bs}notes.exe`); // a real Windows path
  });

  it("a different picture under the same file name is still a change", () => {
    const a = base(), b = base(); b.assets[0].sha256 = "f".repeat(64);
    expect(changes(a, b)).toEqual([`Wallpaper picture replaced with a different ${a.assets[0].file}`]);
  });

  it("moving the taskbar to the other edge is one line, though Start and Quick settings follow it", () => {
    const a = base(), b = base(), flip = (s: string) => (s.startsWith("top") ? s.replace("top", "bottom") : s.replace("bottom", "top"));
    for (const c of b.components) {
      if (c.type === "taskbar") { c.props.position = c.props.position === "top" ? "bottom" : "top"; c.frame.anchor = flip(c.frame.anchor) as never; }
      if (c.type === "start" || c.type === "tray") { c.frame.anchor = flip(c.frame.anchor) as never; c.frame.y = -c.frame.y; }
    }
    expect(changes(a, b)).toHaveLength(1);
    expect(changes(a, b)[0]).toMatch(/^Taskbar edge (bottom to top|top to bottom)$/);
  });

  it("keeps two docks apart, and a token named like a part doesn't hide behind it", () => {
    const a = base(), b = base();
    a.components.push(structuredClone(a.components.find((x) => x.type === "dock")!)); b.components.push(structuredClone(a.components[a.components.length - 1]));
    const second = b.components[b.components.length - 1]; if (second.type === "dock") second.props.iconSize = 64;
    expect(changes(a, b)).toEqual(["Dock 2 icon size 48 px to 64 px"]);
    const c = base(), d = base(); c.designTokens.color.dock = "#111111"; d.designTokens.color.dock = "#222222";
    d.components = d.components.filter((x) => x.type !== "dock");
    expect(changes(c, d)).toEqual(expect.arrayContaining(["Dock removed", "Theme dock colour #111111 to #222222"]));
  });

  it("an added or removed part is one line, not one per setting", () => {
    const a = base(), b = base();
    b.components = b.components.filter((c) => c.type !== "taskbar");
    expect(changes(a, b)).toEqual(["Taskbar removed"]);
    expect(changes(b, a)).toEqual(["Taskbar added"]);
    expect(changes(a, a)).toEqual([]);
  });
});

describe("comparing saved versions in the library", () => {
  it("an old version without a dock is listed with the dock it will open with", async () => {
    const { loadLibrary } = await import("./library");
    const t = templateById("midnight-city"), now = structuredClone(t), old = structuredClone(t);
    now.metadata = { ...now.metadata, id: "no-dock", name: "No dock", version: "1.0.1" };
    old.metadata = { ...now.metadata, version: "1.0.0" }; old.components = old.components.filter((c) => c.type !== "dock");
    localStorage.setItem("theme-library", JSON.stringify([{ id: "no-dock", baseId: "midnight-city", savedAt: 2, theme: now, versions: [{ savedAt: 1, theme: old }] }]));
    const v = loadLibrary()[0].versions[0].theme;
    expect(v.components.some((c) => c.type === "dock")).toBe(true);
    useDraft.getState().open("midnight-city", v);
    expect(useDraft.getState().draft).toEqual(v);
  });

  it("lists what changed since an earlier version, and Open brings back exactly that version", async () => {
    const lib = useLibrary.getState();
    lib.save(useDraft.getState().draft, "midnight-city", "Night work");
    const id = useLibrary.getState().items[0].id;
    useDraft.setState({ draft: useLibrary.getState().items[0].theme });
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ff7a59"; });
    useLibrary.getState().save(useDraft.getState().draft, "midnight-city");
    const v1 = useLibrary.getState().items[0].versions[0].theme;

    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: /1 earlier/ }));
    fireEvent.click(screen.getByRole("button", { name: "Changes since version 1.0.0" }));
    const list = screen.getByText("From version 1.0.0 to 1.0.1, the newest:").parentElement!;
    expect(within(list).getByText(`Theme accent colour ${v1.designTokens.color.accent} to #ff7a59`)).toBeTruthy();
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Open version 1.0.0 of Night work" }));
    expect(useDraft.getState().draft).toEqual(v1);
    expect(useLibrary.getState().items.find((s) => s.id === id)!.versions[0].theme).toEqual(v1); // the library is untouched
  });
});
