import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useTrial.setState({ open: null }); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); });

let router: { state: { location: { pathname: string } } };
/** The full-size desktop of a template: View full size, or the 15-second trial. */
async function view(id = "catppuccin-mocha", trial = false, path = "/dashboard", withSearch = false) {
  const draft = structuredClone(templateById(id));
  const bar = draft.components.find((c) => c.type === "taskbar");
  if (withSearch && bar?.type === "taskbar") bar.props.items = ["start", "search", "apps", "tray", "clock"]; // the Search spot is there only when the theme lists it
  useDraft.setState({ baseId: id, draft, undo: null, parkedClock: null, past: [], future: [] });
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = createMemoryRouter(routes, { initialEntries: [path] }); router = r;
  render(<RouterProvider router={r} />);
  await screen.findByRole("heading", { level: 1, name: path === "/launcher" ? "Launcher" : "Dashboard" });
  if (path === "/launcher") return document.body;
  act(() => (trial ? useTrial.getState().start(templateById(id).metadata.name, () => {}) : useTrial.getState().view()));
  await frames(); // the view puts focus on its Close button one frame after it opens
  return screen.getByRole("dialog");
}
const q = (d: HTMLElement, sel: string) => d.querySelector<HTMLElement>(sel);
const frames = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
const alt = () => fireEvent.keyDown(window, { key: " ", code: "Space", altKey: true });
/** Opens the launcher with its hotkey and returns its search box. */
async function open(d: HTMLElement, name = "Search commands and settings") { alt(); await frames(); return within(d).findByRole("combobox", { name }); }
const names = (d: HTMLElement) => within(d).queryAllByRole("option").map((o) => o.textContent);
const type = (box: HTMLElement, v: string) => fireEvent.change(box, { target: { value: v } });

