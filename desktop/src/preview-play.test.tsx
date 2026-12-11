import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useTrial.setState({ open: null }); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); });

/** The full-size desktop of a template: View full size, or the 15-second trial. */
async function view(id: string, trial = false) {
  useDraft.setState({ baseId: id, draft: templateById(id), undo: null, parkedClock: null, past: [], future: [] });
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  act(() => (trial ? useTrial.getState().start(templateById(id).metadata.name, () => {}) : useTrial.getState().view()));
  return screen.getByRole("dialog");
}
const q = (d: HTMLElement, sel: string) => d.querySelector<HTMLElement>(sel);
const b = (d: HTMLElement, name: string) => within(d).getByRole("button", { name });
const frames = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));

describe("the full-size preview works like a desktop", () => {
  it("Start and Quick settings are named buttons that open their panels and say so, and a second press or the desktop puts them away", async () => {
    const d = await view("catppuccin-mocha");
    const start = b(d, "Start");
    expect(start.tagName).toBe("BUTTON");
    expect(start.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(start);
    expect(q(d, '[data-part="start"]')).toBeTruthy();
    expect(b(d, "Start").getAttribute("aria-expanded")).toBe("true");
    expect(within(d).queryByRole("button", { name: "Open an app" })).toBeNull(); // under the panel: not pressable
    fireEvent.click(q(d, '[data-part="start"]')!); // a click inside what's open keeps it open
    expect(q(d, '[data-part="start"]')).toBeTruthy();
    fireEvent.click(b(d, "Start"));
    expect(q(d, '[data-part="start"]')).toBeNull();
    fireEvent.click(b(d, "Quick settings"));
    expect(q(d, '[data-part="tray"]')).toBeTruthy();
    fireEvent.click(q(d, "figure")!); // the desktop itself puts it away
    expect(q(d, '[data-part="tray"]')).toBeNull();
    expect(d.textContent).toContain("Click an app, Start or Quick settings to try them. Alt + Space opens the launcher.");
  });

  it("Escape puts away what's open and gives focus back to the button that opened it, then closes the view on the next press", async () => {
    const d = await view("catppuccin-mocha");
    const tray = b(d, "Quick settings");
    tray.focus(); fireEvent.click(tray);
    expect(q(d, '[data-part="tray"]')).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await frames();
    expect(q(d, '[data-part="tray"]')).toBeNull();
    expect(document.activeElement).toBe(b(d, "Quick settings"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the theme's launcher keys open the launcher, and no other combination does", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true, ctrlKey: true });
    expect(q(d, '[data-part="launcher"]')).toBeNull();
    fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true });
    expect(q(d, '[data-part="launcher"]')).toBeTruthy();
    fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true });
    expect(q(d, '[data-part="launcher"]')).toBeNull();
  });

  it("a dock app opens a window even in a theme that doesn't style windows, and Close window shuts it with focus back on the app", async () => {
    const d = await view("midnight-city");
    expect(within(d).queryByRole("button", { name: "Start" })).toBeNull(); // no taskbar here: nothing to press
    const app = b(d, "Dock icon 1");
    expect(app.getAttribute("aria-expanded")).toBe("false");
    app.focus(); fireEvent.click(app);
    expect(q(d, '[data-part="window"]')).toBeTruthy();
    expect(b(d, "Dock icon 1").getAttribute("aria-expanded")).toBe("true"); // the icon that opened it says so
    expect(b(d, "Dock icon 2").getAttribute("aria-expanded")).toBe("false");
    expect(useDraft.getState().draft.windows).toBeUndefined(); // drawn for the moment, never saved into the theme
    fireEvent.click(b(d, "Close window"));
    await frames();
    expect(q(d, '[data-part="window"]')).toBeNull();
    expect(document.activeElement).toBe(b(d, "Dock icon 1"));
    expect(b(d, "Dock icon 1").getAttribute("aria-expanded")).toBe("false");
    expect(d.textContent).toContain("Click an app to try it.");
  });

  it("an app on the taskbar opens a window too", async () => {
    const d = await view("catppuccin-mocha");
    expect(b(d, "Open an app").getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(b(d, "Open an app"));
    expect(q(d, '[data-part="window"]')).toBeTruthy();
    expect(b(d, "Open an app").getAttribute("aria-expanded")).toBe("true");
    // Start sits inside the apps pill: its button must be the one on top, so a click on Start reaches Start
    const all = [...d.querySelectorAll("button[aria-label]")].map((e) => e.getAttribute("aria-label"));
    expect(all.indexOf("Start")).toBeGreaterThan(all.indexOf("Open an app"));
  });

  it("the 15-second countdown waits while a panel is open and runs again once it's put away", async () => {
    const d = await view("catppuccin-mocha", true);
    const o = () => useTrial.getState().open as { paused: number | null };
    expect(o().paused).toBeNull();
    fireEvent.click(b(d, "Start"));
    expect(o().paused).not.toBeNull();
    expect(d.textContent).toContain("Paused while it's open.");
    fireEvent.click(b(d, "Start"));
    expect(o().paused).toBeNull();
  });

  it("closing a panel while the pointer rests on the bar keeps the countdown held", async () => {
    const d = await view("catppuccin-mocha", true);
    const o = () => useTrial.getState().open as { paused: number | null };
    fireEvent.click(b(d, "Start"));
    const holder = q(d, ".trial-bar")!;
    fireEvent.pointerEnter(holder);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(q(d, '[data-part="start"]')).toBeNull();
    expect(o().paused).not.toBeNull(); // still reading the bar
    fireEvent.pointerLeave(holder);
    expect(o().paused).toBeNull();
  });

  it("holding the launcher keys doesn't flicker the launcher", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true });
    fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true, repeat: true });
    expect(q(d, '[data-part="launcher"]')).toBeTruthy();
  });
});

