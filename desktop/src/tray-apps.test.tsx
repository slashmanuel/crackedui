import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";
import { Preview } from "./preview";
import { saved, TRAY_APPS, useTrayApps } from "./tray-apps";
import type { TaskbarComponent, Theme } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const bar = (t: Theme) => t.components.find((c): c is TaskbarComponent => c.type === "taskbar")!;
/** The format 3 fixture ships its taskbar as pills; the other look is the same theme with the look left out. */
const pills = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-3-every-part.json"))![1]);
const plain = () => { const t = pills(); delete bar(t).props.look; return t; };

const fresh = () => useTrayApps.setState({ place: Object.fromEntries(TRAY_APPS.map((a) => [a.id, a.start])) });
beforeEach(() => { localStorage.clear(); fresh(); useTrial.setState({ open: null }); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); });

const ids = (root: ParentNode, sel = "[data-tray-app]") => [...root.querySelectorAll(sel)].map((e) => e.getAttribute("data-tray-app"));
const set = (id: string, p: "taskbar" | "overflow" | "hidden") => act(() => useTrayApps.getState().set(id, p));
const frames = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));

/** The full-size desktop of a theme. */
async function view(t: Theme | string) {
  const draft = typeof t === "string" ? templateById(t) : t;
  useDraft.setState({ baseId: "catppuccin-mocha", draft, undo: null, parkedClock: null, past: [], future: [] });
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  act(() => useTrial.getState().view());
  return screen.getByRole("dialog");
}

describe("where each sample tray icon sits", () => {
  it("starts with two on the taskbar and two in the overflow, with generic names", () => {
    const p = useTrayApps.getState().place;
    expect(TRAY_APPS.map((a) => [a.label, p[a.id]])).toEqual([["Sample app 1", "taskbar"], ["Sample app 2", "taskbar"], ["Sample app 3", "overflow"], ["Sample app 4", "overflow"]]);
  });

  it("is kept on this computer, and anything unreadable or unknown comes back as the default", async () => {
    set("app1", "hidden");
    expect(JSON.parse(localStorage.getItem("tray-apps")!)).toMatchObject({ app1: "hidden", app2: "taskbar" });
    const read = (raw: string) => { localStorage.setItem("tray-apps", raw); return saved(); };
    expect(saved()).toMatchObject({ app1: "hidden", app2: "taskbar" }); // what was saved comes back
    expect(read(JSON.stringify({ app1: "hidden", app3: "taskbar" })).app3).toBe("taskbar");
    const d = { app1: "taskbar", app2: "taskbar", app3: "overflow", app4: "overflow" };
    expect(read("{not json")).toEqual(d);
    expect(read("7")).toEqual(d);
    expect(read("[1,2]")).toEqual(d);
    expect(read(JSON.stringify({ app1: "sideways", app2: 4, app3: null }))).toEqual(d);
    expect(read(JSON.stringify({ app1: "hidden", app2: "nonsense" }))).toEqual({ ...d, app1: "hidden" }); // one bad value costs only itself
  });

  it("is not part of the theme", () => {
    set("app1", "hidden");
    expect(JSON.stringify(useDraft.getState().draft)).not.toMatch(/app1|tray-apps|Sample app/);
  });
});

describe.each([["the bar look", plain], ["the pills look", pills]])("the taskbar in %s", (_n, make) => {
  it("shows the pinned icons and a chevron, and keeps the rest out of sight until it opens", () => {
    const { container } = render(<Preview t={make()} />);
    const tb = container.querySelector<HTMLElement>('[data-part="taskbar"]')!;
    expect(ids(tb)).toEqual(["app1", "app2"]);
    expect(tb.querySelector("[data-tray-chevron]")).toBeTruthy();
    expect(tb.querySelector('[data-item="tray"]')).toBeTruthy(); // Quick settings is still there
    expect(tb.querySelector('[data-toggle="volume"]')).toBeTruthy();
    expect(tb.querySelector('[data-item="tray"] [data-tray-app]')).toBeNull(); // the Quick settings button doesn't cover them
  });

  it("draws a hidden icon nowhere, and no chevron when nothing waits in the overflow", () => {
    set("app1", "hidden"); set("app3", "taskbar"); set("app4", "hidden");
    const { container } = render(<Preview t={make()} />);
    expect(ids(container)).toEqual(["app2", "app3"]);
    expect(container.querySelector("[data-tray-chevron]")).toBeNull();
  });

  it("draws nothing extra when every icon is hidden", () => {
    TRAY_APPS.forEach((a) => set(a.id, "hidden"));
    const { container } = render(<Preview t={make()} />);
    expect(ids(container)).toEqual([]);
    expect(container.querySelector("[data-tray-chevron]")).toBeNull();
  });

  it("stays out when the taskbar doesn't hold the Quick settings item", () => {
    const t = make(); bar(t).props.items = ["start", "apps", "clock"];
    const { container } = render(<Preview t={t} />);
    expect(ids(container)).toEqual([]);
  });
});