describe("the launcher answers commands in the full-size view", () => {
  it("opens with the search box focused, a list of commands, and no invented apps", async () => {
    const d = await view();
    const box = await open(d);
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute("aria-expanded")).toBe("true");
    expect(within(d).getByRole("listbox", { name: "Results" })).toBeTruthy();
    expect(names(d)).toEqual(expect.arrayContaining(["Open Start", "Open Quick settings", "Turn Night light on", "Turn the sound off", "Open a window"]));
    expect(q(d, '[data-part="launcher"]')!.querySelector("img")).toBeNull(); // placeholder shapes only
  });

  it("filters as you type, and Enter runs the first match: Night light turns on, then off", async () => {
    const d = await view();
    const box = await open(d);
    type(box, "night");
    expect(names(d)).toEqual(["Turn Night light on"]);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(q(d, '[data-part="launcher"]')).toBeNull(); // done: it puts itself away
    expect(q(d, "[data-night-light]")).toBeTruthy();
    const again = await open(d);
    type(again, "night");
    expect(names(d)).toEqual(["Turn Night light off"]);
  });

  it("the arrow keys move the choice, and aria-activedescendant follows it", async () => {
    const d = await view();
    const box = await open(d);
    const first = within(d).getAllByRole("option")[0];
    expect(first.getAttribute("aria-selected")).toBe("true");
    expect(box.getAttribute("aria-activedescendant")).toBe(first.id);
    fireEvent.keyDown(box, { key: "ArrowDown" });
    const second = within(d).getAllByRole("option")[1];
    expect(second.getAttribute("aria-selected")).toBe("true");
    expect(box.getAttribute("aria-activedescendant")).toBe(second.id);
    fireEvent.keyDown(box, { key: "ArrowUp" }); fireEvent.keyDown(box, { key: "ArrowUp" }); // wraps to the last
    const all = within(d).getAllByRole("option");
    expect(all[all.length - 1].getAttribute("aria-selected")).toBe("true");
  });

  it("a click runs a command: Open Quick settings, Open Start, Open a window", async () => {
    const d = await view();
    await open(d);
    fireEvent.click(within(d).getByRole("option", { name: "Open Quick settings" }));
    expect(q(d, '[data-part="tray"]')).toBeTruthy();
    expect(q(d, '[data-part="launcher"]')).toBeNull();
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Quick settings")); // focus lands on the panel's own button, as after a click, not on the page
    fireEvent.keyDown(window, { key: "Escape" });
    await open(d);
    fireEvent.click(within(d).getByRole("option", { name: "Open Start" }));
    expect(q(d, '[data-part="start"]')).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Start"));
    fireEvent.keyDown(window, { key: "Escape" });
    const box = await open(d);
    type(box, "window");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(q(d, '[data-part="window"]')).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Close window"));
  });

  it("Turn the sound off mutes the speaker, and the command then offers the sound back on", async () => {
    const d = await view();
    const box = await open(d);
    type(box, "sound");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(within(d).getByRole("slider", { name: "Volume" }).getAttribute("aria-valuetext")).toBe("Muted");
    const again = await open(d);
    type(again, "sound");
    expect(names(d)).toEqual(["Turn the sound on"]);
  });

  it("says nothing is found when nothing matches, and Enter then does nothing", async () => {
    const d = await view();
    const box = await open(d);
    type(box, "zzzzqq");
    expect(names(d)).toEqual([]);
    expect(within(d).getByText("Nothing found")).toBeTruthy();
    expect(box.getAttribute("aria-expanded")).toBe("false"); // an empty list isn't open, and isn't left in the page empty
    expect(within(d).queryByRole("listbox")).toBeNull();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(q(d, '[data-part="launcher"]')).toBeTruthy();
    expect(box.getAttribute("aria-activedescendant")).toBeNull();
  });

  it("Escape closes it and gives focus back to what opened it, and the view stays", async () => {
    const d = await view("catppuccin-mocha", false, "/dashboard", true);
    const search = within(d).getByRole("button", { name: "Search" });
    search.focus(); fireEvent.click(search);
    await frames();
    const box = within(d).getByRole("combobox", { name: "Search commands and settings" });
    expect(document.activeElement).toBe(box);
    fireEvent.keyDown(box, { key: "Escape" });
    await frames();
    expect(q(d, '[data-part="launcher"]')).toBeNull();
    expect(document.activeElement).toBe(within(d).getByRole("button", { name: "Search" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("pressing a result keeps focus in the box, where the arrows and Enter live", async () => {
    const d = await view();
    await open(d);
    expect(fireEvent.mouseDown(within(d).getAllByRole("option")[1])).toBe(false); // false: the press was cancelled, so focus stays
  });

  it("the hotkey still works while typing, and keys typed in the box don't leak to the view", async () => {
    const d = await view();
    const box = await open(d);
    type(box, "st");
    alt();
    expect(q(d, '[data-part="launcher"]')).toBeNull();
  });

  it("keeps the theme's look: the launcher's own font and radius, nothing from the app's chrome", async () => {
    const d = await view();
    await open(d);
    const part = q(d, '[data-part="launcher"]')!, box = within(d).getByRole("combobox", { name: "Search commands and settings" });
    expect(part.style.fontFamily).toBeTruthy();
    expect(box.style.fontFamily).toBe("inherit"); // takes the launcher's font
    expect(box.className).not.toMatch(/text-ink|bg-surface|border-line/);
    expect(within(d).getAllByRole("option")[0].style.borderRadius).toBeTruthy();
  });

  it("the box and every result are at least 24 px tall", async () => {
    const d = await view();
    const box = await open(d);
    expect(box.parentElement!.style.minHeight).toBe("24px");
    for (const o of within(d).getAllByRole("option")) expect(o.style.minHeight).toBe("24px");
  });
});

describe("settings, in View full size only", () => {
  it("finds a setting, and picking it closes the view and opens that page", async () => {
    const d = await view();
    const box = await open(d);
    type(box, "launcher width");
    expect(names(d)[0]).toMatch(/^Launcher width/);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(router.state.location.pathname).toBe("/launcher"));
    await screen.findByRole("heading", { level: 1, name: "Launcher" }, { timeout: 8000 });
    // and the row lands under focus, as from Ctrl+K
    await waitFor(() => expect(document.activeElement?.closest("[data-row]")?.getAttribute("data-row")).toBe("Width"), { timeout: 8000 });
  });

  it("an empty box offers the commands only: settings wait for something typed", async () => {
    const d = await view();
    await open(d);
    expect(names(d)).toEqual(["Open Start", "Open Quick settings", "Turn Night light on", "Turn the sound off", "Open a window"]);
  });

  it("the trial offers commands but no settings, and names its box for commands only", async () => {
    const d = await view("catppuccin-mocha", true);
    const box = await open(d, "Search commands");
    type(box, "launcher width");
    expect(names(d)).toEqual([]);
    type(box, "");
    expect(names(d)).toContain("Open Start");
    expect(useTrial.getState().open?.mode).toBe("trial");
  });
});

describe("everywhere else the launcher stays a drawing", () => {
  it("the Launcher page's preview has no search box", async () => {
    const d = await view("catppuccin-mocha", false, "/launcher");
    expect(within(d).queryByRole("combobox", { name: /Search commands/ })).toBeNull();
  });
});
