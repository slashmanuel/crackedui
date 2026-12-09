import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { checkTheme, type Theme } from "./schema/theme";
import { menuHint, menuItems } from "./part-menu";
import { dockAt, dockOf } from "./preview";
import { partOf } from "./shell-draw";
import { useScreenFit } from "./screen-fit";
import { useDraft } from "./theme-state";
import { describe as words } from "./change-words";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const every = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-4-every-part.json"))![1]);
const S = () => useDraft.getState();
const widgets = (t: Theme) => t.components.filter((c) => c.type === "widget");
const run = (t: Theme, kind: Parameters<typeof menuItems>[1]["kind"], label: string, id?: string) => {
  const i = menuItems(t, { kind, id }).find((x) => x.label === label)!;
  const before = structuredClone(t), r = i.run(t);
  return { r, said: words(before, t) };
};

beforeEach(() => {
  localStorage.clear();
  useScreenFit.setState({ shape: "16:9", scale: 1.5 });
  useDraft.setState({ baseId: "cloud-nine", draft: every(), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("what the menu offers", () => {
  it("moves the dock and taskbar only to the edges they aren't on", () => {
    const t = every();
    expect(menuItems(t, { kind: "dock" }).map((i) => i.label)).not.toContain(`Move to the ${dockAt(dockOf(t).frame)}`);
    expect(menuItems(t, { kind: "dock" })).toHaveLength(2);
    const to = partOf(t, "taskbar")!.props.position === "top" ? "bottom" : "top";
    expect(menuItems(t, { kind: "taskbar" }).map((i) => i.label)).toEqual([`Move to the ${to}`]);
    expect(run(t, "taskbar", `Move to the ${to}`).said).toBe(`Moved the taskbar to the ${to}`);
    expect(partOf(t, "taskbar")!.props.position).toBe(to);
  });

  it("duplicates a widget just below it with its own id, and stops at the limit", () => {
    const t = every(), w = widgets(t)[0];
    const { r, said } = run(t, "widget", "Duplicate", w.id);
    expect(said).toBe("Duplicated the weather widget");
    const copy = t.components.find((c) => c.id === r)!;
    expect(copy.id).not.toBe(w.id);
    expect(t.components.indexOf(copy)).toBe(t.components.findIndex((c) => c.id === w.id) + 1); // drawn just above it
    expect((copy.frame.y as number) - (w.frame.y as number)).toBe(w.frame.anchor.startsWith("bottom") ? -24 : 24); // lower on screen either way
    expect(checkTheme(t)).toMatchObject({ ok: true });
    const again = run(t, "widget", "Duplicate", w.id).r;
    expect(new Set(widgets(t).map((c) => c.id)).size).toBe(widgets(t).length); // three, all different
    expect(again).not.toBe(r);
    while (widgets(t).length < 8) run(t, "widget", "Duplicate", w.id);
    expect(menuItems(t, { kind: "widget", id: w.id }).find((i) => i.label === "Duplicate")!.disabled).toBe("A theme holds up to 8 widgets");
  });

  it("centres a part across the screen and keeps its height on it", () => {
    const t = every(), w = widgets(t)[0], v = w.frame.anchor.split("-")[0], y = w.frame.y;
    expect(run(t, "widget", "Centre across the screen", w.id).said).toBe("Centred the weather widget");
    const f = widgets(t)[0].frame;
    expect([f.anchor, f.x, f.y]).toEqual([v === "center" ? "center" : `${v}-center`, 0, y]);
    expect(run(t, "clock", "Centre across the screen").said).toBe("Centred the clock");
    expect(t.components.find((c) => c.type === "clock")!.frame.x).toBe(0);
  });

  it("centres from every row, and a bottom copy lands below too", () => {
    for (const anchor of ["top-left", "center-right", "bottom-left"] as const) {
      const t = every(), w = widgets(t)[0];
      w.frame = { ...w.frame, anchor, x: 40, y: 30 };
      run(t, "widget", "Centre across the screen", w.id);
      expect([widgets(t)[0].frame.anchor, widgets(t)[0].frame.x, widgets(t)[0].frame.y]).toEqual([{ "top-left": "top-center", "center-right": "center", "bottom-left": "bottom-center" }[anchor], 0, 30]);
      const id = run(t, "widget", "Duplicate", w.id).r, copy = t.components.find((c) => c.id === id)!;
      expect(copy.frame.y).toBe(anchor === "bottom-left" ? 6 : 54); // measured from the bottom: a smaller y sits lower
    }
  });

  it("names only the parts that have a menu in the hint", () => {
    const t = every();
    expect(menuHint(t)).toBe("Right-click the clock, a widget, the dock or the taskbar for quick actions.");
    t.components = t.components.filter((c) => c.type === "dock");
    expect(menuHint(t)).toBe("Right-click the dock for quick actions.");
    t.components = [];
    expect(menuHint(t)).toBe("");
  });

  it("offers nothing for a part the theme doesn't have", () => {
    const t = every();
    t.components = t.components.filter((c) => c.type !== "clock" && c.type !== "taskbar");
    expect(menuItems(t, { kind: "clock" })).toEqual([]);
    expect(menuItems(t, { kind: "taskbar" })).toEqual([]);
    expect(menuItems(t, { kind: "widget", id: "nope" })).toEqual([]);
  });
});

describe("the menu in the Studio", () => {
  const studio = async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    return { fig: screen.getByRole("figure"), canvas: screen.getByRole("group", { name: /^Canvas\./ }) };
  };

  it("opens on a right-click, picks that part, and works from the keyboard", async () => {
    const { fig, canvas } = await studio(), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
    const ev = fireEvent.contextMenu(w, { clientX: 100, clientY: 80 });
    expect(ev).toBe(false); // the browser's own menu doesn't open too
    const menu = screen.getByRole("menu", { name: "Weather widget actions" });
    expect(screen.getByRole("radio", { name: /Widgets/ }).getAttribute("aria-checked")).toBe("true");
    const items = screen.getAllByRole("menuitem");
    expect(document.activeElement).toBe(items[0]);
    const frame = structuredClone(widgets(S().draft)[0].frame);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    expect(widgets(S().draft)[0].frame).toEqual(frame); // the arrow moved focus, not the widget
    fireEvent.keyDown(menu, { key: "End" });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[0]); // round again
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(canvas);
  });

  it("duplicates as one undo step, says so, and opens the copy's settings", async () => {
    const { fig } = await studio();
    fireEvent.contextMenu(fig.querySelector<HTMLElement>('[data-part="widget"]')!, { clientX: 100, clientY: 80 });
    const steps = S().past.length;
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    expect(widgets(S().draft)).toHaveLength(2);
    expect(S().past.length).toBe(steps + 1);
    expect(words(S().past[S().past.length - 1].draft, S().draft)).toBe("Duplicated the weather widget");
    expect((screen.getByRole("combobox", { name: "Widget to edit" }) as HTMLSelectElement).value).toBe(widgets(S().draft)[1].id);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("opens with Shift+F10 on the picked part, and closes on a press outside", async () => {
    const { canvas } = await studio(); // the dock is picked first
    const side = dockAt(dockOf(S().draft).frame), to = side === "left" ? "right" : "left";
    fireEvent.keyDown(canvas, { key: "F10", shiftKey: true });
    expect(screen.getByRole("menu", { name: "Dock actions" })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.keyDown(canvas, { key: "ContextMenu" });
    fireEvent.click(screen.getByRole("menuitem", { name: `Move to the ${to}` }));
    expect(dockAt(dockOf(S().draft).frame)).toBe(to);
  });

  it("reaches a disabled item, so its reason is heard, and picking it does nothing", async () => {
    const t = every(), w = widgets(t)[0];
    for (let n = 2; widgets(t).length < 8; n++) t.components.push({ ...structuredClone(w), id: `${w.id}-${n}` });
    useDraft.setState({ draft: t });
    const { fig } = await studio();
    fireEvent.contextMenu(fig.querySelector<HTMLElement>(`[data-part="widget"][data-id="${w.id}"]`)!, { clientX: 100, clientY: 80 });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
    const dup = screen.getByRole("menuitem", { name: /Duplicate, A theme holds up to 8 widgets/ });
    expect(document.activeElement).toBe(dup);
    fireEvent.click(dup);
    expect(widgets(S().draft)).toHaveLength(8);
  });

  it("opens on a Mac's Ctrl+click without starting a drag", async () => {
    const { fig } = await studio(), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
    const frame = structuredClone(widgets(S().draft)[0].frame);
    fireEvent.pointerDown(w, { button: 0, ctrlKey: true, clientX: 100, clientY: 80, pointerId: 1 });
    fireEvent.contextMenu(w, { button: 0, ctrlKey: true, clientX: 100, clientY: 80 });
    expect(screen.getByRole("menu", { name: "Weather widget actions" })).toBeTruthy();
    fireEvent.pointerMove(window, { clientX: 300, clientY: 300, pointerId: 1 });
    expect(widgets(S().draft)[0].frame).toEqual(frame);
  });

  it("opens the picked part's menu when the menu key lands on the canvas itself", async () => {
    const { canvas } = await studio();
    expect(fireEvent.contextMenu(canvas)).toBe(false);
    expect(screen.getByRole("menu", { name: "Dock actions" })).toBeTruthy();
  });

  it("closes when its part goes away, and lets Ctrl+Z through to Undo", async () => {
    const { fig, canvas } = await studio();
    S().edit((d) => { d.components.find((c) => c.type === "dock")!.style.radius = 3; });
    const steps = S().past.length;
    fireEvent.contextMenu(fig.querySelector<HTMLElement>('[data-part="widget"]')!, { clientX: 100, clientY: 80 });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "z", ctrlKey: true });
    expect(S().past.length).toBe(steps - 1);
    act(() => S().edit((d) => { d.components = d.components.filter((c) => c.type !== "widget"); }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(canvas);
  });

  it("leaves the browser's menu alone on the wallpaper", async () => {
    const { fig } = await studio();
    const ev = fireEvent.contextMenu(fig, { clientX: 5, clientY: 5 });
    expect(ev).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
