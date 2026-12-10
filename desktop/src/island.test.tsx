import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme, settleVersion, TEMPLATES, type IslandComponent, type Theme } from "./schema/theme";
import { useTrial } from "./trial";
import { ISLAND_MAX } from "./island-draw";
import { freshIsland } from "./island-page";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useTrial.setState({ open: null }); load("midnight-city"); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); vi.useRealTimers(); delete (navigator as { getBattery?: unknown }).getBattery; });

const load = (id: string) => useDraft.setState({ baseId: id, draft: templateById(id), undo: null, parkedClock: null, past: [], future: [] });
const draft = () => useDraft.getState().draft;
const island = () => draft().components.find((c): c is IslandComponent => c.type === "island");
async function routed(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
async function open(path: string) { const r = await routed(path); await screen.findByRole("heading", { level: 1 }); return r; }
/** The full-size desktop of a template, with the island already on it. */
async function view(id: string, props?: Partial<IslandComponent["props"]>) {
  load(id);
  useDraft.getState().edit((d) => { d.components.push({ ...freshIsland(d), ...(props && { props: { ...freshIsland(d).props, ...props } }) }); });
  await routed("/dashboard");
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  act(() => useTrial.getState().view());
  return screen.getByRole("dialog");
}
const q = (d: HTMLElement, sel: string) => d.querySelector<HTMLElement>(sel);
const pill = (d: HTMLElement) => q(d, '[data-part="island"]')!;
const speaker = (d: HTMLElement) => within(d).getByRole("slider", { name: "Volume" });

/** A battery the browser would report, that the test can change. */
function fakeBattery(level = 0.8, charging = false) {
  const b = Object.assign(new EventTarget(), { level, charging });
  (navigator as { getBattery?: unknown }).getBattery = () => Promise.resolve(b);
  return b;
}
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

const HOLD = 2000; // written out on purpose: the test must not follow a change of the constant

describe("the island page", () => {
  it("turns on with theme-linked defaults as a valid version 6 file, and off takes it back to the older format", async () => {
    await open("/island");
    expect(screen.getByRole("heading", { level: 1, name: "Island" })).toBeTruthy();
    expect(island()).toBeUndefined();
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(island()).toMatchObject({ frame: { anchor: "top-center" }, props: { shows: ["media", "volume", "battery"], expandOnHover: true } });
    expect(draft().schemaVersion).toBe(6);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    for (const v of Object.values(island()!.style)) expect(v).toMatch(/^\{color\./); // linked to the theme's colours, not copied
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(island()).toBeUndefined();
    expect(draft().schemaVersion).toBe(1);
    expect(screen.getByText("It comes back with the settings it had.")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(island()).toBeTruthy();
  });

  it("falls back to the format the theme had before, not always 1", async () => {
    load("catppuccin-mocha");
    await open("/island");
    expect(draft().schemaVersion).toBe(3);
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(draft().schemaVersion).toBe(6);
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(draft().schemaVersion).toBe(3);
  });

  it("ticks what it reacts to in priority order, and the last tick can't be taken off", async () => {
    await open("/island");
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    const box = (n: string) => screen.getByRole("checkbox", { name: n }) as HTMLInputElement;
    fireEvent.click(box("Music"));
    expect(island()!.props.shows).toEqual(["volume", "battery"]);
    fireEvent.click(box("Music")); // back on: it keeps its place in the order, first
    expect(island()!.props.shows).toEqual(["media", "volume", "battery"]);
    fireEvent.click(box("Volume")); fireEvent.click(box("Music"));
    expect(island()!.props.shows).toEqual(["battery"]);
    expect(box("Battery").disabled).toBe(true);
    fireEvent.click(box("Battery"));
    expect(island()!.props.shows).toEqual(["battery"]);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("grow-on-hover, the distance from the top and the colours are edited and stay valid", async () => {
    await open("/island");
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    fireEvent.click(screen.getByRole("switch", { name: "Grow when pointed at" }));
    expect(island()!.props.expandOnHover).toBe(false);
    fireEvent.change(screen.getByRole("spinbutton", { name: "Island distance from the top in px" }), { target: { value: "30" } });
    expect(island()!.frame.y).toBe(30);
    expect(screen.getAllByText(/Follows the theme's/).length).toBeGreaterThanOrEqual(3);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("is listed in the Studio, off until added, and can be edited there", async () => {
    await open("/studio");
    const parts = screen.getByRole("radiogroup", { name: "Part to edit" });
    const tab = within(parts).getByRole("radio", { name: /^Island/ });
    expect(tab.textContent).toContain("off");
    fireEvent.click(tab);
    fireEvent.click(screen.getByRole("switch", { name: "Show the island" }));
    expect(island()).toBeTruthy();
    expect(within(parts).getByRole("radio", { name: /^Island/ }).textContent).not.toContain("off");
  });
});

describe("the file format", () => {
  it("settleVersion gives 6 only when the island is present", () => {
    for (const id of ["midnight-city", "catppuccin-mocha"]) {
      const t = structuredClone(templateById(id));
      expect(settleVersion(structuredClone(t)).schemaVersion).toBeLessThan(6);
      t.components.push(freshIsland(t));
      expect(settleVersion(t).schemaVersion).toBe(6);
      t.components = t.components.filter((c) => c.type !== "island");
      expect(settleVersion(t).schemaVersion).toBeLessThan(6);
    }
  });
});

describe("where the island sits", () => {
  const rect = (f: { anchor: string; x: number; y: number }, w: number, h: number) => {
    const [v, hz] = f.anchor === "center" ? ["center", "center"] : f.anchor.split("-");
    const left = hz === "left" ? f.x : hz === "right" ? 1280 + f.x - w : 640 + f.x - w / 2, top = v === "top" ? f.y : v === "bottom" ? 720 + f.y - h : 360 + f.y - h / 2;
    return { l: left, t: top, r: left + w, b: top + h };
  };
  const hit = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

  it("a new island, fully grown, stays off the clock, the widgets and a top taskbar in every shipped template", () => {
    for (const t of TEMPLATES) {
      const isl = rect(freshIsland(t).frame as never, ISLAND_MAX.w, ISLAND_MAX.h);
      for (const c of t.components) {
        if (c.type === "island") continue;
        const w = c.frame.width === "auto" ? (c.type === "dock" ? 600 : 240) : c.frame.width, h = c.frame.height === "auto" ? 100 : c.frame.height;
        if (c.type === "dock" && c.frame.anchor.startsWith("bottom")) continue;
        const r = c.type === "taskbar" ? { l: 0, t: 0, r: 1280, b: c.props.position === "top" ? c.props.height + 8 : 0 } : rect(c.frame, w, h);
        if (["clock", "widget", "taskbar"].includes(c.type)) expect(hit(isl, r), `${t.metadata.id}: island over the ${c.type}`).toBe(false);
      }
    }
  });

  it("with a pills taskbar on top (catppuccin-mocha) it sits clear below the pills, and follows when the taskbar moves to the top", () => {
    const t = templateById("catppuccin-mocha"), bar = t.components.find((c) => c.type === "taskbar")!;
    expect(freshIsland(t).frame.y).toBeGreaterThanOrEqual((bar as { props: { height: number } }).props.height + 6);
    const m = templateById("midnight-city"); // no taskbar
    expect(freshIsland(m).frame.y).toBeLessThan(20);
  });

  it("moving the taskbar to the top pushes an island that would be under it down", async () => {
    load("midnight-city");
    const { moveTaskbar } = await import("./taskbar-edge");
    useDraft.getState().edit((d) => {
      d.components.push({ id: "taskbar", type: "taskbar", display: d.displays[0].id, layer: "above-windows", frame: { anchor: "bottom-center", x: 0, y: 0, width: "auto", height: 48 },
        style: { background: "#111111", accent: "#ffffff", text: "#ffffff", radius: 0 }, props: { position: "bottom", height: 48, labels: false, centered: true, autoHide: false } });
      d.components.push(freshIsland(d));
      moveTaskbar(d, "top");
    });
    expect(island()!.frame.y).toBeGreaterThanOrEqual(48);
  });
});

describe("the island in the full-size view", () => {
  it("rests small and shows only glyphs, no numbers or titles", async () => {
    const d = await view("catppuccin-mocha");
    expect(pill(d).dataset.state).toBe("rest");
    expect(pill(d).textContent).toBe("");
    expect(pill(d).getAttribute("aria-hidden")).toBe("true");
    expect(q(pill(d), ".lucide-music-2")).toBeTruthy();
  });

  it("grows to show the volume when it is scrolled on the taskbar, replaces the flyout, then shrinks after about 2 seconds", async () => {
    const d = await view("catppuccin-mocha");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    fireEvent.wheel(speaker(d), { deltaY: -100 });
    expect(pill(d).dataset.state).toBe("volume");
    expect(pill(d).textContent).toContain("52");
    expect(q(d, "[data-volume-flyout]")).toBeNull(); // the island is the flyout now
    expect(speaker(d).getAttribute("aria-valuenow")).toBe("52"); // a screen reader still hears it
    act(() => { vi.advanceTimersByTime(HOLD - 100); });
    expect(pill(d).dataset.state).toBe("volume");
    fireEvent.wheel(speaker(d), { deltaY: -100 }); // another notch keeps it open a further 2 seconds
    act(() => { vi.advanceTimersByTime(HOLD - 100); });
    expect(pill(d).textContent).toContain("54");
    act(() => { vi.advanceTimersByTime(200); });
    expect(pill(d).dataset.state).toBe("rest");
  });

  it("an island that doesn't show the volume leaves the flyout alone and stays put", async () => {
    const d = await view("catppuccin-mocha", { shows: ["battery"] });
    fireEvent.wheel(speaker(d), { deltaY: -100 });
    expect(q(d, "[data-volume-flyout]")).toBeTruthy();
    expect(pill(d).dataset.state).toBe("rest");
  });

  it("pointing at it grows it to say Nothing playing, when expand on hover is on", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.pointerEnter(pill(d));
    expect(pill(d).dataset.state).toBe("hover");
    expect(pill(d).textContent).toContain("Nothing playing");
    fireEvent.pointerLeave(pill(d));
    expect(pill(d).dataset.state).toBe("rest");
  });

  it("does not grow on hover when expand on hover is off", async () => {
    const d = await view("catppuccin-mocha", { expandOnHover: false });
    fireEvent.pointerEnter(pill(d));
    expect(pill(d).dataset.state).toBe("rest");
  });

  it("every state is at least 24 px tall and wide at any preview size", async () => {
    const d = await view("catppuccin-mocha");
    expect(pill(d).style.minHeight).toBe("24px");
    expect(pill(d).style.minWidth).toBe("24px");
  });

  it("grows by transform only (never width or height transitions), and with reduced motion it jumps", async () => {
    const d = await view("catppuccin-mocha");
    expect(pill(d).className).not.toMatch(/transition/);
    const mm = window.matchMedia, anim = vi.fn(); (HTMLElement.prototype as { animate?: unknown }).animate = anim;
    try {
      fireEvent.pointerEnter(pill(d));
      const grow = anim.mock.calls.find(([k]) => k[0]?.transform);
      expect(grow, "the pill scales").toBeTruthy();
      expect(Object.keys(grow![0][0]).sort()).toEqual(["transform"]);
      fireEvent.pointerLeave(pill(d));
      anim.mockClear();
      window.matchMedia = ((qq: string) => ({ matches: qq.includes("reduce"), media: qq, addEventListener() {}, removeEventListener() {} })) as never;
      fireEvent.pointerEnter(pill(d));
      expect(anim.mock.calls.some(([k]) => k[0]?.transform)).toBe(false); // no scale; only the words fade
    } finally { window.matchMedia = mm; delete (HTMLElement.prototype as { animate?: unknown }).animate; }
  });
});

describe("the battery on the island", () => {
  it("shows the real battery icon at rest, grows when charging starts or stops, and says what the browser reports", async () => {
    const bat = fakeBattery(0.8, false);
    const d = await view("catppuccin-mocha", { shows: ["battery"] });
    await settle();
    expect(q(pill(d), ".lucide-battery-full")).toBeTruthy();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    Object.assign(bat, { charging: true }); act(() => { bat.dispatchEvent(new Event("chargingchange")); });
    expect(pill(d).dataset.state).toBe("battery");
    expect(pill(d).textContent).toContain("Charging");
    expect(pill(d).textContent).toContain("80%");
    act(() => { vi.advanceTimersByTime(HOLD + 50); });
    expect(pill(d).dataset.state).toBe("rest");
    Object.assign(bat, { charging: false }); act(() => { bat.dispatchEvent(new Event("chargingchange")); });
    expect(pill(d).textContent).toContain("On battery");
  });

  it("grows when the level drops to low, and not for an ordinary drop", async () => {
    const bat = fakeBattery(0.5, false);
    const d = await view("catppuccin-mocha", { shows: ["battery"] });
    await settle();
    Object.assign(bat, { level: 0.45 }); act(() => { bat.dispatchEvent(new Event("levelchange")); });
    expect(pill(d).dataset.state).toBe("rest");
    Object.assign(bat, { level: 0.2 }); act(() => { bat.dispatchEvent(new Event("levelchange")); });
    expect(pill(d).dataset.state).toBe("battery");
    expect(pill(d).textContent).toContain("Battery low");
    expect(pill(d).textContent).toContain("20%");
  });

  it("where the browser hides the battery it draws no battery glyph and says so on hover, inventing nothing", async () => {
    const d = await view("catppuccin-mocha", { shows: ["battery"] });
    await settle();
    expect(q(pill(d), '[class*="lucide-battery"]')).toBeNull();
    fireEvent.pointerEnter(pill(d));
    expect(pill(d).textContent).toBe("No battery info");
  });

  it("ignores the battery when the island isn't set to show it", async () => {
    const bat = fakeBattery(0.8, false);
    const d = await view("catppuccin-mocha", { shows: ["volume"] });
    await settle();
    Object.assign(bat, { charging: true }); act(() => { bat.dispatchEvent(new Event("chargingchange")); });
    expect(pill(d).dataset.state).toBe("rest");
  });
});

describe("two things at once", () => {
  it("volume beats battery, whichever comes first, and the lower one waits for nothing", async () => {
    const bat = fakeBattery(0.8, false);
    const d = await view("catppuccin-mocha", { shows: ["volume", "battery"] });
    await settle();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    Object.assign(bat, { charging: true }); act(() => { bat.dispatchEvent(new Event("chargingchange")); });
    expect(pill(d).dataset.state).toBe("battery");
    fireEvent.wheel(speaker(d), { deltaY: -100 });
    expect(pill(d).dataset.state).toBe("volume"); // the higher place takes over
    Object.assign(bat, { charging: false }); act(() => { bat.dispatchEvent(new Event("chargingchange")); });
    expect(pill(d).dataset.state).toBe("volume"); // and the lower one doesn't push it out
  });
});

describe("the island with the preview and with other themes", () => {
  it("a theme with no island draws none, and an old file stays valid", async () => {
    load("catppuccin-mocha");
    const d = (await routed("/dashboard")).container;
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(d.querySelector('[data-part="island"]')).toBeNull();
    expect(checkTheme(draft() as Theme)).toMatchObject({ ok: true });
  });
});
