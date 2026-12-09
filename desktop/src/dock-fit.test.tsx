import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { clockOf, dockOf, moveDock, Preview } from "./customize";
import { dockIcons, dockRect, ratio } from "./dock-fit";
import { px } from "./frame";
import { describe as words } from "./change-words";
import { checkTheme, type Theme } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const withApps = (t: Theme, n: number) => { const d = structuredClone(t); dockOf(d).props.pinned = Array.from({ length: n }, (_, i) => ({ name: `App ${i}`, path: `C:\\Apps\\app${i}.exe` })); return d; };
const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("a dock on the side", () => {
  it("shrinks its icons to fit the screen's height, above a taskbar too, and keeps the theme's size", () => {
    const t = withApps(templateById("midnight-city"), 24);
    moveDock(t, "left");
    dockOf(t).props.iconSize = 80;
    const r = dockRect(t);
    expect(r.y).toBeGreaterThanOrEqual(16);
    expect(r.y + r.h).toBeLessThanOrEqual(720 - 16);
    expect(dockOf(t).props.iconSize).toBe(80); // only the drawing shrinks
    expect(checkTheme(t).ok).toBe(true);

    const bottom = withApps(templateById("midnight-city"), 24);
    expect(dockIcons(bottom).icon).toBe(48); // a bottom dock keeps its size
    const few = structuredClone(templateById("midnight-city"));
    moveDock(few, "left"); dockOf(few).props.iconSize = 80;
    expect(dockIcons(few).icon).toBe(80); // five slots at 80 px fit as they are
  });

  it("draws its tiles at the size that fits", () => {
    const t = withApps(templateById("midnight-city"), 24);
    moveDock(t, "right"); dockOf(t).props.iconSize = 80;
    render(<Preview t={t} />);
    const tile = document.querySelector<HTMLElement>('[data-part="dock"] > span[title="App 0"]')!;
    expect(tile.style.width).toBe(px(dockIcons(t).icon));
    expect(dockIcons(t).icon).toBeLessThan(80);
  });

  it("on the right, sends a clock on the right to the left so the two never meet, and says so", () => {
    const a = withApps(templateById("midnight-city"), 24); // clock at the top right
    const b = structuredClone(a);
    moveDock(b, "right");
    expect(clockOf(b)!.frame).toMatchObject({ anchor: "top-left", x: 32, y: 32 });
    const c = clockOf(b)!.frame;
    expect(overlap(dockRect(b), { x: c.x, y: c.y, w: c.width as number, h: c.height as number })).toBe(false);
    expect(words(a, b)).toBe("Dock moved to the right, clock to the left");

    const left = structuredClone(a);
    moveDock(left, "left"); // nothing in the way: the clock stays
    expect(clockOf(left)!.frame.anchor).toBe("top-right");
  });
});

describe("a side dock and the rest of the screen", () => {
  const withBar = (t: Theme, position: "top" | "bottom") => { t.components.push({ type: "taskbar", props: { position, height: 48, labels: false, centered: true, autoHide: false } } as never); return t; };
  it.each(["bottom", "top"] as const)("stays 16 px clear of a %s taskbar, moving off its way", (position) => {
    const t = withBar(withApps(templateById("midnight-city"), 24), position);
    moveDock(t, "left"); dockOf(t).props.iconSize = 80;
    const r = dockRect(t);
    if (position === "bottom") { expect(r.y).toBeGreaterThanOrEqual(16); expect(r.y + r.h).toBeLessThanOrEqual(720 - 48 - 16); }
    else { expect(r.y).toBeGreaterThanOrEqual(48 + 16); expect(r.y + r.h).toBeLessThanOrEqual(720 - 16); }
  });

  it("stays on the screen when the theme moves it up or down", () => {
    const t = withApps(templateById("midnight-city"), 24);
    moveDock(t, "right"); dockOf(t).props.iconSize = 80; dockOf(t).frame.y = 200;
    const r = dockRect(t);
    expect(r.y).toBeGreaterThanOrEqual(16);
    expect(r.y + r.h).toBeLessThanOrEqual(720 - 16);
  });

  it("is drawn where the check measures it", () => {
    const t = withApps(templateById("midnight-city"), 24);
    moveDock(t, "right"); dockOf(t).props.iconSize = 80; dockOf(t).frame.y = 200;
    render(<Preview t={t} />);
    const r = dockRect(t), top = r.y + r.h / 2 - 360; // the drawing centres the dock on 50% + this many px
    expect(document.querySelector<HTMLElement>('[data-part="dock"]')!.style.top).toBe(`calc(50% + ${px(top)})`);
  });

  it("leaves a clock alone when the dock is already on the right", () => {
    const t = structuredClone(templateById("midnight-city"));
    moveDock(t, "right");
    clockOf(t)!.frame = { ...clockOf(t)!.frame, anchor: "top-right", x: -32 }; // put back on the right by hand
    moveDock(t, "right");
    expect(clockOf(t)!.frame.anchor).toBe("top-right");
  });
});

