import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { templateById } from "./theme-state";
import { dockRect } from "./dock-fit";
import type { DockComponent, Theme } from "./schema/theme";

const tauri = vi.hoisted(() => ({ calls: [] as [string, unknown][], fail: "" }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: vi.fn(async (cmd: string, args?: unknown) => { tauri.calls.push([cmd, args]); if (tauri.fail) throw tauri.fail; return cmd === "work_area" ? { w: 1280, h: 672 } : null; }),
}));
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

const AREA = { w: 1280, h: 672 };
const pin = { name: "Notes", path: "C:\\Windows\\notepad.exe" };
const withDock = (change: (d: DockComponent) => void, t: Theme = structuredClone(templateById("midnight-city"))) => {
  change(t.components.find((c): c is DockComponent => c.type === "dock")!); return t;
};
beforeEach(() => { tauri.calls = []; tauri.fail = ""; localStorage.clear(); });
afterEach(cleanup);

describe("where the dock window goes", () => {
  it("is the dock's own box when nothing grows, ignoring the theme's taskbar: Windows keeps its own", async () => {
    const { dockWindow } = await import("./dock-window");
    const t = withDock((d) => { delete d.props.magnify; d.frame.anchor = "bottom-center"; });
    const bare = { ...t, components: t.components.filter((c) => c.type !== "taskbar") };
    expect(dockWindow(t, AREA)).toEqual(dockRect(bare, AREA));
  });

  it("leaves room above a bottom dock and at both ends for icons that grow", async () => {
    const { dockWindow } = await import("./dock-window");
    const t = withDock((d) => { d.props.magnify = 200; d.frame.anchor = "bottom-center"; });
    const r = dockRect({ ...t, components: t.components.filter((c) => c.type !== "taskbar") }, AREA), w = dockWindow(t, AREA), icon = t.components.find((c): c is DockComponent => c.type === "dock")!.props.iconSize;
    expect(w.y + w.h).toBe(Math.round(r.y + r.h)); // its bottom stays where the dock's is
    expect(w.h - r.h).toBeGreaterThanOrEqual(icon); // a 200% icon grows by one icon
    expect(w.w).toBeGreaterThan(r.w);
  });

  it("leaves the room beside a side dock, on the side away from the screen edge", async () => {
    const { dockWindow } = await import("./dock-window");
    const t = withDock((d) => { d.props.magnify = 150; d.frame = { ...d.frame, anchor: "center-right", x: -12, y: 0 }; });
    const r = dockRect({ ...t, components: t.components.filter((c) => c.type !== "taskbar") }, AREA), w = dockWindow(t, AREA);
    expect(w.x + w.w).toBe(Math.round(r.x + r.w));
    expect(w.x).toBeLessThan(r.x);
  });
});

describe("where the dock takes the pointer", () => {
  it("is the dock and the room above it, never the room at its ends: clicks there reach the window underneath", async () => {
    const { dockHot, dockWindow } = await import("./dock-window");
    const t = withDock((d) => { d.props.magnify = 200; d.frame.anchor = "bottom-center"; });
    const r = dockRect({ ...t, components: t.components.filter((c) => c.type !== "taskbar") }, AREA), win = dockWindow(t, AREA), hot = dockHot(t, AREA);
    expect(hot).toEqual({ x: Math.round(r.x - win.x), y: 0, w: Math.round(r.w), h: win.h });
    expect(hot.w).toBeLessThan(win.w);
  });

  it("a dock at the top of the screen stays at the top, as the preview draws it", async () => {
    const { dockWindow } = await import("./dock-window");
    const w = dockWindow(withDock((d) => { d.props.magnify = 150; d.frame = { ...d.frame, anchor: "top-center", y: 12 }; }), AREA);
    expect(w.y).toBe(12); // its room to grow is below it
  });
});

describe("the dock window's page", () => {
  it("draws a tile per pinned app that opens it, and empty slots that do nothing", async () => {
    localStorage.setItem("crackedui.dock", JSON.stringify(withDock((d) => { d.props.pinned = [pin]; })));
    const { DockWindow } = await import("./dock-window");
    render(<DockWindow />);
    const tile = screen.getByRole("button", { name: "Open Notes" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(tile);
    await waitFor(() => expect(tauri.calls).toEqual([["launch_pin", { i: 0 }]]));
    fireEvent.keyDown(tile, { key: "Enter" });
    await waitFor(() => expect(tauri.calls).toHaveLength(2));
  });

  it("says when an app couldn't be opened", async () => {
    tauri.fail = "C:\\Windows\\notepad.exe isn't on this computer";
    localStorage.setItem("crackedui.dock", JSON.stringify(withDock((d) => { d.props.pinned = [pin]; })));
    const { DockWindow } = await import("./dock-window");
    render(<DockWindow />);
    fireEvent.click(screen.getByRole("button", { name: "Open Notes" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Open Notes" }).getAttribute("title")).toBe("Notes couldn't be opened"));
    expect(screen.getByRole("status").textContent).toBe(`Notes couldn't be opened: ${tauri.fail}`); // said out loud too
  });

  it("draws the dock from the work area Apply measured, not the screen's own rounded size", async () => {
    localStorage.setItem("crackedui.dock", JSON.stringify(withDock((d) => { d.frame = { ...d.frame, anchor: "center-left", x: 12, y: 0 }; d.props.pinned = Array(24).fill(pin); })));
    localStorage.setItem("crackedui.dock.area", JSON.stringify({ w: 1536, h: 400.8 }));
    const { DockWindow } = await import("./dock-window");
    render(<DockWindow />);
    const t = JSON.parse(localStorage.getItem("crackedui.dock")!) as Theme;
    expect(parseFloat((document.querySelector('[data-part="dock"]') as HTMLElement).style.height)).toBe(dockRect(t, { w: 1536, h: 400.8 }).h);
  });

  it("draws nothing from a saved theme that no longer passes the rules", async () => {
    localStorage.setItem("crackedui.dock", JSON.stringify(withDock((d) => { d.props.iconSize = 999; })));
    const { DockWindow, savedDock } = await import("./dock-window");
    expect(savedDock()).toBeNull();
    const { container } = render(<DockWindow />);
    expect(container.innerHTML).toBe("");
  });

  it("a theme without a dock takes the last one away", async () => {
    localStorage.setItem("crackedui.dock", "{}");
    const { showDock } = await import("./dock-window");
    const t = structuredClone(templateById("midnight-city")); t.components = t.components.filter((c) => c.type !== "dock");
    await showDock(t, true);
    expect(tauri.calls.map(([c]) => c)).toEqual(["hide_dock"]);
    expect(localStorage.getItem("crackedui.dock")).toBeNull();
  });
});