describe("the volume icon answers a scroll, as on Windows", () => {
  const level = (d: HTMLElement) => within(d).getByRole("slider", { name: "Volume" });

  it("scrolling or the arrow keys change it in steps of 2, from 0 to 100, and the flyout and a screen reader say the level", async () => {
    const d = await view("catppuccin-mocha");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); // only now: finding the page waits on real timers
    try {
      const v = level(d);
      expect(v.getAttribute("aria-valuenow")).toBe("50");
      expect(q(d, "[data-volume-flyout]")).toBeNull(); // nothing shows until it changes
      fireEvent.wheel(v, { deltaY: -100 });
      expect(v.getAttribute("aria-valuenow")).toBe("52");
      expect(q(d, "[data-volume-flyout]")!.textContent).toContain("52");
      fireEvent.keyDown(v, { key: "ArrowDown" });
      fireEvent.keyDown(v, { key: "ArrowDown" });
      expect(v.getAttribute("aria-valuenow")).toBe("48");
      fireEvent.keyDown(v, { key: "End" });
      fireEvent.wheel(v, { deltaY: -100 });
      expect(v.getAttribute("aria-valuenow")).toBe("100");
      fireEvent.keyDown(v, { key: "Home" });
      fireEvent.keyDown(v, { key: "ArrowLeft" });
      expect(v.getAttribute("aria-valuenow")).toBe("0");
      expect(v.getAttribute("aria-valuetext")).toBe("Muted");
      act(() => { vi.advanceTimersByTime(2000); });
      expect(q(d, "[data-volume-flyout]")).toBeNull(); // it goes away by itself
      expect(v.getAttribute("aria-description") ?? "").toContain("Preview only");
    } finally { vi.useRealTimers(); }
  });

  it("touchpad scrolls add up to a notch, Firefox's line scrolls count, a turn the other way starts fresh, and the other keys work", async () => {
    const d = await view("catppuccin-mocha"), v = level(d), now = () => v.getAttribute("aria-valuenow");
    for (let i = 0; i < 9; i++) fireEvent.wheel(v, { deltaY: -10 });
    expect(now()).toBe("50"); // 90 of 100: not a notch yet
    fireEvent.wheel(v, { deltaY: -10 });
    expect(now()).toBe("52");
    fireEvent.wheel(v, { deltaY: -60 });
    fireEvent.wheel(v, { deltaY: 60 }); // the other way: the 60 up is dropped, so this 60 down starts a fresh notch
    fireEvent.wheel(v, { deltaY: 40 });
    expect(now()).toBe("50");
    fireEvent.wheel(v, { deltaY: 3, deltaMode: 1 }); // one Firefox notch down, 3 lines, with nothing left over: one step
    expect(now()).toBe("48");
    fireEvent.keyDown(v, { key: "ArrowUp" }); fireEvent.keyDown(v, { key: "ArrowRight" }); fireEvent.keyDown(v, { key: "PageUp" });
    expect(now()).toBe("62");
    fireEvent.keyDown(v, { key: "PageDown" });
    expect(now()).toBe("52");
    expect(v.getAttribute("aria-valuetext")).toBe("52%");
    fireEvent.keyDown(v, { key: "ArrowLeft", altKey: true }); // the browser's Back: left alone
    expect(now()).toBe("52");
  });

  it("Enter on it opens Quick settings, and Escape gives focus back to it", async () => {
    const d = await view("catppuccin-mocha"), v = level(d);
    v.focus();
    fireEvent.keyDown(v, { key: "Enter" });
    expect(q(d, '[data-part="tray"]')).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(q(d, '[data-part="tray"]')).toBeNull();
    await frames();
    expect(document.activeElement).toBe(level(d));
  });

  it("a click on it opens Quick settings, like the icon on Windows", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.click(level(d));
    expect(q(d, '[data-part="tray"]')).toBeTruthy();
  });

  it("works on a plain bar at the top too, and the flyout opens below it", async () => {
    const t = structuredClone(templateById("catppuccin-mocha"));
    const bar = t.components.find((c) => c.type === "taskbar")!;
    if (bar.type === "taskbar") { bar.props.look = "bar"; bar.props.position = "top"; }
    useDraft.setState({ baseId: "catppuccin-mocha", draft: t, undo: null, parkedClock: null, past: [], future: [] });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    act(() => useTrial.getState().view());
    const d = screen.getByRole("dialog"), v = level(d);
    fireEvent.wheel(v, { deltaY: 100 });
    expect(v.getAttribute("aria-valuenow")).toBe("48");
    expect(q(d, "[data-volume-flyout]")!.style.transform).toBe(""); // below the bar, not lifted above it
  });

  it("a taskbar without the volume icon has no volume control", async () => {
    const t = structuredClone(templateById("catppuccin-mocha"));
    const tray = t.components.find((c) => c.type === "tray")!;
    if (tray.type === "tray") tray.props.toggles = ["wifi", "battery"];
    useDraft.setState({ baseId: "catppuccin-mocha", draft: t, undo: null, parkedClock: null, past: [], future: [] });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    act(() => useTrial.getState().view());
    expect(within(screen.getByRole("dialog")).queryByRole("slider", { name: "Volume" })).toBeNull();
  });
});

