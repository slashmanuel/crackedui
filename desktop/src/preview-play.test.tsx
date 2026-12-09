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
