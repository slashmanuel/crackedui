import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { checkTheme, type Theme } from "./schema/theme";
import { dockAt, dockOf, Preview } from "./preview";
import { moveShortcut, nudgeShortcut } from "./desktop-draw";
import { dragHint, snapBox, SNAP } from "./drag-parts";
import { describe as words } from "./change-words";
import { useScreenFit } from "./screen-fit";
import { useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
/** Every part, with four shortcuts on the grid (Notes, Documents and Course page in the first column, Themes in the second) and a weather widget. */
const every = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-4-every-part.json"))![1]);
const S = () => useDraft.getState();
const rect = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, width: w, height: h, x, y, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;
const cut = (t: Theme, id: string) => t.shortcuts!.find((c) => c.id === id)!;
const H = 78; // a shortcut's drawn height, in screen px, for these tests
/** Where a shortcut is drawn on the 1280 × 720 screen, read from its style (jsdom has no layout). */
function drawn(el: HTMLElement) {
  const n = (v: string) => (v ? Number(/\* ([\d.]+)\)/.exec(v)![1]) : null), st = el.style, w = n(st.width)!;
  const left = n(st.left), right = n(st.right), top = n(st.top), bottom = n(st.bottom);
  return { x: left ?? 1280 - right! - w, y: top ?? 720 - bottom! - H, w, h: H };
}
const tile = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`[data-part="shortcut"][data-id="${id}"]`)!;

