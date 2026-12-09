import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import type { Theme } from "./schema/theme";
import { Preview } from "./preview";
import { hereOs, readOs, useComputer } from "./computer";
import { useDraft } from "./theme-state";
import { useScreenFit } from "./screen-fit";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const every = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-4-every-part.json"))![1]);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("crackedui.welcome", "done");
  useComputer.setState({ os: null });
  useScreenFit.setState({ shape: "16:9", scale: 1.5 });
  useDraft.setState({ baseId: "cloud-nine", draft: every(), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("the computer it's for", () => {
  it("guesses this computer until one is picked, and remembers the pick", () => {
    expect(hereOs()).toBe("windows");
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    expect(hereOs()).toBe("mac");
    useComputer.getState().set("mac");
    expect(localStorage.getItem("crackedui.computer")).toBe("mac");
  });

  it("reads back only a known choice", () => {
    localStorage.setItem("crackedui.computer", "mac");
    expect(readOs()).toBe("mac");
    localStorage.setItem("crackedui.computer", "linux");
    expect(readOs()).toBeNull();
  });
});

describe("a preview drawn as on a Mac", () => {
  it("keeps Apple's menu bar and Dock, puts CrackedUI's bar under the menu bar, and drops the Start button", () => {
    const { container } = render(<Preview t={every()} os="mac" />);
    expect(container.querySelector('[data-part="menubar"]')).toBeTruthy();
    const bar = container.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    expect(bar.parentElement!.style.top).toContain("* 24)"); // under the 24 px menu bar
    expect(bar.querySelector('[data-item="start"]')).toBeNull();
    const dock = container.querySelector<HTMLElement>('[data-part="dock"]')!;
    expect(dock.style.background).toContain("rgba(255, 255, 255, 0.17)"); // Apple's glass, not the theme's colour
    expect(container.querySelector("figcaption")!.textContent).toMatch(/^As on a Mac\./);
    // the parts sit in an area under the menu bar plus the bar, and keep their own frames inside it, so a drag saves what it shows
    const tb = every().components.find((c) => c.type === "taskbar")!.props as { height: number }, area = container.querySelector<HTMLElement>("[data-screen]")!;
    expect(area.dataset.inset).toBe(String(24 + tb.height));
    for (const p of ["clock", "dock", "widget"]) expect(container.querySelector(`[data-part="${p}"]`)!.closest("[data-screen]"), p).toBe(area);
    expect(bar.closest("[data-screen]")).toBeNull();
    const win = render(<Preview t={every()} os="windows" />).container;
    expect(win.querySelector("[data-screen]")).toBeNull();
    expect(area.querySelector<HTMLElement>('[data-part="clock"]')!.style.top).toBe(win.querySelector<HTMLElement>('[data-part="clock"]')!.style.top);
  });

  it("draws Windows the way it always has", () => {
    const { container } = render(<Preview t={every()} os="windows" />);
    expect(container.querySelector('[data-part="menubar"]')).toBeNull();
    expect(container.querySelector('[data-part="taskbar"] [data-item="start"]')).toBeTruthy();
    expect(container.querySelector("figcaption")!.textContent).not.toMatch(/Mac/);
  });

  it("follows the computer picked on the Dashboard, and gives a Mac window its three buttons", () => {
    const { container, rerender } = render(<Preview t={every()} open="windows" />);
    expect(container.querySelector('[data-part="menubar"]')).toBeNull();
    act(() => useComputer.getState().set("mac"));
    rerender(<Preview t={every()} open="windows" />);
    expect(container.querySelector('[data-part="menubar"]')).toBeTruthy();
    const close = container.querySelector<HTMLElement>('[data-part="window"] [data-item="close"]')!;
    expect(close.style.background).toBe("rgb(255, 95, 87)"); // red, first, on the left
    expect(close.parentElement!.parentElement!.firstElementChild).toBe(close.parentElement);
  });
});

describe("choosing on the Dashboard", () => {
  const open = async (path: string) => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  };

  it("asks first, with both systems drawn, then folds to a switch with focus on it", async () => {
    await open("/dashboard");
    expect(await screen.findByRole("heading", { name: "Which computer is this for?" })).toBeTruthy();
    const win = screen.getByRole("button", { name: "Use Windows, this computer" }), mac = screen.getByRole("button", { name: "Use Mac" });
    expect([win.tabIndex, mac.tabIndex]).toEqual([0, 0]); // both are Tab stops
    expect(mac.querySelector('[data-part="menubar"]')).toBeTruthy(); // each choice shows the theme on that system
    expect(win.querySelector('[data-part="menubar"]')).toBeNull();
    win.focus();
    fireEvent.keyDown(win, { key: "ArrowRight" });
    expect(document.activeElement).toBe(mac);
    expect(useComputer.getState().os).toBeNull(); // arrows only move
    fireEvent.keyDown(mac, { key: "Enter" });
    expect(useComputer.getState().os).toBe("mac");
    expect(screen.queryByRole("heading", { name: "Which computer is this for?" })).toBeNull();
    expect(screen.getByText("Drawn as on a Mac.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Mac" }));
    fireEvent.click(screen.getByRole("radio", { name: "Windows" }));
    expect(useComputer.getState().os).toBe("windows");
    cleanup(); useComputer.setState({ os: null });
    await open("/dashboard");
    fireEvent.keyDown(await screen.findByRole("button", { name: "Use Mac" }), { key: " " });
    expect(useComputer.getState().os).toBe("mac"); // Space picks too
  }, 30_000); // the first test here loads the whole app: slow when every file runs at once

  it("marks the Windows-only parts on a Mac and draws them as on Windows", async () => {
    useComputer.getState().set("mac");
    await open("/start");
    await screen.findByRole("heading", { level: 1, name: "Start panel" });
    const note = within(document.querySelector("main")!).getByText(/A Mac has no Start menu/); // the sidebar's tip says it too
    expect(note.closest("[data-windows-only]")).toBeTruthy();
    expect(document.querySelector('figure [data-part="menubar"]')).toBeNull();
    cleanup();
    await open("/dock");
    expect(await screen.findByText(/Apple's Dock stays, with its own glass/)).toBeTruthy();
    expect(screen.getByText(/It does not change macOS\./)).toBeTruthy(); // preview only on a Mac: no claim the app draws a Dock there
    expect(screen.queryByText(/macOS has no public API/)).toBeNull();
    cleanup();
    await open("/windows");
    expect(await screen.findByRole("option", { name: "macOS decides" })).toBeTruthy();
    expect(screen.getByText(/It does not change macOS\./)).toBeTruthy();
    expect(document.querySelector("[data-windows-only]")).toBeNull();
    cleanup();
    useComputer.getState().set("windows");
    await open("/start");
    await screen.findByRole("heading", { level: 1, name: "Start panel" });
    expect(document.querySelector("[data-windows-only]")).toBeNull();
  });
});

describe("dragging on a Mac", () => {
  const rect = (x: number, y: number, w: number, h: number) => ({ left: x, top: y, width: w, height: h, x, y, right: x + w, bottom: y + h, toJSON() {} }) as DOMRect;
  it("moves a top clock exactly as far as the pointer went, measured from the area under the bars", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { setTimeout(() => f(0)); return 1; });
    useComputer.getState().set("mac");
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    const fig = screen.getByRole("figure"), area = fig.querySelector<HTMLElement>("[data-screen]")!, inset = Number(area.dataset.inset);
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360)); // half size: 1 px on screen is 2 design px
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue(rect(0, inset / 2, 640, 360 - inset / 2));
    const f0 = useDraft.getState().draft.components.find((c) => c.type === "clock")!.frame as { anchor: string; x: number; y: number; width: number; height: number };
    expect(f0.anchor).toBe("top-right");
    const clock = area.querySelector<HTMLElement>('[data-part="clock"]')!;
    vi.spyOn(clock, "getBoundingClientRect").mockReturnValue(rect((1280 + f0.x - f0.width) / 2, (inset + f0.y) / 2, f0.width / 2, f0.height / 2));
    fireEvent.pointerDown(clock, { button: 0, clientX: 600, clientY: 60, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 70, pointerId: 1, altKey: true }); // Alt: no snapping, so the move is exact
    await new Promise((r) => setTimeout(r, 5));
    fireEvent.pointerUp(window, { clientX: 600, clientY: 70, pointerId: 1, altKey: true });
    const f1 = useDraft.getState().draft.components.find((c) => c.type === "clock")!.frame as typeof f0;
    expect(f1.anchor).toBe("top-right");
    expect(f1.y - f0.y).toBeCloseTo(20, 0); // 10 px on screen at half size, not that plus the menu bar
  });

  it("pins a clock dropped low to the bottom, measured on the screen under the bars", async () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((f) => { setTimeout(() => f(0)); return 1; });
    useComputer.getState().set("mac");
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    const fig = screen.getByRole("figure"), area = fig.querySelector<HTMLElement>("[data-screen]")!, inset = Number(area.dataset.inset);
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue(rect(0, inset / 2, 640, 360 - inset / 2));
    const f0 = useDraft.getState().draft.components.find((c) => c.type === "clock")!.frame as { anchor: string; x: number; y: number; width: number; height: number };
    const clock = area.querySelector<HTMLElement>('[data-part="clock"]')!, top = (inset + f0.y) / 2;
    vi.spyOn(clock, "getBoundingClientRect").mockReturnValue(rect((1280 + f0.x - f0.width) / 2, top, f0.width / 2, f0.height / 2));
    const dy = 360 - 20 - (top + f0.height / 2); // its bottom edge 20 px (40 design px) above the screen's bottom
    fireEvent.pointerDown(clock, { button: 0, clientX: 600, clientY: 60, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 60 + dy, pointerId: 1, altKey: true });
    await new Promise((r) => setTimeout(r, 5));
    fireEvent.pointerUp(window, { clientX: 600, clientY: 60 + dy, pointerId: 1, altKey: true });
    const f1 = useDraft.getState().draft.components.find((c) => c.type === "clock")!.frame as typeof f0;
    expect(f1.anchor).toMatch(/^bottom/);
    expect(f1.y).toBeCloseTo(-40, 0);
  });

  it("starts the dock's side drop zone under the menu bar, not on it", async () => {
    useComputer.getState().set("mac");
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    const fig = screen.getByRole("figure"), area = fig.querySelector<HTMLElement>("[data-screen]")!, inset = Number(area.dataset.inset);
    vi.spyOn(fig, "getBoundingClientRect").mockReturnValue(rect(0, 0, 640, 360));
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue(rect(0, inset / 2, 640, 360 - inset / 2));
    const dock = area.querySelector<HTMLElement>('[data-part="dock"]')!;
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(270, 320, 100, 30));
    fireEvent.pointerDown(dock, { button: 0, clientX: 320, clientY: 335, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 20, clientY: 180, pointerId: 1 });
    const zone = await waitFor(() => { const z = document.querySelector<HTMLElement>(".drag-parts .border-dashed"); expect(z).toBeTruthy(); return z!; });
    expect(zone.style.top).toBe(`${Math.round(inset / 2) + 8}px`);
    fireEvent.pointerUp(window, { clientX: 20, clientY: 180, pointerId: 1 });
  });
});

