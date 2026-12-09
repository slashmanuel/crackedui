import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme } from "./schema/theme";
import { exportFile } from "./library";
import { px } from "./frame";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 }); // pages load on first open
  return r;
}
const draft = () => useDraft.getState().draft;
const part = (type: string) => draft().components.find((c) => c.type === type);

async function exported() {
  let blob: Blob | undefined;
  const make = vi.spyOn(URL, "createObjectURL").mockImplementation((b) => { blob = b as Blob; return "blob:x"; });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  exportFile(draft());
  make.mockRestore();
  return JSON.parse(await blob!.text());
}

describe("the Taskbar and Launcher pages", () => {
  it("an exported theme stays version 1 until it uses a version 2 part", async () => {
    expect((await exported()).schemaVersion).toBe(1);
    useDraft.getState().edit((d) => { d.windows = { border: "#ffffff", corners: "round" }; });
    expect((await exported()).schemaVersion).toBe(2);
  });

  it("turning the taskbar on makes a valid version 2 theme, and off takes it back to version 1", async () => {
    const { container } = await open("/taskbar");
    await screen.findByRole("heading", { level: 1, name: "Taskbar" });
    fireEvent.click(screen.getByRole("switch", { name: "Show the taskbar" }));
    expect(part("taskbar")).toBeTruthy();
    expect(draft().schemaVersion).toBe(2);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    expect(container.querySelector('[data-part="taskbar"]')).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "Top" }));
    fireEvent.change(screen.getByRole("slider", { name: "Taskbar height" }), { target: { value: "60" } });
    expect(part("taskbar")).toMatchObject({ frame: { anchor: "top-center", height: 60 }, props: { position: "top", height: 60 } });
    expect(checkTheme(draft())).toMatchObject({ ok: true });

    fireEvent.click(screen.getByRole("switch", { name: "Show the taskbar" }));
    expect(part("taskbar")).toBeUndefined();
    expect(draft().schemaVersion).toBe(1);
    expect(screen.getByText("It comes back with the settings it had.")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Show the taskbar" }));
    expect(part("taskbar")).toMatchObject({ props: { position: "top", height: 60 } });
  });

  it("a bottom dock moves up to sit above a bottom taskbar", async () => {
    const { container } = await open("/taskbar");
    const dock = () => (container.querySelector('[data-part="dock"]') as HTMLElement).style.bottom;
    const before = dock();
    fireEvent.click(await screen.findByRole("switch", { name: "Show the taskbar" }));
    fireEvent.click(screen.getByRole("radio", { name: "Bottom" })); // an earlier test may have parked a top taskbar
    expect(dock()).not.toBe(before);
    fireEvent.click(screen.getByRole("radio", { name: "Top" }));
    expect(dock()).toBe(before);
  });

  it("the launcher page shows it open, and its hotkey is one from the allowed list", async () => {
    const { container } = await open("/launcher");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the launcher" }));
    expect(container.querySelector('[data-part="launcher"]')).toBeTruthy();
    expect(screen.getByText("Windows also uses this for a window's own menu")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Launcher hotkey" }), { target: { value: "ctrl+alt+space" } });
    fireEvent.click(screen.getByRole("switch", { name: "Offer a web search in the launcher" }));
    expect(part("launcher")).toMatchObject({ props: { hotkey: "ctrl+alt+space", webSearch: true } });
    expect(screen.getByText("Search the web")).toBeTruthy();
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("one undo removes a part that was just turned on", async () => {
    await open("/launcher");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the launcher" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }) /* the bar's; the change note has its own */);
    expect(part("launcher")).toBeUndefined();
    expect(draft().schemaVersion).toBe(1);
  });

  it("Start and Tray open just clear of the taskbar, and follow it when it moves", async () => {
    useDraft.getState().edit((d) => { d.components.push({ id: "bar", type: "taskbar", display: "main", layer: "above-windows", frame: { anchor: "bottom-center", x: 0, y: 0, width: "auto", height: 48 }, style: { background: "{color.surface}", accent: "{color.accent}", text: "#ffffff", radius: 0 }, props: { position: "bottom", height: 48, labels: false, centered: true, autoHide: false } }); });
    const { container } = await open("/start");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the start panel" }));
    expect(part("start")).toMatchObject({ frame: { anchor: "bottom-center", y: -60 } });
    expect(container.querySelector('[data-part="start"]')).toBeTruthy();
    useDraft.getState().edit((d) => { const b = d.components.find((c) => c.type === "taskbar")!; if (b.type === "taskbar") b.props.position = "top"; });
    cleanup();
    await open("/taskbar");
    fireEvent.click(await screen.findByRole("radio", { name: "Bottom" }));
    fireEvent.change(screen.getByRole("slider", { name: "Taskbar height" }), { target: { value: "64" } });
    fireEvent.click(screen.getByRole("radio", { name: "Top" }));
    expect(part("start")).toMatchObject({ frame: { anchor: "top-center", y: 76 } });
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("quick settings buttons: a new one joins at the end, each can move, each appears once", async () => {
    const { container } = await open("/tray");
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Wi-Fi" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Bluetooth" }));
    expect(part("tray")).toMatchObject({ props: { toggles: ["volume", "night-light", "focus", "bluetooth"] } });
    fireEvent.click(screen.getByRole("button", { name: "Move Bluetooth up" }));
    expect(part("tray")).toMatchObject({ props: { toggles: ["volume", "night-light", "bluetooth", "focus"] } });
    expect((screen.getByRole("button", { name: "Move Volume up" }) as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector('[data-part="tray"]')!.textContent).toBe("VolumeNight lightBluetoothFocus");
    fireEvent.change(screen.getByRole("slider", { name: "Quick settings width" }), { target: { value: "440" } });
    expect((container.querySelector('[data-part="tray"] .grid') as HTMLElement).style.gridTemplateColumns).toBe("repeat(4, 1fr)");
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("quick settings can sit anywhere, and one you placed stays put when the taskbar moves", async () => {
    await open("/tray");
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    fireEvent.click(screen.getByRole("radio", { name: "Left" })); // by the edge, at the left end
    expect(part("tray")).toMatchObject({ frame: { anchor: "bottom-left", x: 12, y: -12 } });
    cleanup();
    await open("/taskbar");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the taskbar" }));
    fireEvent.click(screen.getByRole("radio", { name: "Bottom" })); // an earlier test in this file may have parked a top taskbar for this theme
    const gap = (part("taskbar") as { props: { height: number } }).props.height + 12;
    expect(part("tray")).toMatchObject({ frame: { anchor: "bottom-left", y: -gap } }); // clear of the new taskbar
    fireEvent.click(screen.getByRole("radio", { name: "Top" }));
    expect(part("tray")).toMatchObject({ frame: { anchor: "top-left", y: gap } }); // it was on the edge: it follows
    cleanup();
    await open("/tray");
    fireEvent.click(await screen.findByRole("radio", { name: "Anywhere" }));
    const centre = screen.getByRole("radio", { name: "Centre" });
    fireEvent.click(centre);
    expect(part("tray")).toMatchObject({ frame: { anchor: "center", x: 0, y: 0 } });
    fireEvent.keyDown(centre, { key: "ArrowRight" });
    expect(part("tray")!.frame.anchor).toBe("center-right");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Middle right" }), { key: "ArrowRight" }); // the screen's edge: nowhere further
    expect(part("tray")!.frame.anchor).toBe("center-right");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Move quick settings down, in px" }), { target: { value: "40" } });
    cleanup();
    await open("/taskbar");
    fireEvent.click(await screen.findByRole("radio", { name: "Bottom" }));
    expect(part("tray")).toMatchObject({ frame: { anchor: "center-right", y: 40 } }); // you placed it: it stays
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("a switched-off quick settings comes back only in its own theme, and typing a number never flips where it opens", async () => {
    await open("/tray");
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    fireEvent.change(screen.getByRole("slider", { name: "Quick settings width" }), { target: { value: "300" } });
    fireEvent.click(screen.getByRole("switch", { name: "Show quick settings" })); // off: parked with this theme
    useDraft.setState({ baseId: "arena", draft: templateById("arena"), past: [], future: [] });
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    expect(part("tray")!.frame.width).toBe(360); // Arena starts fresh, not with Midnight City's settings
    fireEvent.click(screen.getByRole("radio", { name: "Anywhere" }));
    fireEvent.click(screen.getByRole("radio", { name: "Bottom right" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Move quick settings down, in px" }), { target: { value: "-12" } }); // the edge offset with no taskbar
    expect(part("tray")!.frame.y).toBe(-13);
    expect(screen.getByRole("spinbutton", { name: "Move quick settings down, in px" })).toBeTruthy(); // still Anywhere: the box you type in stays
    fireEvent.click(screen.getByRole("button", { name: "Move Focus up" }));
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Focus moved to 3 of 4.")).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Battery" }));
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Battery added, at the end.")).toBe(true);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("Notifications, Language and Power are format 3 buttons: the file says so while one is used", async () => {
    const { container } = await open("/tray");
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    expect(draft().schemaVersion).toBe(2);
    for (const name of ["Notifications", "Language", "Power"]) fireEvent.click(screen.getByRole("checkbox", { name }));
    expect(draft().schemaVersion).toBe(3); // an older CrackedUI says "made for a newer CrackedUI" instead of a confusing error
    expect(container.querySelector('[data-part="tray"]')!.textContent).toContain("Notifications");
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    for (const name of ["Notifications", "Language", "Power"]) fireEvent.click(screen.getByRole("checkbox", { name }));
    expect(draft().schemaVersion).toBe(2);
  });

  it("the Dashboard names every part a theme changes in plain words", async () => {
    useDraft.getState().edit((d) => { d.windows = { border: "#ffffff", corners: "round" }; });
    await open("/taskbar");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the taskbar" }));
    cleanup();
    await open("/tray");
    fireEvent.click(await screen.findByRole("switch", { name: "Show quick settings" }));
    cleanup();
    const { container } = await open("/dashboard");
    expect(container.textContent).toContain("Quick settings");
    expect(container.textContent).not.toMatch(/component\.|windows\.frame/);
  });

  it("styling the app's windows is a version 2 setting that can be turned off again", async () => {
    const { container } = await open("/windows");
    fireEvent.click(await screen.findByRole("switch", { name: "Style the app's windows" }));
    expect(draft()).toMatchObject({ schemaVersion: 2, windows: { border: "{color.accent}", corners: "default" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Window corners" }), { target: { value: "square" } });
    expect((container.querySelector('[data-part="window"]') as HTMLElement).style.borderRadius).toBe(px(0));
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    fireEvent.click(screen.getByRole("switch", { name: "Style the app's windows" }));
    expect(draft().windows).toBeUndefined();
    expect(draft().schemaVersion).toBe(1);
  });

  it("turning window style back on keeps its last settings in a theme that uses format 3 parts", async () => {
    useDraft.getState().edit((d) => { d.desktop = { corner: "top-left", iconSize: 48, spacingX: 16, spacingY: 16, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 }; });
    await open("/windows");
    const sw = await screen.findByRole("switch", { name: "Style the app's windows" });
    fireEvent.click(sw);
    fireEvent.change(screen.getByRole("combobox", { name: "Window corners" }), { target: { value: "square" } });
    fireEvent.click(sw); fireEvent.click(sw);
    expect(draft().windows?.corners).toBe("square");
    expect(draft().schemaVersion).toBe(3);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("the on/off switch keeps keyboard focus, and Start goes back to the bottom when the taskbar goes", async () => {
    await open("/taskbar");
    const sw = await screen.findByRole("switch", { name: "Show the taskbar" });
    sw.focus(); fireEvent.click(sw);
    expect(document.activeElement).toBe(sw);
    fireEvent.click(screen.getByRole("radio", { name: "Top" }));
    useDraft.getState().edit((d) => { d.components = d.components.filter((c) => c.type !== "start"); });
    cleanup();
    await open("/start");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the start panel" }));
    expect(part("start")).toMatchObject({ frame: { anchor: "top-center" } });
    cleanup();
    await open("/taskbar");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the taskbar" }));
    expect(part("start")).toMatchObject({ frame: { anchor: "bottom-center", y: -12 } });
  });
});
