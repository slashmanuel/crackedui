import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { checkTheme, TEMPLATES, type Theme } from "./schema/theme";
import { SCREEN } from "./frame";
import { fitProblems, frameAt, keepOn, pinNearest, SCALES, SHAPES, screenOf, useScreenFit, widgetRect, yourScreen, type Shape } from "./screen-fit";
import { Preview, Stage } from "./preview";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const every = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-3-every-part.json"))![1]);
const part = (t: Theme, id: string) => t.components.find((c) => c.id === id)!;
const fixed = (t: Theme, key: string, s = SCREEN) => { const d = structuredClone(t); fitProblems(t, s).find((p) => p.key === key)!.fix!.apply(d); return d; };
/** The fixture with its weather widget moved off the clock, so a test starts from a theme that fits. */
const roomy = () => { const t = every(); part(t, "weather").frame = { anchor: "top-left", x: 32, y: 32, width: 300, height: 200 }; return t; };

describe("screen fit", () => {
  it("turns a screen and its scaling into the size the theme sees, with 16:9 at 150% as today's 1280 × 720", () => {
    expect(screenOf("16:9", 1.5)).toEqual(SCREEN);
    expect(screenOf("16:10", 1.25)).toEqual({ w: 1536, h: 960 });
    expect(screenOf("3:2", 1.5)).toEqual({ w: 1504, h: 1003 });
    expect(screenOf("21:9", 1)).toEqual({ w: 3440, h: 1440 });
  });

  it("reads your screen in real pixels from the window, and falls back to 16:9 where the browser doesn't say", () => {
    expect(yourScreen()).toBeNull(); // jsdom has no screen size
    expect(screenOf("yours", 1.5)).toEqual(SCREEN);
    vi.stubGlobal("screen", { width: 1536, height: 864 });
    vi.stubGlobal("devicePixelRatio", 1.25);
    expect(yourScreen()).toEqual({ w: 1920, h: 1080, scale: 1.25 });
    expect(screenOf("yours", 1.25)).toEqual({ w: 1536, h: 864 });
    vi.unstubAllGlobals();
  });

  it("falls back to the default screen for a scaling or shape it can't use", () => {
    for (const k of [NaN, 0, -1, Infinity]) expect(screenOf("16:9", k)).toEqual(SCREEN);
    expect(screenOf("nope" as Shape, 1.5)).toEqual(SCREEN);
  });

  it.each(TEMPLATES.map((t) => [t.metadata.id, t] as const))("%s fits on every shape at every scaling", (_, t) => {
    for (const shape of Object.keys(SHAPES) as Shape[]) for (const k of SCALES) expect(fitProblems(t, screenOf(shape, k)), `${shape} at ${k * 100}%`).toEqual([]);
  });

  it("two parts on top of each other: the widget steps clear by the shortest way, and the clock stays", () => {
    const t = every(); // the clock and the weather widget are both pinned 32 px from the top right
    const [p] = fitProblems(t, SCREEN);
    expect(p.say).toBe("The clock and the weather widget overlap.");
    expect(p.fix!.label).toBe("Move the weather widget");
    const d = fixed(t, p.key);
    expect(part(d, "clock").frame).toEqual(part(t, "clock").frame);
    expect(part(d, "weather").frame.y).toBe(32 + 96 + 16); // under the clock, 16 px apart: shorter than going left of it
    expect(fitProblems(d, SCREEN)).toEqual([]);
    expect(checkTheme(d).ok).toBe(true);
  });

  it("a part that only collides on a wider screen is moved so it fits there and on the default screen", () => {
    const t = roomy(), clock = part(t, "clock");
    clock.frame = { anchor: "center", x: 0, y: 0, width: 480, height: 200 };
    part(t, "weather").frame = { anchor: "top-left", x: 900, y: 500, width: 300, height: 160 };
    const wide = screenOf("16:9", 1); // 1920 × 1080: the centred clock moves right and down onto the widget
    expect(fitProblems(t, SCREEN)).toEqual([]);
    const [p] = fitProblems(t, wide);
    expect(p.say).toMatch(/overlap/);
    const d = fixed(t, p.key, wide);
    for (const s of [wide, SCREEN]) expect(fitProblems(d, s)).toEqual([]);
  });

  it("a widget off the edge of a small screen is pulled back on, with room to spare", () => {
    const t = roomy(), small = { w: 1024, h: 640 }; // a 1280 × 800 laptop at 125%
    part(t, "weather").frame = { anchor: "top-left", x: 940, y: 300, width: 300, height: 160 };
    const [p] = fitProblems(t, small);
    expect(p.say).toBe("The weather widget runs off the right edge.");
    expect(p.fix!.label).toBe("Move the weather widget onto the screen"); // named, so two such buttons can be told apart
    const d = fixed(t, p.key, small);
    const r = widgetRect(part(d, "weather") as never, small);
    expect(r.x + r.w).toBe(small.w - 16);
    expect(fitProblems(d, small)).toEqual([]);
  });

  it("a dock wider than the screen gets no move, only what to change", () => {
    const t = roomy();
    (part(t, "dock").props as { iconSize: number }).iconSize = 260; // five slots of 260 px: wider than 1280
    const p = fitProblems(t, SCREEN).find((x) => x.key.startsWith("dock-"))!;
    expect(p.say).toBe("The dock runs off the left edge. Smaller icons in Quick edit make it fit.");
    expect(p.fix).toBeUndefined();
  });

  it("a hidden taskbar isn't in anyone's way", () => {
    const t = roomy();
    part(t, "weather").frame = { anchor: "bottom-left", x: 32, y: -20, width: 300, height: 160 }; // down where the taskbar is
    expect(fitProblems(t, SCREEN).map((p) => p.say)).toEqual(["The taskbar and the weather widget overlap."]);
    (part(t, "bar").props as { autoHide: boolean }).autoHide = true;
    expect(fitProblems(t, SCREEN)).toEqual([]);
  });
});