describe("the chevron in the full-size view", () => {
  it("is a real button that says whether the overflow is open, and opens it with only the overflow icons", async () => {
    const d = await view(plain());
    const chev = within(d).getByRole("button", { name: "Show hidden icons" });
    expect(chev.getAttribute("aria-expanded")).toBe("false");
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
    fireEvent.click(chev);
    expect(within(d).getByRole("button", { name: "Show hidden icons" }).getAttribute("aria-expanded")).toBe("true");
    const fly = d.querySelector<HTMLElement>('[data-part="overflow"]')!;
    expect(ids(fly)).toEqual(["app3", "app4"]);
    expect(ids(d)).toEqual(["app1", "app2", "app3", "app4"]); // two on the bar, two in the flyout, none twice
    fireEvent.click(fly); // a click inside it keeps it open
    expect(d.querySelector('[data-part="overflow"]')).toBeTruthy();
    fireEvent.click(within(d).getByRole("button", { name: "Show hidden icons" })); // a second press closes it
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
  });

  it("covers what's under it like every other panel: no dock or app button can be pressed through the flyout", async () => {
    const d = await view("catppuccin-mocha");
    expect(within(d).queryAllByRole("button", { name: /^Dock icon/ }).length).toBeGreaterThan(0);
    fireEvent.click(within(d).getByRole("button", { name: "Show hidden icons" }));
    await waitFor(() => expect(within(d).queryAllByRole("button", { name: /^Dock icon|^Open an app$/ })).toHaveLength(0));
  });

  it("closes on a click on the desktop, and on Escape with focus back on the chevron, and the view stays", async () => {
    const d = await view(plain());
    fireEvent.click(within(d).getByRole("button", { name: "Show hidden icons" }));
    fireEvent.click(d.querySelector("figure")!);
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
    const chev = within(d).getByRole("button", { name: "Show hidden icons" });
    chev.focus(); fireEvent.click(chev);
    expect(d.querySelector('[data-part="overflow"]')).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await frames();
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
    expect(document.activeElement).toBe(within(d).getByRole("button", { name: "Show hidden icons" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("works in the pills look too, and has no button when the overflow is empty", async () => {
    const d = await view(pills());
    fireEvent.click(within(d).getByRole("button", { name: "Show hidden icons" }));
    expect(ids(d.querySelector('[data-part="overflow"]')!)).toEqual(["app3", "app4"]);
    cleanup();
    set("app3", "hidden"); set("app4", "hidden");
    const e = await view(pills());
    expect(within(e).queryByRole("button", { name: "Show hidden icons" })).toBeNull();
  });

  it("leaves Quick settings and the volume slider working, and one popup at a time", async () => {
    const d = await view(plain());
    fireEvent.click(within(d).getByRole("button", { name: "Show hidden icons" }));
    fireEvent.click(within(d).getByRole("button", { name: "Quick settings" }));
    expect(d.querySelector('[data-part="tray"]')).toBeTruthy();
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
    fireEvent.click(d.querySelector("figure")!);
    expect(within(d).getByRole("slider", { name: "Volume" })).toBeTruthy();
    fireEvent.wheel(within(d).getByRole("slider", { name: "Volume" }), { deltaY: -100 });
    expect(within(d).getByRole("slider", { name: "Volume" }).getAttribute("aria-valuenow")).toBe("52");
    fireEvent.click(within(d).getByRole("button", { name: "Start" }));
    expect(d.querySelector('[data-part="overflow"]')).toBeNull();
  });
});

describe("the Tray page's sample icons section", () => {
  async function page() {
    useDraft.setState({ baseId: "catppuccin-mocha", draft: templateById("catppuccin-mocha"), undo: null, parkedClock: null, past: [], future: [] });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/tray"] })} />);
    return screen.findByRole("heading", { level: 3, name: "Other apps' icons" });
  }

  it("says plainly these are samples, and lists each one with its place", async () => {
    await page();
    const sec = screen.getByRole("group", { name: "Other apps' icons" });
    expect(sec.textContent).toMatch(/sample icons/i);
    expect(sec.textContent).toMatch(/native app/i);
    for (const a of TRAY_APPS) expect((within(sec).getByRole("combobox", { name: `${a.label}: where it shows` }) as HTMLSelectElement).value).toBe(a.start);
    expect(within(sec).getAllByRole("option", { name: "On the taskbar" })).toHaveLength(4);
    expect(within(sec).getAllByRole("option", { name: "In the overflow" })).toHaveLength(4);
    expect(within(sec).getAllByRole("option", { name: "Hidden" })).toHaveLength(4);
  });

  it("says when the theme has no taskbar to show them on", async () => {
    await page();
    expect(document.querySelector("[data-no-taskbar]")).toBeNull(); // Catppuccin Mocha has one
    cleanup();
    useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city") });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/tray"] })} />);
    await screen.findByRole("heading", { level: 3, name: "Other apps' icons" });
    expect(document.querySelector("[data-no-taskbar]")!.textContent).toMatch(/no taskbar/);
  });

  it("changing a place saves it and redraws the preview", async () => {
    await page();
    const pick = screen.getByRole("combobox", { name: "Sample app 1: where it shows" });
    fireEvent.change(pick, { target: { value: "hidden" } });
    expect(useTrayApps.getState().place.app1).toBe("hidden");
    expect(JSON.parse(localStorage.getItem("tray-apps")!).app1).toBe("hidden");
    expect(ids(document.body)).toEqual(["app2"]);
  });
});