describe("the rest of the app on a Mac", () => {
  it("names no Windows-only part as left alone, and the module tips use Mac words", async () => {
    const { WhatsInside } = await import("./whats-inside");
    const { forOs, byId } = await import("./modules");
    const t = every(); t.components = t.components.filter((c) => !["start", "tray", "launcher", "taskbar"].includes(c.type));
    useComputer.getState().set("mac");
    const { container } = render(<WhatsInside t={t} id="x" />);
    const alone = [...container.querySelectorAll("dt")].find((d) => d.textContent === "Leaves alone")!.nextElementSibling!.textContent!;
    expect(alone).toMatch(/^Taskbar.*Your Mac keeps its own\.$/);
    expect(alone).not.toMatch(/Start panel|Quick settings|Launcher/);
    expect(forOs(byId("cursor")!, "mac")).toMatchObject({ reach: "preview" });
    expect(forOs(byId("cursor")!, "windows")).toMatchObject({ reach: "native" });
    expect(forOs(byId("wallpaper")!, "mac").about).not.toMatch(/Windows/);
  });

  it("the full-size view offers only the apps, and says so", async () => {
    const { Spots, playHint } = await import("./desktop-play");
    useComputer.getState().set("mac");
    const t = every();
    render(<div><Preview t={t} /><Spots t={t} onPick={() => {}} /></div>);
    expect(screen.queryByRole("button", { name: "Search" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Quick settings" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(playHint(t, true)).toBe("Click an app to try it.");
    expect(playHint(t)).toMatch(/Start/);
  });
});


describe("every page in Mac words", () => {
  const go = async (path: string, h1: string) => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
    await screen.findByRole("heading", { level: 1, name: h1 });
    return document.querySelector("main")!.textContent!;
  };

  it("How to use explains the Mac way, and Windows keeps its own words", async () => {
    useComputer.getState().set("mac");
    let text = await go("/guide", "How to use");
    expect(text).toContain("Nothing changes your Mac yet");
    expect(text).toContain("Shows in the preview only, and won't change macOS.");
    expect(text).toContain("A Mac has no Start menu");
    expect(text).toContain("the macOS keys that tile windows");
    expect(text).not.toMatch(/Windows (taskbar|Start menu) stays|won't change Windows|Windows keys that snap/);
    cleanup(); useComputer.getState().set("windows");
    text = await go("/guide", "How to use");
    expect(text).toContain("Nothing changes Windows yet");
    expect(text).toContain("The Windows Start menu stays as it is.");
  });

  it("Cursor, Sounds, Typography and Desktop name the Mac's own parts", async () => {
    useComputer.getState().set("mac");
    let text = await go("/cursor", "Cursor");
    expect(text).toContain("macOS has no supported way to change the system cursor");
    expect(screen.getAllByRole("option", { name: "Mac default" }).length).toBeGreaterThan(0);
    expect(text.match(/.{0,90}Windows.{0,60}/g)).toBeNull(); // the Preview only note included
    cleanup(); text = await go("/sounds", "Sounds");
    expect(text).toContain("The Mac's system sounds stay as they are.");
    cleanup(); text = await go("/typography", "Typography");
    expect(text).toContain("San Francisco");
    expect(text).toContain("macOS doesn't let apps change the system font");
    cleanup(); text = await go("/desktop", "Desktop");
    expect(text).toContain("turn off Show Items: On Desktop");
    expect(text).not.toMatch(/untick Show desktop icons/);
    cleanup(); useComputer.getState().set("windows");
    text = await go("/typography", "Typography");
    expect(text).toContain("Segoe UI");
    expect(text).not.toContain("San Francisco");
  });

  it("the appearance switch names the system the app runs on, not the one picked", async () => {
    useComputer.getState().set("mac"); // picked Mac, running on Windows
    await go("/settings", "Settings");
    expect(screen.getByText("Match Windows")).toBeTruthy();
  });
});

describe("Mac wording, review fixes", () => {
  const go = async (path: string, h1: string) => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
    await screen.findByRole("heading", { level: 1, name: h1 });
  };
  it("a Windows-only part is labelled so in the guide, not as drawn by the app", async () => {
    useComputer.getState().set("mac");
    await go("/guide", "How to use");
    const row = within(document.querySelector("main")!).getByRole("link", { name: "Start panel" }).closest("li")!;
    expect(row.textContent).toContain("Windows only");
    expect(row.textContent).not.toContain("Drawn by the app");
  });
  it("says Match macOS on a real Mac, and the system font sample is called a stand-in elsewhere", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    await go("/settings", "Settings");
    expect(screen.getByText("Match macOS")).toBeTruthy();
    cleanup(); vi.restoreAllMocks();
    useComputer.getState().set("mac");
    await go("/typography", "Typography");
    expect(screen.getByText(/This computer has none, so the sample uses Segoe UI in its place\./)).toBeTruthy();
    expect(screen.queryByText(/shows as Segoe UI here/)).toBeNull();
  });
});

describe("Mac screens in Screen fit", () => {
  it("draws Apple's screens at 2×, and picking a computer leaves the chosen screen alone", async () => {
    const { screenOf, screenWords } = await import("./screen-fit");
    expect(screenOf("pro14", 1.25)).toEqual({ w: 1512, h: 982 }); // Retina ignores the Windows scaling
    expect(screenOf("studio27", 1)).toEqual({ w: 2560, h: 1440 });
    expect(screenWords("air13", 1.5, screenOf("air13", 1.5))).toBe("a 13-inch MacBook Air at Retina 2×, 1280 × 832");
    useScreenFit.setState({ shape: "imac24", scale: 1.5 });
    useComputer.getState().set("windows");
    expect(useScreenFit.getState().shape).toBe("imac24");
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    useComputer.getState().set("mac");
    expect(useScreenFit.getState().shape).toBe("16:9"); // no silent switch: the Macs come first in the menu instead
  });
  it("lists the Macs first and swaps Scaling for a Retina note on a Mac screen", async () => {
    useComputer.getState().set("mac");
    useScreenFit.setState({ shape: "pro14", scale: 1.5 });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/wallpaper"] })} />);
    const pick = await screen.findByRole("combobox", { name: /^Screen/ });
    expect(pick.querySelector("optgroup")!.getAttribute("label")).toBe("Macs");
    expect((pick as HTMLSelectElement).value).toBe("pro14");
    expect(screen.queryByRole("combobox", { name: /^Scaling/ })).toBeNull();
    expect(screen.getByText("Retina, drawn at 2×")).toBeTruthy();
    expect(screen.getByText(/on a 14-inch MacBook Pro at Retina 2×, 1512 × 982\./)).toBeTruthy();
    expect(screen.queryByText(/default setting fits a little more/)).toBeNull();
    act(() => useScreenFit.setState({ shape: "air13" }));
    expect(screen.getByText(/Its default setting fits a little more on screen\./)).toBeTruthy();
  });
});

describe("madeFor", () => {
  it("names the computers a theme lists", async () => {
    const { madeFor } = await import("./computer");
    expect(madeFor(["windows"])).toBe("Made for Windows");
    expect(madeFor(["windows", "macos"])).toBe("Made for Windows and Mac");
    expect(madeFor(["macos"])).toBe("Made for Mac");
  });
});