describe("the assistant", () => {
  it("says when the clock moved to make room", async () => {
    const { answer } = await import("./assistant");
    expect(answer("dock on the right").say).toContain("The dock is on the right now, and the clock moved to the left to make room.");
    expect(answer("dock on the left").say).toContain("The dock is on the left now."); // the clock stays where it is
  });
});

describe("the Position choice", () => {
  it.each([["/studio", "Studio"], ["/customize", "Quick edit"]])("on %s moves the clock out of a right-hand dock's way", async (path, title) => {
    const { routes } = await import("./App");
    const { fireEvent } = await import("@testing-library/react");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
    await screen.findByRole("heading", { level: 1, name: title });
    fireEvent.click(screen.getByRole("radio", { name: "Right" }));
    expect(clockOf(useDraft.getState().draft)!.frame.anchor).toBe("top-left");
  });
});

describe("the dock check against the real wallpaper", () => {
  it("works out contrast the WCAG way", () => {
    expect(ratio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(ratio([255, 255, 255], [255, 255, 255])).toBe(1);
  });

  it("measures the icons against the wallpaper really behind the dock, names the number, and passes again once they stand out", async () => {
    let under = [0, 0, 0]; // what the wallpaper looks like behind the dock
    const ctx = { fillRect() {}, drawImage() {}, createPattern: () => null, set fillStyle(_: string) {},
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : under[i % 4])) }) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((_: string, o?: { willReadFrequently?: boolean }) => (o?.willReadFrequently ? ctx : null)) as never); // only the dock check's canvas
    act(() => useDraft.getState().edit((d) => {
      d.assets[0].sha256 = "0".repeat(64); // a picture that isn't on this computer: nothing to load, the canvas above stands in for it
      d.designTokens.color.accent = "#747474"; // a mid grey: clear on a dark picture, faint on a bright one
    }));
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    expect(await screen.findByText("Passes the theme check")).toBeTruthy();

    under = [255, 255, 255]; // the same icons over a bright picture
    act(() => useDraft.getState().edit((d) => { d.displays[0].wallpaper.fit = "contain"; }));
    expect(await screen.findByText("Dock icons 2.2:1, they need 3:1")).toBeTruthy();
    expect(screen.queryByText("Passes the theme check")).toBeNull();

    act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ffd36e"; }));
    expect(await screen.findByText("Passes the theme check")).toBeTruthy();
  });

  it("drops an old number when the new wallpaper can't be read, instead of showing it for the new theme", async () => {
    let readable = true;
    const ctx = { fillRect() {}, drawImage() {}, createPattern: () => null, set fillStyle(_: string) {},
      getImageData: (_x: number, _y: number, w: number, h: number) => { if (!readable) throw new DOMException("tainted", "SecurityError"); return { data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : 255)) }; } };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((_: string, o?: { willReadFrequently?: boolean }) => (o?.willReadFrequently ? ctx : null)) as never);
    act(() => useDraft.getState().edit((d) => { d.assets[0].sha256 = "0".repeat(64); d.designTokens.color.accent = "#747474"; }));
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    expect(await screen.findByText(/^Dock icons 2\.\d:1/)).toBeTruthy();
    readable = false; // a picture from another site
    act(() => useDraft.getState().edit((d) => { d.displays[0].wallpaper.fit = "contain"; }));
    expect(await screen.findByText("Passes the theme check")).toBeTruthy(); // nothing measured, nothing claimed
  });
});
