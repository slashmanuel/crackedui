import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";
import { useComputer } from "./computer";
import { checkTheme, settleVersion, type Theme } from "./schema/theme";
import { playHint } from "./desktop-play";
import { Preview } from "./preview";
import { MODULES } from "./modules";
import { moveTaskbar, sync } from "./taskbar-edge";
import { SETTINGS } from "./settings-index";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useTrial.setState({ open: null }); useComputer.setState({ os: "windows" }); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); });

/** A copy of a template with the notification panel added, as the page would add it. */
function withPanel(id = "catppuccin-mocha", calendar = true): Theme {
  const t = structuredClone(templateById(id)), dock = t.components.find((c) => c.type === "dock")!;
  t.components.push({
    id: "notifications", type: "notifications", display: t.displays[0].id, layer: "above-windows", frame: { anchor: "bottom-right", x: -12, y: -60, width: 380, height: "auto" },
    style: { background: dock.style.background, accent: dock.style.accent, text: "#ffffff", radius: dock.style.radius }, props: { showCalendar: calendar },
  });
  return settleVersion(t);
}
const q = (d: ParentNode, sel: string) => d.querySelector<HTMLElement>(sel);
const part = (type: string) => useDraft.getState().draft.components.find((c) => c.type === type);
const draft = () => useDraft.getState().draft;

async function view(t: Theme, trial = false) {
  useDraft.setState({ baseId: t.metadata.id, draft: t, undo: null, parkedClock: null, past: [], future: [] });
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  act(() => (trial ? useTrial.getState().start(t.metadata.name, () => {}) : useTrial.getState().view()));
  return screen.getByRole("dialog");
}
async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
  return r;
}
const frames = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));

describe("the notification panel is drawn like the other panels", () => {
  it("shows sample notifications as shapes only, and a month calendar with today marked", () => {
    const { container } = render(<Preview t={withPanel()} open="notifications" />);
    const panel = q(container, '[data-part="notifications"]')!;
    expect(panel).toBeTruthy();
    const notices = panel.querySelectorAll("[data-notice]");
    expect(notices).toHaveLength(3);
    notices.forEach((n) => expect(n.textContent).toBe("")); // no invented app names or messages
    expect(q(panel, "[data-calendar]")).toBeTruthy();
    expect(q(panel, "[data-today]")!.textContent).toBe(String(new Date().getDate()));
  });

  it("leaves the calendar out when the theme turns it off, and stays closed until asked", () => {
    const { container, rerender } = render(<Preview t={withPanel("catppuccin-mocha", false)} open="notifications" />);
    expect(q(container, '[data-part="notifications"]')).toBeTruthy();
    expect(q(container, "[data-calendar]")).toBeNull();
    rerender(<Preview t={withPanel()} />);
    expect(q(container, '[data-part="notifications"]')).toBeNull();
  });

  it("draws nothing when the theme has no notification panel", () => {
    const { container } = render(<Preview t={structuredClone(templateById("catppuccin-mocha"))} open="notifications" />);
    expect(q(container, '[data-part="notifications"]')).toBeNull();
  });
});

describe("format version", () => {
  it("settleVersion gives 6 only while the notification panel is present", () => {
    const t = withPanel();
    expect(t.schemaVersion).toBe(6);
    t.components = t.components.filter((c) => c.type !== "notifications");
    expect(settleVersion(t).schemaVersion).toBeLessThan(6);
  });
});

describe("clicking the taskbar clock in the full-size view", () => {
  it("opens the panel, and a second click, the desktop or Escape puts it away", async () => {
    const d = await view(withPanel());
    const clock = within(d).getByRole("button", { name: "Clock and notifications" });
    expect(clock.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(clock);
    expect(q(d, '[data-part="notifications"]')).toBeTruthy();
    expect(within(d).getByRole("button", { name: "Clock and notifications" }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(q(d, '[data-part="notifications"]')!); // a click inside keeps it open
    expect(q(d, '[data-part="notifications"]')).toBeTruthy();
    fireEvent.click(within(d).getByRole("button", { name: "Clock and notifications" }));
    expect(q(d, '[data-part="notifications"]')).toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: "Clock and notifications" }));
    fireEvent.click(q(d, "figure")!);
    expect(q(d, '[data-part="notifications"]')).toBeNull();

    const again = within(d).getByRole("button", { name: "Clock and notifications" });
    again.focus(); fireEvent.click(again);
    fireEvent.keyDown(window, { key: "Escape" });
    await frames();
    expect(q(d, '[data-part="notifications"]')).toBeNull();
    expect(document.activeElement).toBe(within(d).getByRole("button", { name: "Clock and notifications" }));
    expect(screen.getByRole("dialog")).toBeTruthy(); // the view stays until the next press
  });

  it("works in the 15-second trial too, and pauses its countdown while open", async () => {
    const d = await view(withPanel(), true);
    fireEvent.click(within(d).getByRole("button", { name: "Clock and notifications" }));
    expect(q(d, '[data-part="notifications"]')).toBeTruthy();
    expect(d.textContent).toContain("Paused while it's open.");
  });

  it("a theme without the panel has no clock button, and the hint says what to click", async () => {
    const d = await view(structuredClone(templateById("catppuccin-mocha")));
    expect(within(d).queryByRole("button", { name: "Clock and notifications" })).toBeNull();
    expect(d.textContent).toContain("Click an app, Start or Quick settings to try them.");
  });

  it("the hint mentions the clock only when the clock can be pressed", () => {
    const t = withPanel();
    expect(playHint(t)).toContain("Click an app, Start, Quick settings or the clock to try them.");
    const bar = t.components.find((c) => c.type === "taskbar")!;
    if (bar.type === "taskbar") bar.props.items = ["start", "apps", "tray"]; // no clock on the taskbar
    expect(playHint(t)).not.toContain("clock");
    expect(playHint(withPanel(), true)).not.toContain("clock"); // a Mac draws no Windows panels
  });

  it("a Mac gets no clock button, as it gets no Start button", async () => {
    useComputer.setState({ os: "mac" });
    const d = await view(withPanel());
    expect(within(d).queryByRole("button", { name: "Clock and notifications" })).toBeNull();
  });
});

