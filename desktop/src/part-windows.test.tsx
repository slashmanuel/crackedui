import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import dockRs from "../src-tauri/src/dock.rs?raw";
import { templateById } from "./theme-state";
import { ThemeSchema, type IslandComponent, type Theme } from "./schema/theme";
import every from "../resources/theme-fixtures/valid/format-7-every-part.json";

const tauri = vi.hoisted(() => ({ calls: [] as [string, Record<string, unknown>][], fail: {} as Record<string, string> }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: vi.fn(async (cmd: string, args: Record<string, unknown> = {}) => {
    tauri.calls.push([cmd, args]);
    const key = `${cmd}:${args.part ?? ""}`;
    if (tauri.fail[key]) throw tauri.fail[key];
    return cmd === "work_area" ? { w: 1280, h: 672 } : null;
  }),
}));
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

const AREA = { w: 1280, h: 672 };
const island = (t: Theme) => t.components.find((c): c is IslandComponent => c.type === "island");
const withIsland = (): Theme => ThemeSchema.parse(structuredClone(every)); // every part, the island too
beforeEach(() => { tauri.calls = []; tauri.fail = {}; localStorage.clear(); });
afterEach(cleanup);

describe("where the island's window goes", () => {
  it("covers the biggest the island grows at its anchor, and takes the pointer only over the resting pill", async () => {
    const { islandWindow } = await import("./part-windows");
    const { ISLAND_MAX } = await import("./island-draw");
    const p = { ...island(withIsland())!, frame: { anchor: "top-center" as const, x: 0, y: 8, width: "auto" as const, height: "auto" as const } };
    const { place, inside } = islandWindow(p, AREA);
    expect(place.x + place.w / 2).toBe(AREA.w / 2); // centred
    expect(place.w).toBeGreaterThan(ISLAND_MAX.w);
    expect(place.y).toBeLessThan(8);
    expect(inside.x).toBeGreaterThan(0);
    expect(inside.x + inside.w).toBeLessThan(place.w);
    expect(inside.w).toBeLessThan(ISLAND_MAX.w); // the rest of the strip lets clicks through, to the title bars under it
  });
});

describe("putting the island, clock and widgets on the screen", () => {
  it("opens each part the theme has, never with pinned apps, and says nothing when it worked", async () => {
    const { showParts } = await import("./part-windows");
    const t = withIsland();
    const d = t.components.find((c) => c.type === "dock"); if (d?.type === "dock") d.props.pinned = [{ name: "Notes", path: "C:\\Windows\\notepad.exe" }];
    expect(await showParts(t)).toBe("");
    expect(tauri.calls.filter(([c]) => c === "show_part").map(([, a]) => a.part)).toEqual(["island", "desk"]);
    const saved = JSON.parse(localStorage.getItem("crackedui.parts")!) as Theme;
    expect(saved.components.find((c) => c.type === "dock")).toMatchObject({ props: { pinned: [] } });
  });

  it("takes away the parts a theme doesn't have", async () => {
    const { showParts } = await import("./part-windows");
    const t = structuredClone(templateById("midnight-city"));
    t.components = t.components.filter((c) => c.type !== "island" && c.type !== "clock" && c.type !== "widget");
    await showParts(t);
    expect(tauri.calls.filter(([c]) => c === "hide_part").map(([, a]) => a.part)).toEqual(["island", "desk"]);
  });

  it("a part that won't show is said, and the others still go up", async () => {
    tauri.fail = { "show_part:island": "no screen found" };
    const { showParts } = await import("./part-windows");
    expect(await showParts(withIsland())).toBe(" The island didn't show: no screen found.");
    expect(tauri.calls.some(([c, a]) => c === "show_part" && a.part === "desk")).toBe(true);
  });
});

describe("the part windows' pages", () => {
  it("the desk draws the clock and the widgets at real size", async () => {
    const { showParts, DeskWindow } = await import("./part-windows");
    await showParts(withIsland());
    const { container } = render(<DeskWindow />);
    expect(container.querySelector('[data-part="clock"]')).toBeTruthy();
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--u")).toBe("1px");
  });

  it("the island window draws the island", async () => {
    const { showParts, IslandWindow } = await import("./part-windows");
    await showParts(withIsland());
    const { container } = render(<IslandWindow />);
    expect(container.querySelector('[data-part="island"]')).toBeTruthy();
  });

  it("the island shrinks back when Rust says the pointer left, by the very script dock.rs sends", async () => {
    const left = /const LEFT: &str = "(.*)";/.exec(dockRs)![1];
    const { showParts, IslandWindow } = await import("./part-windows");
    await showParts(withIsland());
    const { container } = render(<IslandWindow />);
    const pill = container.querySelector<HTMLElement>('[data-part="island"]')!;
    fireEvent.pointerOver(pill);
    expect(pill.dataset.state).toBe("hover");
    act(() => { new Function(left)(); });
    expect(pill.dataset.state).toBe("rest");
  });

  it("an island that doesn't grow on hover and shows no music takes no pointer, so every click goes through", async () => {
    const { showParts } = await import("./part-windows");
    const t = withIsland(); island(t)!.props.expandOnHover = false; island(t)!.props.shows = ["volume", "battery"];
    await showParts(t);
    expect(tauri.calls.find(([c, a]) => c === "show_part" && a.part === "island")![1]).not.toHaveProperty("inside");
  });

  it("draws nothing from a saved theme that no longer passes the rules", async () => {
    localStorage.setItem("crackedui.parts", JSON.stringify({ schemaVersion: 99 }));
    const { DeskWindow, IslandWindow } = await import("./part-windows");
    expect(render(<DeskWindow />).container.innerHTML).toBe("");
    expect(render(<IslandWindow />).container.innerHTML).toBe("");
  });
});