describe("the bar of the trial and View full size", () => {
  it("sits below a taskbar at the top, so it never covers Start or the apps, and stays at the top otherwise", async () => {
    const real = Element.prototype.getBoundingClientRect;
    const rect = (top: number, h: number) => ({ x: 0, y: top, left: 0, top, width: 1280, height: h, right: 1280, bottom: top + h, toJSON() {} }) as DOMRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      return this.matches('[data-part="taskbar"]') ? rect(6, 40) : this.matches("[data-stage]") ? rect(0, 720) : real.call(this);
    };
    try {
      const d = await view("catppuccin-mocha"); // its taskbar is at the top
      expect(q(d, ".trial-bar")!.style.top).toBe("54px"); // 6 + 40 + 8
      fireEvent.click(b(d, "Quick settings")); // it opens right under the taskbar: the bar goes to the bottom, over the dock nobody can press now
      expect(q(d, ".trial-bar")!.style.bottom).toBe("16px");
      fireEvent.click(q(d, "figure")!);
      expect(q(d, ".trial-bar")!.style.top).toBe("54px");
      act(() => useTrial.getState().close());
      cleanup();
      const t = structuredClone(templateById("catppuccin-mocha"));
      const bar = t.components.find((c) => c.type === "taskbar")!;
      if (bar.type === "taskbar") bar.props.position = "bottom";
      Element.prototype.getBoundingClientRect = function (this: Element) {
        return this.matches('[data-part="taskbar"]') ? rect(674, 40) : this.matches("[data-stage]") ? rect(0, 720) : real.call(this);
      };
      useDraft.setState({ baseId: "catppuccin-mocha", draft: t, undo: null, parkedClock: null, past: [], future: [] });
      const { createMemoryRouter, RouterProvider } = await import("react-router");
      const { routes } = await import("./App");
      render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
      await screen.findByRole("heading", { level: 1, name: "Dashboard" });
      act(() => useTrial.getState().view());
      expect(q(screen.getByRole("dialog"), ".trial-bar")!.style.top).toBe(""); // its usual place, 16 px from the top
    } finally { Element.prototype.getBoundingClientRect = real; }
  });
});