describe("the Notification panel page", () => {
  beforeEach(() => { useDraft.setState({ baseId: "catppuccin-mocha", draft: structuredClone(templateById("catppuccin-mocha")), undo: null, parkedClock: null, past: [], future: [] }); });

  it("is listed with a description, a guide line and a searchable setting", () => {
    expect(MODULES.find((m) => m.id === "notifications")).toMatchObject({ name: "Notification panel", section: "Parts" });
    expect(SETTINGS.some((s) => s.page === "notifications" && s.gate === "Show the notification panel")).toBe(true);
  });

  it("adding the part uses the theme's own tokens, sits above a bottom taskbar, and makes the theme format 6", async () => {
    useDraft.getState().edit((d) => moveTaskbar(d, "bottom"));
    const before = draft().schemaVersion;
    expect(before).toBeLessThan(6);
    const { container } = await open("/notifications");
    await screen.findByRole("heading", { level: 1, name: "Notification panel" });
    fireEvent.click(screen.getByRole("switch", { name: "Show the notification panel" }));
    const bar = part("taskbar")!, dock = part("dock")!;
    if (dock.type !== "dock") throw new Error("no dock");
    expect(part("notifications")).toMatchObject({
      frame: { anchor: "bottom-right", y: -((bar.type === "taskbar" ? bar.props.height : 0) + 12) },
      style: { background: dock.style.background, accent: dock.style.accent },
      props: { showCalendar: true },
    });
    expect(draft().schemaVersion).toBe(6);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    expect(q(container, '[data-part="notifications"]')).toBeTruthy(); // the preview shows it open
  });

  it("sits under a top taskbar, and follows the taskbar when it moves", async () => {
    await open("/notifications");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the notification panel" }));
    useDraft.getState().edit((d) => { const b = d.components.find((c) => c.type === "taskbar"); if (b?.type === "taskbar") { b.props.position = "top"; b.frame.anchor = "top-center"; } sync(d); });
    expect(part("notifications")!.frame.anchor).toBe("top-right");
    expect(part("notifications")!.frame.y).toBeGreaterThan(0);
  });

  it("removing it lets the theme fall back to its older format, and it comes back with its settings", async () => {
    const before = draft().schemaVersion;
    await open("/notifications");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the notification panel" }));
    fireEvent.click(screen.getByRole("switch", { name: "Show the calendar in the notification panel" })); // off
    expect(part("notifications")).toMatchObject({ props: { showCalendar: false } });
    fireEvent.click(screen.getByRole("switch", { name: "Show the notification panel" }));
    expect(part("notifications")).toBeUndefined();
    expect(draft().schemaVersion).toBe(before);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
    fireEvent.click(screen.getByRole("switch", { name: "Show the notification panel" }));
    expect(part("notifications")).toMatchObject({ props: { showCalendar: false } });
  });

  it("the calendar switch shows and hides the calendar in the preview", async () => {
    const { container } = await open("/notifications");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the notification panel" }));
    const cal = screen.getByRole("switch", { name: "Show the calendar in the notification panel" });
    if (!(cal as HTMLInputElement).checked) fireEvent.click(cal); // a panel switched off earlier in this file comes back with its settings
    expect(q(container, "[data-calendar]")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Show the calendar in the notification panel" }));
    expect(q(container, "[data-calendar]")).toBeNull();
  });

  it("colours link to the theme's styles and can be changed", async () => {
    await open("/notifications");
    fireEvent.click(await screen.findByRole("switch", { name: "Show the notification panel" }));
    const n = () => part("notifications") as Extract<Theme["components"][number], { type: "notifications" }>;
    const was = n().style.text;
    expect((screen.getByLabelText("Notification panel background: follow the theme or own value") as HTMLSelectElement).value).toMatch(/^\{color\./); // linked to a shared style
    fireEvent.change(screen.getByLabelText("Notification panel background colour"), { target: { value: "#112233" } });
    expect(n().style.background).toBe("#112233");
    expect(n().style.text).toBe(was);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });
});
