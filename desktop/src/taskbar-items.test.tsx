import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { checkTheme, settleVersion, type TaskbarComponent, type Theme } from "./schema/theme";
import { Preview, Stage } from "./preview";
import { useScreenFit } from "./screen-fit";
import { describe as words } from "./change-words";
import { changes as compareThemes } from "./compare";
import { useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const bar = (t: Theme) => t.components.find((c): c is TaskbarComponent => c.type === "taskbar")!;
/** The format 3 fixture with its taskbar as one bar (it ships as pills) at the bottom, with quick settings and a clock. */
const every = () => { const t = structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-3-every-part.json"))![1]); delete bar(t).props.look; return t; };
const S = () => useDraft.getState();
const rect = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, width: w, height: h, x, y, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;

beforeEach(() => {
  localStorage.clear();
  useScreenFit.setState({ shape: "16:9", scale: 1.5 });
  useDraft.setState({ baseId: "cloud-nine", draft: every(), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("what the taskbar holds", () => {
  it("is a format 4 list: each item once, at most five, and only in a version 4 file", () => {
    const t = every();
    bar(t).props.items = ["clock", "search", "start"];
    expect(checkTheme(settleVersion(t))).toMatchObject({ ok: true });
    expect(t.schemaVersion).toBe(4);
    delete bar(t).props.items;
    expect(settleVersion(t).schemaVersion).toBe(3); // without the list it stays as readable as before
    bar(t).props.items = ["start", "start"];
    expect(checkTheme(settleVersion(t)).ok).toBe(false);
    (bar(t).props as { items: string[] }).items = ["start", "dock"];
    expect(checkTheme(settleVersion(t)).ok).toBe(false);
  });

  it("draws only the ticked items, in their order, in both looks", () => {
    const t = every();
    bar(t).props.items = ["clock", "search", "start"]; // no apps: the clock and search on the left, the start button on the right
    const { container, rerender } = render(<Preview t={t} />);
    const strip = () => container.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    expect(strip().querySelector(".lucide-search")).not.toBeNull();
    const [left, , right] = [...strip().children] as HTMLElement[];
    expect(left.textContent).toMatch(/\d/); // the time comes first
    expect(right.querySelector(".lucide-layout-grid")).not.toBeNull();
    bar(t).props.look = "pills";
    bar(t).props.items = ["apps", "tray"]; // no start button and no clock
    rerender(<Preview t={t} />);
    expect(strip().querySelector(".lucide-layout-grid")).toBeNull();
    expect(strip().textContent).not.toMatch(/\d/);
  });

  it("is ticked, reordered and announced on the Taskbar page, and the file stays valid", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const group = await screen.findByRole("group", { name: "What's on the taskbar" });
    expect(bar(S().draft).props.items).toBeUndefined(); // nothing written until you change something
    fireEvent.click(within(group).getByRole("checkbox", { name: /Search/ }));
    expect(bar(S().draft).props.items).toEqual(["start", "apps", "tray", "clock", "search"]);
    expect(within(group).getByRole("status").textContent).toBe("Search added, at the right-hand end.");
    fireEvent.click(within(group).getByRole("button", { name: "Move Search up" }));
    expect(bar(S().draft).props.items).toEqual(["start", "apps", "tray", "search", "clock"]);
    fireEvent.click(within(group).getByRole("checkbox", { name: /Clock/ }));
    expect(bar(S().draft).props.items).toEqual(["start", "apps", "tray", "search"]);
    expect(checkTheme(S().draft)).toMatchObject({ ok: true });
    expect(S().draft.schemaVersion).toBe(4);
  });

  it("a row dragged by its handle takes the place of the row it's let go over, as one undo step", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const group = await screen.findByRole("group", { name: "What's on the taskbar" });
    const rows = [...group.querySelectorAll<HTMLElement>("li[data-on]")]; // start, apps, tray, clock
    rows.forEach((r, i) => vi.spyOn(r, "getBoundingClientRect").mockReturnValue(rect(0, i * 32, 300, 32)));
    const steps = S().past.length, handle = rows[3].querySelector<HTMLElement>(".cursor-grab")!;
    await act(async () => {
      fireEvent.pointerDown(handle, { button: 0, clientY: 112, pointerId: 1 });
      fireEvent.pointerMove(window, { clientY: 40, pointerId: 1 }); // over the top half of the second row
      fireEvent.pointerMove(window, { clientY: 10, pointerId: 1 }); // over the top half of the first
      fireEvent.pointerUp(window, { clientY: 10, pointerId: 1 });
    });
    expect(bar(S().draft).props.items).toEqual(["clock", "start", "apps", "tray"]);
    expect(S().past.length).toBe(steps + 1);
    expect(within(group).getByRole("status").textContent).toBe("Clock moved to 1 of 4.");
  });

  it("dragging down passes a row once the pointer crosses its middle; a still press, or dragging back, changes nothing", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const group = await screen.findByRole("group", { name: "What's on the taskbar" });
    const lay = () => [...group.querySelectorAll<HTMLElement>("li[data-on]")].forEach((r, i) => vi.spyOn(r, "getBoundingClientRect").mockReturnValue(rect(0, i * 32, 300, 32)));
    const handle = (k: string) => group.querySelector<HTMLElement>(`li[data-item="${k}"] .cursor-grab`)!;
    const drag = async (k: string, ys: number[]) => act(async () => {
      fireEvent.pointerDown(handle(k), { button: 0, clientY: ys[0], pointerId: 1 });
      for (const y of ys.slice(1)) { lay(); fireEvent.pointerMove(window, { clientY: y, pointerId: 1 }); }
      fireEvent.pointerUp(window, { clientY: ys[ys.length - 1], pointerId: 1 });
    });
    lay();
    const before = S().draft, steps = S().past.length;
    await drag("start", [20, 22]); // the lower half of the first row, 2 px of wobble
    await drag("start", [16, 60, 16]); // down past the next row and back again
    expect(S().draft).toBe(before);
    expect(S().past.length).toBe(steps);
    await drag("start", [16, 47]); // still above the middle of Apps (48)
    expect(bar(S().draft).props.items).toBeUndefined();
    await drag("start", [16, 50]); // just past it: one place down, not two
    expect(bar(S().draft).props.items).toEqual(["apps", "start", "tray", "clock"]);
  });

  it("hides the switches that only change the apps when Apps is off", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const group = await screen.findByRole("group", { name: "What's on the taskbar" });
    expect(screen.getByRole("switch", { name: "Show app names on the taskbar" })).toBeTruthy();
    fireEvent.click(within(group).getByRole("checkbox", { name: /Apps/ }));
    expect(screen.queryByRole("switch", { name: "Show app names on the taskbar" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Centre the icons (taskbar)" })).toBeNull();
  });
});

describe("the quick settings icons on the taskbar", () => {
  it("follow Quick settings until picked; a pick is format 4 and draws only those icons, in both looks", () => {
    const t = every();
    const { container, rerender } = render(<Preview t={t} />);
    const strip = () => container.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    expect(strip().querySelector(".lucide-bluetooth")).toBeNull();
    bar(t).props.trayIcons = ["bluetooth", "power"];
    expect(checkTheme(settleVersion(t))).toMatchObject({ ok: true });
    expect(t.schemaVersion).toBe(4);
    rerender(<Preview t={structuredClone(t)} />);
    expect(strip().querySelector(".lucide-bluetooth")).not.toBeNull();
    expect(strip().querySelector(".lucide-wifi")).toBeNull();
    bar(t).props.look = "pills";
    rerender(<Preview t={structuredClone(t)} />);
    expect(strip().querySelectorAll(".lucide-bluetooth, .lucide-power")).toHaveLength(2);
    expect(strip().querySelector(".lucide-wifi")).toBeNull();
    for (const look of ["bar", "pills"] as const) { // nothing picked: the Quick settings button stays, in both looks
      bar(t).props.look = look; bar(t).props.trayIcons = [];
      rerender(<Preview t={structuredClone(t)} />);
      expect(strip().querySelector('[data-item="tray"] .lucide-sliders-horizontal')).not.toBeNull();
    }
  });

  it("are picked on the Taskbar page while Quick settings is on it, and the panel keeps its own buttons", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const icons = await screen.findByRole("group", { name: "Quick settings icons on the taskbar" });
    const panel = [...S().draft.components.find((c) => c.type === "tray")!.props.toggles as string[]];
    fireEvent.click(within(icons).getByRole("checkbox", { name: /Bluetooth/ }));
    expect(bar(S().draft).props.trayIcons).toEqual([...panel.slice(0, 4), "bluetooth"]);
    expect(within(icons).getByRole("status").textContent).toBe("Bluetooth added, at the end.");
    expect(S().draft.components.find((c) => c.type === "tray")!.props.toggles).toEqual(panel); // untouched
    expect(S().draft.schemaVersion).toBe(4);
    fireEvent.click(within(icons).getByRole("button", { name: "Match Quick settings" })); // the way back: the list leaves the file
    expect(bar(S().draft).props.trayIcons).toBeUndefined();
    expect(S().draft.schemaVersion).toBeLessThan(4);
    expect(within(icons).queryByRole("button", { name: "Match Quick settings" })).toBeNull();
    fireEvent.click(within(screen.getByRole("group", { name: "What's on the taskbar" })).getByRole("checkbox", { name: /Quick settings/ }));
    expect(screen.queryByRole("group", { name: "Quick settings icons on the taskbar" })).toBeNull();
  });

  it("the Quick settings page's buttons drag by their handle too", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/tray"] })} />);
    const group = await screen.findByRole("group", { name: "Buttons" });
    const rows = [...group.querySelectorAll<HTMLElement>("li[data-on]")];
    rows.forEach((r, i) => vi.spyOn(r, "getBoundingClientRect").mockReturnValue(rect(0, i * 32, 300, 32)));
    const first = rows[0].dataset.item!, last = rows[rows.length - 1].dataset.item!;
    await act(async () => {
      fireEvent.pointerDown(rows[rows.length - 1].querySelector<HTMLElement>(".cursor-grab")!, { button: 0, clientY: rows.length * 32 - 16, pointerId: 1 });
      fireEvent.pointerMove(window, { clientY: 4, pointerId: 1 });
      fireEvent.pointerUp(window, { clientY: 4, pointerId: 1 });
    });
    const toggles = S().draft.components.find((c) => c.type === "tray")!.props.toggles as string[];
    expect(toggles.slice(0, 2)).toEqual([last, first]);
    const h = (i: number) => [...group.querySelectorAll<HTMLElement>("li[data-on] .cursor-grab")][i];
    const relay = () => [...group.querySelectorAll<HTMLElement>("li[data-on]")].forEach((r, i) => vi.spyOn(r, "getBoundingClientRect").mockReturnValue(rect(0, i * 32, 300, 32)));
    const steps = S().past.length, now = S().draft;
    await act(async () => { // a second finger on another handle, then Escape: nothing changes
      relay();
      fireEvent.pointerDown(h(2), { button: 0, clientY: 80, pointerId: 1 });
      fireEvent.pointerDown(h(0), { button: 0, clientY: 16, pointerId: 2 });
      relay(); fireEvent.pointerMove(window, { clientY: 4, pointerId: 1 });
      relay(); fireEvent.pointerMove(window, { clientY: 200, pointerId: 2 });
      fireEvent.pointerUp(window, { clientY: 200, pointerId: 2 });
      fireEvent.keyDown(window, { key: "Escape" });
      fireEvent.pointerUp(window, { clientY: 4, pointerId: 1 });
    });
    expect(S().draft).toBe(now);
    expect(S().past.length).toBe(steps);
  });
});

describe("dragging the taskbar to an edge", () => {
  it("goes to the top or bottom on a part page's preview, and Start follows it", async () => {
    render(<Stage><Preview t={S().draft} /></Stage>);
    const fig = screen.getByRole("figure"), strip = fig.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue(rect(0, 336, 640, 24));
    await act(async () => {
      fireEvent.pointerDown(strip, { button: 0, clientX: 300, clientY: 348, pointerId: 1 });
      fireEvent.pointerMove(strip, { clientX: 300, clientY: 60, pointerId: 1 });
      fireEvent.pointerUp(strip, { clientX: 300, clientY: 60, pointerId: 1 });
    });
    const d = S().draft;
    expect(bar(d).props.position).toBe("top");
    expect(d.components.find((c) => c.type === "start")!.frame.anchor).toBe("top-center");
    expect(screen.getByRole("status").textContent).toMatch(/^Moved the taskbar to the top\./);
    expect(checkTheme(d)).toMatchObject({ ok: true });
  });

  it("goes to the top in the Studio too, and the press opens the taskbar's settings", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    const fig = screen.getByRole("figure"), strip = fig.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    fireEvent.pointerDown(strip, { button: 0, clientY: 348, pointerId: 1 });
    fireEvent.pointerMove(strip, { clientY: 60, pointerId: 1 });
    fireEvent.pointerUp(strip, { clientY: 60, pointerId: 1 });
    expect(bar(S().draft).props.position).toBe("top");
    expect(screen.getByRole("radio", { name: /Taskbar/ }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("taskbar changes in words", () => {
  it("names a move, an item added or taken off, and a new order", () => {
    const a = every(), top = structuredClone(a), more = structuredClone(a), less = structuredClone(a), order = structuredClone(a);
    bar(top).props.position = "top";
    bar(more).props.items = ["start", "search", "apps", "tray", "clock"];
    bar(less).props.items = ["start", "apps", "tray"];
    bar(order).props.items = ["clock", "start", "apps", "tray"];
    expect(words(a, top)).toBe("Taskbar moved to the top");
    expect(words(a, more)).toBe("Search added to the taskbar");
    expect(words(a, less)).toBe("Clock taken off the taskbar");
    expect(words(a, order)).toBe("Taskbar items reordered");
    const pills = structuredClone(a);
    bar(pills).props.look = "pills"; // its own default order, but you changed the look, not the items
    expect(words(a, pills)).not.toBe("Taskbar items reordered");
    const icons = structuredClone(a), fewer = structuredClone(a);
    bar(icons).props.trayIcons = [...(a.components.find((c) => c.type === "tray")!.props.toggles as never[]).slice(0, 4), "power" as never];
    expect(words(a, icons)).toBe("Power icon added to the taskbar");
    bar(fewer).props.trayIcons = [];
    expect(words(a, fewer)).toMatch(/icon taken off the taskbar$/);
    const hidden = structuredClone(icons), hiddenToo = structuredClone(fewer); // icons nobody can see aren't listed as a difference
    bar(hidden).props.items = ["start", "apps", "clock"]; bar(hiddenToo).props.items = ["start", "apps", "clock"];
    expect(compareThemes(hidden, hiddenToo).some((c) => /icons/i.test(JSON.stringify(c)))).toBe(false);
    const same = structuredClone(a);
    bar(same).props.items = ["start", "apps", "tray", "clock"]; // written out, but what it always showed
    expect(compareThemes(a, same).join("\n")).not.toMatch(/items/);
    expect(compareThemes(a, more).join("\n")).toMatch(/Taskbar items/);
  });
});