describe("screen fit under the preview", () => {
  beforeEach(() => {
    localStorage.clear();
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    useDraft.setState({ baseId: "cloud-nine", draft: templateById("cloud-nine"), undo: null, parkedClock: null, past: [], future: [] });
  });
  afterEach(() => { cleanup(); });
  const stage = () => render(<Stage><Preview t={useDraft.getState().draft} /></Stage>);

  it("draws the preview at the screen you pick, from labelled controls, and says it fits", () => {
    stage();
    const fig = screen.getByRole("figure");
    expect(fig.style.aspectRatio).toBe(""); // the default screen keeps the preview exactly as it was
    fireEvent.change(screen.getByRole("combobox", { name: "Screen" }), { target: { value: "21:9" } });
    expect(fig.style.aspectRatio).toBe("2293 / 960");
    expect(fig.style.getPropertyValue("--u")).toBe("calc(100cqw / 2293)");
    fireEvent.change(screen.getByRole("combobox", { name: "Scaling" }), { target: { value: "1" } });
    expect(fig.style.aspectRatio).toBe("3440 / 1440");
    expect(screen.getByRole("status").textContent).toBe("Everything fits on a 21:9 ultrawide at 100%, 3440 × 1440.");
  });

  it("one press fixes a collision as one undo step, says what it did, and keeps focus nearby", async () => {
    useDraft.setState({ draft: every() });
    stage();
    const steps = useDraft.getState().past.length;
    expect(screen.getByRole("status").textContent).toMatch(/^One thing doesn't fit/);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Move the weather widget" })); await new Promise((r) => requestAnimationFrame(r)); });
    expect(useDraft.getState().past.length).toBe(steps + 1);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Moved the weather widget clear of the clock. Everything fits on a 16:9 widescreen at 150%, 1280 × 720.");
    expect(document.activeElement).toBe(status);
    expect(within(document.querySelector("[data-screen-fit]")!).queryByRole("listitem")).toBeNull();
  });

  it("starts at today's 1280 × 720, and Your screen brings its own scaling", () => {
    vi.stubGlobal("screen", { width: 1536, height: 864 });
    vi.stubGlobal("devicePixelRatio", 1.25);
    stage();
    expect(screen.getByRole("figure").style.aspectRatio).toBe("");
    fireEvent.change(screen.getByRole("combobox", { name: "Screen" }), { target: { value: "yours" } });
    expect(screen.getByRole("combobox", { name: "Scaling" })).toHaveProperty("value", "1.25");
    expect(screen.getByRole("figure").style.aspectRatio).toBe("1536 / 864");
    vi.unstubAllGlobals();
  });

  it("the Studio keeps its 1280 × 720 canvas", () => {
    useScreenFit.setState({ shape: "21:9" });
    render(<Stage fit={false}><Preview t={useDraft.getState().draft} /></Stage>);
    expect(screen.queryByRole("combobox", { name: "Screen" })).toBeNull();
    expect(screen.getByRole("figure").style.aspectRatio).toBe("");
  });
});

describe("dragging a part in the preview", () => {
  it("turns a box on the screen into the frame for the part's own corner, and back the way the preview draws it", () => {
    const box = { x: 100, y: 50, w: 300, h: 160 }, s = SCREEN;
    for (const anchor of ["top-left", "top-right", "bottom-left", "bottom-right", "center", "top-center", "center-left"] as const) {
      const w = structuredClone(part(every(), "weather")) as never as { frame: Theme["components"][number]["frame"] };
      w.frame = { anchor, ...frameAt({ anchor, x: 0, y: 0, width: 300, height: 160 }, box, s), width: 300, height: 160 };
      expect(widgetRect(w as never, s), anchor).toEqual(box);
    }
    expect(keepOn({ x: -40, y: 700, w: 300, h: 160 }, s)).toEqual({ x: 0, y: 560, w: 300, h: 160 });
    expect(pinNearest({ anchor: "top-left", x: 0, y: 0, width: 300, height: 160 }, { x: 950, y: 520, w: 300, h: 160 }, s)).toEqual({ anchor: "bottom-right", x: -30, y: -40 });
    expect(pinNearest({ anchor: "top-left", x: 0, y: 0, width: 300, height: 160 }, { x: 490, y: 280, w: 300, h: 160 }, s)).toEqual({ anchor: "center", x: 0, y: 0 });
  });
});

describe("dragging under the preview", () => {
  beforeEach(() => {
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    useDraft.setState({ baseId: "cloud-nine", draft: roomy(), undo: null, parkedClock: null, past: [], future: [] });
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });
  const rect = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, width: w, height: h, x, y, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;

  it("a widget follows the pointer, lands pinned to its nearest corner, and the whole drag is one undo step", async () => {
    render(<Stage><Preview t={useDraft.getState().draft} /></Stage>);
    const fig = screen.getByRole("figure"), w = fig.querySelector<HTMLElement>('[data-id="weather"]')!;
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360)); // half size: 1 px of pointer is 2 px of screen
    vi.spyOn(w, "getBoundingClientRect").mockReturnValue(rect(16, 16, 150, 100)); // the widget at 32, 32, 300 × 200
    const steps = useDraft.getState().past.length;
    await act(async () => {
      fireEvent.pointerDown(w, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
      for (const x of [60, 200, 400]) { fireEvent.pointerMove(w, { clientX: x, clientY: 50 + (x - 50) / 2, pointerId: 1 }); await new Promise((r) => requestAnimationFrame(r)); }
      fireEvent.pointerUp(w, { clientX: 400, clientY: 225, pointerId: 1 });
    });
    // moved 350 × 175 px of pointer, 700 × 350 px of screen: from 32, 32 to 732, 382, whose middle is in the right and bottom thirds
    expect(part(useDraft.getState().draft, "weather").frame).toEqual({ anchor: "bottom-right", x: 732 + 300 - 1280, y: 382 + 200 - 720, width: 300, height: 200 });
    expect(useDraft.getState().past.length).toBe(steps + 1);
    expect(screen.getByRole("status").textContent).toMatch(/^Moved the weather widget\./);
  });

  it("a press that doesn't move changes nothing, and a widget can't be dragged off the screen", async () => {
    render(<Stage><Preview t={useDraft.getState().draft} /></Stage>);
    const fig = screen.getByRole("figure"), w = fig.querySelector<HTMLElement>('[data-id="weather"]')!, before = useDraft.getState().draft;
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    vi.spyOn(w, "getBoundingClientRect").mockReturnValue(rect(16, 16, 150, 100));
    fireEvent.pointerDown(w, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(w, { clientX: 52, clientY: 51, pointerId: 1 });
    fireEvent.pointerUp(w, { clientX: 52, clientY: 51, pointerId: 1 });
    expect(useDraft.getState().draft).toBe(before);
    await act(async () => {
      fireEvent.pointerDown(w, { button: 0, clientX: 50, clientY: 50, pointerId: 1 });
      fireEvent.pointerMove(w, { clientX: -900, clientY: -900, pointerId: 1 });
      fireEvent.pointerUp(w, { clientX: -900, clientY: -900, pointerId: 1 });
    });
    expect(part(useDraft.getState().draft, "weather").frame).toMatchObject({ anchor: "top-left", x: 0, y: 0 });
  });

  it("the dock goes to the edge it's dropped near", async () => {
    render(<Stage><Preview t={useDraft.getState().draft} /></Stage>);
    const fig = screen.getByRole("figure"), dock = fig.querySelector<HTMLElement>('[data-part="dock"]')!;
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(260, 310, 120, 36));
    await act(async () => {
      fireEvent.pointerDown(dock, { button: 0, clientX: 320, clientY: 328, pointerId: 1 });
      fireEvent.pointerMove(dock, { clientX: 40, clientY: 180, pointerId: 1 });
      fireEvent.pointerUp(dock, { clientX: 40, clientY: 180, pointerId: 1 });
    });
    expect(part(useDraft.getState().draft, "dock").frame.anchor).toBe("center-left");
    expect(screen.getByRole("status").textContent).toMatch(/^Moved the dock to the left\./);
  });
});