describe("Quick settings buttons turn on and off in the full-size view", () => {
  async function viewOf(edit: (t: ReturnType<typeof templateById>) => void) {
    const t = structuredClone(templateById("catppuccin-mocha"));
    edit(t);
    useDraft.setState({ baseId: "catppuccin-mocha", draft: t, undo: null, parkedClock: null, past: [], future: [] });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    act(() => useTrial.getState().view());
    return screen.getByRole("dialog");
  }
  const tile = (d: HTMLElement, k: string) => q(d, `[data-part="tray"] [data-switch="${k}"]`)!;

  it("they start as on a fresh Windows, say whether they're on, and Night light warms the desktop", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.click(b(d, "Quick settings"));
    const night = within(d).getByRole("button", { name: "Night light" });
    expect(within(d).getByRole("button", { name: "Wi-Fi" }).getAttribute("aria-pressed")).toBe("true");
    expect(night.getAttribute("aria-pressed")).toBe("false");
    expect(tile(d, "night-light").hasAttribute("data-on")).toBe(false);
    expect(q(d, "[data-night-light]")).toBeNull();
    fireEvent.click(night);
    expect(within(d).getByRole("button", { name: "Night light" }).getAttribute("aria-pressed")).toBe("true");
    expect(["Wi-Fi", "Volume", "Brightness", "Focus", "Battery"].map((n) => within(d).getByRole("button", { name: n }).getAttribute("aria-pressed")))
      .toEqual(["true", "true", "true", "false", "false"]); // only the one pressed changes
    expect(tile(d, "night-light").hasAttribute("data-on")).toBe(true);
    expect(q(d, "[data-night-light]")).toBeTruthy();
    expect(q(d, '[data-part="tray"]')).toBeTruthy(); // the panel stays open, as on Windows
    fireEvent.click(within(d).getByRole("button", { name: "Night light" }));
    expect(q(d, "[data-night-light]")).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" }); // the panel goes, and focus goes back to the button that opened it
    expect(q(d, '[data-part="tray"]')).toBeNull();
    await frames();
    expect(document.activeElement).toBe(b(d, "Quick settings"));
  });

  it("Volume turns the sound off and keeps its level, and a scroll on the volume icon turns it back on", async () => {
    const d = await view("catppuccin-mocha");
    fireEvent.click(b(d, "Quick settings"));
    fireEvent.click(within(d).getByRole("button", { name: "Volume" }));
    expect(within(d).getByRole("button", { name: "Volume" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(q(d, "figure")!);
    const v = within(d).getByRole("slider", { name: "Volume" });
    expect(v.getAttribute("aria-valuetext")).toBe("Muted");
    expect(v.getAttribute("aria-valuenow")).toBe("50"); // the level is kept for when the sound comes back
    expect(q(d, '[data-part="taskbar"] [data-toggle="volume"] .lucide-volume-x')).toBeTruthy(); // the speaker is crossed out
    act(() => { // two notches before the page draws again (a quick touchpad flick): the sound comes on and stays on
      v.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
      v.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
    });
    expect(v.getAttribute("aria-valuetext")).toBe("54%");
    expect(q(d, '[data-part="taskbar"] [data-toggle="volume"] .lucide-volume-x')).toBeNull();
    fireEvent.click(b(d, "Quick settings"));
    expect(within(d).getByRole("button", { name: "Volume" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("start fresh each time the view opens", async () => {
    let d = await view("catppuccin-mocha");
    fireEvent.click(b(d, "Quick settings"));
    fireEvent.click(within(d).getByRole("button", { name: "Night light" }));
    act(() => useTrial.getState().close());
    act(() => useTrial.getState().view());
    d = screen.getByRole("dialog");
    expect(q(d, "[data-night-light]")).toBeNull();
  });

  it("Language and Power open menus on Windows, not switches, so they stay drawn only", async () => {
    const d = await viewOf((t) => { const r = t.components.find((c) => c.type === "tray")!; if (r.type === "tray") r.props.toggles = ["wifi", "language", "power"]; });
    fireEvent.click(b(d, "Quick settings"));
    expect(within(d).getByRole("button", { name: "Wi-Fi" })).toBeTruthy();
    expect(within(d).queryByRole("button", { name: "Language" })).toBeNull();
    expect(within(d).queryByRole("button", { name: "Power" })).toBeNull();
  });
});