beforeEach(() => {
  localStorage.clear();
  useScreenFit.setState({ shape: "16:9", scale: 1.5 }); // 1280 × 720, the size the Studio draws in
  useDraft.setState({ baseId: "cloud-nine", draft: every(), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("moving a shortcut on its grid", () => {
  for (const corner of ["top-left", "bottom-right"] as const) {
    it(`goes to the nearest place, swapping with the one there, counted from the ${corner} corner`, () => {
      const t = every();
      t.desktop!.corner = corner;
      const { container } = render(<Preview t={t} />);
      const themes = drawn(tile(container, "themes"));
      moveShortcut(t, "notes", { ...themes, x: themes.x + 20, y: themes.y - 15 }); // a little off: still nearest that place
      expect([cut(t, "notes").col, cut(t, "notes").row]).toEqual([1, 0]);
      expect([cut(t, "themes").col, cut(t, "themes").row]).toEqual([0, 0]);
      expect(checkTheme(t)).toMatchObject({ ok: true });
    });
  }

  it("moves one place in the direction an arrow points on screen, from either corner", () => {
    for (const corner of ["top-left", "bottom-right"] as const) {
      const t = every();
      t.desktop!.corner = corner;
      nudgeShortcut(t, "themes", corner === "top-left" ? -1 : 1, 0); // towards the grid's own corner: back to the first column
      expect([cut(t, "themes").col, cut(t, "notes").col]).toEqual([0, 1]); // and Notes, which was there, swaps out
    }
  });

  it("stays on the grid when dropped far off it, and changes nothing when dropped back on its own place", () => {
    const t = every(), { container } = render(<Preview t={t} />), own = drawn(tile(container, "docs"));
    const before = JSON.stringify(t);
    moveShortcut(t, "docs", own);
    expect(JSON.stringify(t)).toBe(before);
    moveShortcut(t, "docs", { x: 9000, y: 9000, w: 76, h: H });
    cleanup();
    const again = drawn(tile(render(<Preview t={t} />).container, "docs")); // the last column and row that fit
    expect(again.x + again.w).toBeLessThanOrEqual(1280);
    expect(again.y + again.h).toBeLessThanOrEqual(720);
    expect(checkTheme(t)).toMatchObject({ ok: true });
  });
});

describe("snapping while dragging", () => {
  const s = { w: 1280, h: 720 }, dock = { x: 400, y: 600, w: 480, h: 80 };
  it("snaps a centre to the screen's centre, and an edge to another part's edge, with a line for each", () => {
    const r = snapBox({ x: 495, y: 300 + SNAP - 1, w: 300, h: 100 }, [dock], s); // centres 645 and 361: to the screen's 640 and 360
    expect(r.box.x).toBe(490);
    expect(r.box.y).toBe(310);
    expect(r.guides).toEqual({ x: [640], y: [360] });
    const left = snapBox({ x: 405, y: 100, w: 200, h: 100 }, [dock], s); // left edge 5 px from the dock's left edge
    expect(left.box.x).toBe(400);
    expect(left.guides.x).toEqual([400]);
    const both = snapBox({ x: 525, y: 100, w: 250, h: 100 }, [{ ...dock, x: 527 }], s); // centre 10 px from the screen's, left edge 2 px from the dock's
    expect(both.box.x).toBe(527); // the nearer line wins
    expect(both.guides.x).toEqual([527]);
  });
  it("leaves a box alone past the snap distance, and draws no line the screen's edge pushed it off", () => {
    const far = snapBox({ x: 100, y: 100, w: 200, h: 100 }, [dock], s);
    expect(far.box).toMatchObject({ x: 100, y: 100 });
    expect(far.guides).toEqual({ x: [], y: [] });
    const edge = snapBox({ x: 1180, y: 100, w: 100, h: 100 }, [{ x: 1290, y: 0, w: 10, h: 10 }], s); // would snap to x 1290: off the screen
    expect(edge.box.x).toBe(1180);
    expect(edge.guides.x).toEqual([]);
  });
});

describe("dragging in the Studio", () => {
  const studio = async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    const fig = screen.getByRole("figure");
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360)); // half size: 1 px on screen is 2 design px
    return { ...r, fig };
  };
  const drag = (el: HTMLElement, from: [number, number], to: [number, number]) => {
    fireEvent.pointerDown(el, { button: 0, clientX: from[0], clientY: from[1], pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: to[0], clientY: to[1], pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: to[0], clientY: to[1], pointerId: 1 });
  };
  const said = () => screen.getAllByRole("status").map((s) => s.textContent).join(" | ");

  it("moves a widget anywhere, and the press opens that widget's settings", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { setTimeout(() => f(0)); return 1; }); // a frame lands before the pointer is let go
    const { fig } = await studio(), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
    vi.spyOn(w, "getBoundingClientRect").mockReturnValue(rect(480, 16, 150, 100));
    const before = S().draft.components.find((c) => c.type === "widget")!.frame;
    fireEvent.pointerDown(w, { button: 0, clientX: 500, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 200, clientY: 200, pointerId: 1 });
    await new Promise((r) => setTimeout(r, 5));
    fireEvent.pointerUp(window, { clientX: 200, clientY: 200, pointerId: 1 });
    const after = S().draft.components.find((c) => c.type === "widget")!.frame;
    expect(after).not.toEqual(before);
    expect(after.anchor).toBe("center"); // let go in the middle third
    expect(said()).toContain("Moved the weather widget");
    expect(words(S().past[S().past.length - 1].draft, S().draft)).toBe("Moved the weather widget"); // what Undo says too
    expect(document.querySelector("[data-change-toast]")?.textContent).toContain("Moved the weather widget"); // worded as the pointer is let go
    expect(screen.getByRole("radio", { name: /Widgets/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("region", { name: "Widgets settings" })).toBeTruthy();
  });

  it("snaps a widget to the screen's centre with a guide line, and Alt lets it go anywhere", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { setTimeout(() => f(0)); return 1; });
    for (const altKey of [false, true]) {
      useDraft.setState({ draft: every(), past: [] });
      const { fig } = await studio(), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
      vi.spyOn(w, "getBoundingClientRect").mockReturnValue(rect(480, 16, 150, 100)); // 960, 32, 300 × 200 on the screen
      vi.spyOn(fig.parentElement!.closest(".drag-parts")!, "getBoundingClientRect").mockReturnValue(rect(-20, -10, 700, 400)); // the preview sits 20 px into its box
      fireEvent.pointerDown(w, { button: 0, clientX: 500, clientY: 40, pointerId: 1 });
      fireEvent.pointerMove(window, { clientX: 267, clientY: 40, pointerId: 1, altKey }); // 466 left: its centre 4 px right of the screen's
      await new Promise((r) => setTimeout(r, 5));
      const line = document.querySelector<HTMLElement>("[data-guides] .w-px");
      if (altKey) expect(line).toBeNull(); else expect(line?.style.left).toBe("340px"); // the screen's middle, at half size, 20 px into the box
      fireEvent.pointerUp(window, { clientX: 267, clientY: 40, pointerId: 1, altKey });
      expect(document.querySelector("[data-guides]")).toBeNull(); // gone once let go
      const f = S().draft.components.find((c) => c.type === "widget")!.frame;
      expect([f.anchor, f.x]).toEqual(["top-center", altKey ? 4 : 0]);
      cleanup();
    }
  });

  describe("mid-drag", () => {
    let frames: FrameRequestCallback[] = [];
    const flush = () => { const f = frames; frames = []; f.forEach((cb) => cb(0)); };
    beforeEach(() => { frames = []; vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { frames.push(f); return frames.length; }); });
    const start = async () => {
      const { fig } = await studio(), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
      vi.spyOn(w, "getBoundingClientRect").mockReturnValue(rect(480, 16, 150, 100));
      fireEvent.pointerDown(w, { button: 0, clientX: 500, clientY: 40, pointerId: 1 });
      fireEvent.pointerMove(window, { clientX: 267, clientY: 40, pointerId: 1 }); flush(); // snapped to the middle: a line shows
      return fig;
    };
    it("leaves no guide line behind when let go before the last frame is drawn", async () => {
      await start();
      expect(document.querySelector("[data-guides]")).toBeTruthy();
      fireEvent.pointerMove(window, { clientX: 268, clientY: 40, pointerId: 1 }); // still snapped, frame not drawn yet
      fireEvent.pointerUp(window, { clientX: 268, clientY: 40, pointerId: 1 });
      expect(document.querySelector("[data-guides]")).toBeNull();
      expect(S().draft.components.find((c) => c.type === "widget")!.frame.anchor).toBe("top-center");
    });
    it("puts the part back with Escape, leaving no undo or redo step, and ignores arrow keys meanwhile", async () => {
      const before = S().draft.components.find((c) => c.type === "widget")!.frame, steps = S().past.length;
      await start();
      fireEvent.keyDown(screen.getByRole("group", { name: /^Canvas\./ }), { key: "ArrowRight" });
      expect(S().past.length).toBe(steps + 1); // only the drag's own step
      fireEvent.keyDown(window, { key: "Escape" });
      expect(S().draft.components.find((c) => c.type === "widget")!.frame).toEqual(before);
      expect([S().past.length, S().future.length]).toEqual([steps, 0]);
      expect(document.querySelector("[data-guides]")).toBeNull();
      fireEvent.pointerMove(window, { clientX: 100, clientY: 100, pointerId: 1 }); flush();
      fireEvent.pointerUp(window, { clientX: 100, clientY: 100, pointerId: 1 }); // the drag is over: nothing more moves
      expect(S().draft.components.find((c) => c.type === "widget")!.frame).toEqual(before);
    });
  });

  it("drags the dock to an edge, showing where it lands, as one named undo step", async () => {
    const { fig } = await studio(), dock = fig.querySelector<HTMLElement>('[data-part="dock"]')!;
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(200, 320, 240, 36));
    const steps = S().past.length;
    fireEvent.pointerDown(dock, { button: 0, clientX: 320, clientY: 338, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 180, pointerId: 1 });
    expect(document.querySelector(".border-dashed.left-2")).toBeTruthy(); // the left edge lights up
    fireEvent.pointerUp(window, { clientX: 20, clientY: 180, pointerId: 1 });
    expect(dockAt(dockOf(S().draft).frame)).toBe("left");
    expect(S().past.length).toBe(steps + 1);
    expect(said()).toContain("Dock moved to the left");
    expect(screen.getByRole("radio", { name: /^Dock/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("moves a shortcut to another place on its grid, as one named undo step", async () => {
    const { fig } = await studio(), notes = tile(fig, "notes"), at = drawn(notes), themes = drawn(tile(fig, "themes"));
    vi.spyOn(notes, "getBoundingClientRect").mockReturnValue(rect(at.x / 2, at.y / 2, at.w / 2, at.h / 2));
    const steps = S().past.length, before = S().draft;
    drag(notes, [at.x / 2 + 5, at.y / 2 + 5], [themes.x / 2 + 5, themes.y / 2 + 5]);
    expect([cut(S().draft, "notes").col, cut(S().draft, "themes").col]).toEqual([1, 0]);
    expect(S().past.length).toBe(steps + 1);
    expect(words(before, S().draft)).toBe("Moved the Notes shortcut");
    expect(said()).toContain("Moved the Notes shortcut");
    expect(screen.getByRole("radio", { name: /Desktop shortcuts/ }).getAttribute("aria-checked")).toBe("true");
    expect(fig.querySelector("[data-picked]")?.getAttribute("data-id")).toBe("notes"); // outlined, as the picked dock is
  });

  it("says what drags, and leaves the empty places alone", async () => {
    const t = every();
    const snaps = " The clock and widgets line up with the screen's centre, each other, the dock and the taskbar; hold Alt to place them freely.";
    expect(dragHint(t)).toBe(`Drag the clock, a widget, a shortcut, the dock or the taskbar to move it.${snaps}`);
    const bare = structuredClone(t); delete bare.desktop; bare.components = bare.components.filter((c) => c.type === "dock");
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    expect(dragHint(t)).toContain("hold Option to place them freely."); // a Mac's Alt key
    vi.restoreAllMocks();
    expect(dragHint(bare)).toBe("Drag the dock to move it."); // nothing that snaps, and no clock, no widgets, and shortcuts aren't drawn without the grid
    delete t.shortcuts; t.components = t.components.filter((c) => c.type !== "taskbar");
    expect(dragHint(t)).toBe(`Drag the clock, a widget or the dock to move it.${snaps}`);
    useDraft.setState({ draft: t });
    const { fig } = await studio(), empty = fig.querySelector<HTMLElement>('[data-part="shortcut"]')!; // a dashed place, no shortcut yet
    expect(empty.dataset.id).toBeUndefined();
    const before = S().draft;
    drag(empty, [20, 20], [200, 200]);
    expect(S().draft).toBe(before);
    expect(screen.getByText(/Click a part to edit it\. Right-click the clock, a widget or the dock for quick actions\. Drag the clock, a widget or the dock to move it\./)).toBeTruthy();
  });
});

describe("the Studio's keyboard and second fingers", () => {
  const studio = async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    return screen.getByRole("group", { name: /^Canvas\./ });
  };

  it("moves the picked widget, shortcut and taskbar with the arrow keys", async () => {
    const canvas = await studio();
    fireEvent.click(screen.getByRole("radio", { name: /Widgets/ }));
    expect(canvas.getAttribute("aria-label")).toContain("Arrow keys move the weather widget");
    const x = S().draft.components.find((c) => c.type === "widget")!.frame.x;
    fireEvent.keyDown(canvas, { key: "ArrowLeft", shiftKey: true });
    expect(S().draft.components.find((c) => c.type === "widget")!.frame.x).toBe(x - 10);
    expect(document.querySelector("[data-change-toast]")?.textContent).toContain("Moved the weather widget");
    fireEvent.click(screen.getByRole("radio", { name: /Desktop shortcuts/ }));
    fireEvent.keyDown(canvas, { key: "ArrowRight" }); // Notes, the first, one place right: onto Themes, which swaps
    expect([cut(S().draft, "notes").col, cut(S().draft, "themes").col]).toEqual([1, 0]);
    fireEvent.click(screen.getByRole("radio", { name: /Taskbar/ }));
    fireEvent.keyDown(canvas, { key: "ArrowUp" });
    expect(S().draft.components.find((c) => c.type === "taskbar")!.props).toMatchObject({ position: "top" });
  });

  it("focuses the canvas when a part is clicked, so the arrow keys move it straight away, one undo step a press", async () => {
    const canvas = await studio(), fig = screen.getByRole("figure"), w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
    fireEvent.pointerDown(w, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 10, clientY: 10, pointerId: 1 });
    expect(document.activeElement).toBe(canvas);
    const steps = S().past.length;
    fireEvent.keyDown(canvas, { key: "ArrowDown" }); fireEvent.keyDown(canvas, { key: "ArrowDown" });
    expect(S().past.length).toBe(steps + 2);
  });

  it("keeps a shortcut moved by the keyboard on the screen", async () => {
    const canvas = await studio();
    fireEvent.click(screen.getByRole("radio", { name: /Desktop shortcuts/ }));
    for (let i = 0; i < 40; i++) fireEvent.keyDown(canvas, { key: "ArrowRight" });
    const at = drawn(tile(screen.getByRole("figure"), "notes"));
    expect(at.x + at.w).toBeLessThanOrEqual(1280);
    expect(checkTheme(S().draft)).toMatchObject({ ok: true });
  });

  it("says a removed widget was removed, instead of opening the next one's settings", async () => {
    const t = every(), second = structuredClone(t.components.find((c) => c.type === "widget")!);
    second.id = "weather-2"; t.components.push(second);
    useDraft.setState({ draft: t });
    await studio();
    fireEvent.click(screen.getByRole("radio", { name: /Widgets/ }));
    fireEvent.change(screen.getByRole("combobox", { name: "Widget to edit" }), { target: { value: "weather-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Remove from desktop/ }));
    expect(screen.getByText(/That widget was removed\. Pick another to edit it\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Remove from desktop/ })).toBeNull(); // a second click can't take another one
    const left = S().draft.components.find((c) => c.type === "widget")!.frame.x;
    fireEvent.keyDown(screen.getByRole("group", { name: /^Canvas\./ }), { key: "ArrowRight" }); // nor do the arrow keys move the one left
    expect(S().draft.components.find((c) => c.type === "widget")!.frame.x).toBe(left);
    expect(screen.getByRole("figure").querySelector("[data-picked]")).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Widget to edit" }), { target: { value: t.components.find((c) => c.type === "widget")!.id } });
    expect(screen.getByRole("button", { name: /Remove from desktop/ })).toBeTruthy();
  });

  it("opens the Edge shell settings from a click on the side bar", async () => {
    await studio();
    fireEvent.pointerDown(screen.getByRole("figure").querySelector<HTMLElement>('[data-part="rail"]')!, { button: 0, pointerId: 1 });
    expect(screen.getByRole("radio", { name: /Edge shell/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("region", { name: "Edge shell settings" })).toBeTruthy();
  });

  it("lets a second finger change nothing while a part is being dragged", async () => {
    await studio();
    const fig = screen.getByRole("figure");
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    const strip = fig.querySelector<HTMLElement>('[data-part="taskbar"]')!, w = fig.querySelector<HTMLElement>('[data-part="widget"]')!;
    fireEvent.pointerDown(strip, { button: 0, clientY: 348, pointerId: 1 });
    expect(screen.getByRole("radio", { name: /Taskbar/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.pointerDown(w, { button: 0, clientX: 500, clientY: 40, pointerId: 2 }); // ignored: one drag at a time
    expect(screen.getByRole("radio", { name: /Taskbar/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.pointerUp(window, { clientY: 348, pointerId: 1 });
  });
});

describe("shortcuts drawn away from their own place", () => {
  it("move from where they're drawn, and dropping one back changes nothing", () => {
    const t = every();
    cut(t, "docs").row = 30; // past the rows that fit: drawn in the next free place
    const { container } = render(<Preview t={t} />), at = drawn(tile(container, "docs")), before = JSON.stringify(t);
    moveShortcut(t, "docs", at);
    expect(JSON.stringify(t)).toBe(before);
    moveShortcut(t, "notes", at); // Notes onto where Documents is drawn: they swap, and both are written where they're drawn
    expect(checkTheme(t)).toMatchObject({ ok: true });
    expect(cut(t, "docs")).toMatchObject({ col: 0, row: 0 });
    expect(cut(t, "docs").row).toBeLessThan(30);
  });
});

describe("dragging on a part page", () => {
  it("moves a shortcut in the preview under the shortcuts settings too", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/wallpaper"] })} />);
    const fig = await screen.findByRole("figure");
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    const notes = tile(fig, "notes"), at = drawn(notes), themes = drawn(tile(fig, "themes"));
    vi.spyOn(notes, "getBoundingClientRect").mockReturnValue(rect(at.x / 2, at.y / 2, at.w / 2, at.h / 2));
    fireEvent.pointerDown(notes, { button: 0, clientX: at.x / 2 + 5, clientY: at.y / 2 + 5, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: themes.x / 2 + 5, clientY: themes.y / 2 + 5, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: themes.x / 2 + 5, clientY: themes.y / 2 + 5, pointerId: 1 });
    expect(cut(S().draft, "notes").col).toBe(1);
    expect(screen.getAllByRole("status").some((s) => /^Moved the Notes shortcut\./.test(s.textContent ?? ""))).toBe(true);
  });
});
