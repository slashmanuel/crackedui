import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { early } from "./palette-gate";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { SETTINGS } from "./settings-index";
import { useMatchWall } from "./match-wall";
import { useScreenFit } from "./screen-fit";

// idle time is under the test's control: the palette's code loads when a test lets the browser go idle
const idle = vi.hoisted(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  const waiting: (() => void)[] = [];
  Object.assign(window, { requestIdleCallback: (f: () => void) => waiting.push(f), cancelIdleCallback: () => {} });
  return waiting;
});
beforeEach(() => { localStorage.clear(); useLibrary.setState({ items: [] }); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function app(path = "/dashboard") {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  act(() => idle.splice(0).forEach((f) => f()));
  await waitFor(() => expect(early.live).toBe(true));
  return router;
}
const box = () => screen.getByRole("combobox", { name: /Search pages, actions and settings/ });
const type = (q: string) => fireEvent.change(box(), { target: { value: q } });
const enter = () => fireEvent.keyDown(box(), { key: "Enter" });

describe("the command palette", () => {
  // first in the file, so the palette's code hasn't loaded yet
  it("opens on the first Ctrl+K before its code has arrived, with what was typed straight after", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    await screen.findByRole("heading", { level: 1 });
    expect(early.live).toBe(false);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    for (const key of "arenx") fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key: "Backspace" });
    fireEvent.keyDown(window, { key: "a" });
    expect(fireEvent.keyDown(window, { key: "Enter" })).toBe(false); // kept from the page, which would press what has focus
    expect(fireEvent.keyDown(window, { key: "Tab" })).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull(); // still arriving
    expect((await screen.findByRole("combobox", { name: /Search pages, actions and settings/ }) as HTMLInputElement).value).toBe("arena");
    expect(screen.getAllByRole("option")[0].textContent).toMatch(/Start from Arena/);
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect((box() as HTMLInputElement).value).toBe(""); // the next open starts empty
  });

  it("opens with Ctrl+K, goes to a page, and Escape closes it and gives focus back", async () => {
    const router = await app();
    screen.getByRole("textbox", { name: "Find a page" }).focus();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();
    type("files"); enter();
    await waitFor(() => expect(router.state.location.pathname).toBe("/assets")); // the page loads on first open
    expect(screen.queryByRole("dialog")).toBeNull();

    screen.getByRole("textbox", { name: "Find a page" }).focus();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Find a page" }));
  });

  it("switches template, then undoes it, from the same box", async () => {
    await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("arena");
    expect(screen.getAllByRole("option")[0].textContent).toMatch(/Start from Arena/);
    enter();
    expect(useDraft.getState().baseId).toBe("arena");
    expect(screen.getAllByText(/Switched to Arena/).length).toBeGreaterThan(0);
    type("undo"); enter();
    expect(useDraft.getState().baseId).toBe("midnight-city");
  });

  it("sends what matches nothing to the helper, as one undo step", async () => {
    await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("dock on the left and pink");
    const opts = screen.getAllByRole("option");
    expect(opts[opts.length - 1].textContent).toMatch(/dock on the left and pink/);
    fireEvent.keyDown(box(), { key: "ArrowUp" }); // wraps to the last option
    enter();
    const s = useDraft.getState();
    expect(s.draft.designTokens.color.accent).toBe("#ff5fa2");
    expect(s.past).toHaveLength(1);
  });

  it("a click runs an option and keeps the keyboard working", async () => {
    await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    box().focus(); // the palette focuses it on the next frame; jsdom doesn't run frames here
    type("arena");
    const opt = screen.getAllByRole("option")[0];
    expect(document.getElementById(box().getAttribute("aria-activedescendant")!)).toBe(opt);
    fireEvent.mouseDown(opt); fireEvent.click(opt);
    expect(useDraft.getState().baseId).toBe("arena");
    expect(document.activeElement).toBe(box());
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("saves the working theme to the library", async () => {
    await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("save"); enter();
    expect(useLibrary.getState().items.map((x) => x.theme.metadata.name)).toEqual(["My Midnight City"]);
    expect(useDraft.getState().draft.metadata.id).toBe(useLibrary.getState().items[0].id);
  });

  const rowOfFocus = () => document.activeElement?.closest("[data-row]")?.getAttribute("data-row");
  const pick = (q: string) => { fireEvent.keyDown(window, { key: "k", ctrlKey: true }); type(q); enter(); };

  it("finds a setting, opens its page and puts focus on the control", async () => {
    const router = await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("icon size");
    expect(screen.getByRole("option", { name: /Dock icon size/ }).closest('[role="group"]')!.textContent).toMatch(/^Settings/);
    enter();
    await waitFor(() => expect(router.state.location.pathname).toBe("/customize"));
    await waitFor(() => expect(rowOfFocus()).toBe("Icon size"));
  });

  it("lands on the new page's row, not a row with the same label on the page being left", async () => {
    useDraft.setState({ baseId: "catppuccin-mocha", draft: templateById("catppuccin-mocha") }); // has a taskbar
    const router = await app("/customize"); // Quick edit has its own Position rows
    pick("taskbar position");
    await waitFor(() => expect(router.state.location.pathname).toBe("/taskbar"));
    await waitFor(() => expect(rowOfFocus()).toBe("Position"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Taskbar");
    expect(document.activeElement!.closest("section")!.getAttribute("aria-label")).toBe("Taskbar settings");
  });

  it("keeps focus on the control when its row is already on screen", async () => {
    await app("/customize");
    pick("dock icon size");
    await waitFor(() => expect(rowOfFocus()).toBe("Icon size"));
    await new Promise((r) => setTimeout(r, 100));
    expect(rowOfFocus()).toBe("Icon size"); // the palette closing doesn't take it back
  });

  it("lands on the switch that turns a part on when the part is off", async () => {
    await app(); // Midnight City has no taskbar
    pick("taskbar height");
    await waitFor(() => expect(rowOfFocus()).toBe("Show the taskbar"));
  });

  it("drops an older jump when a newer one starts", async () => {
    const { focusRow } = await import("./settings-index");
    await app("/customize");
    focusRow("Accent", 0, undefined, "Nowhere"); // waits for a page that never comes
    focusRow("Icon size", 0, undefined, "Quick edit");
    await waitFor(() => expect(rowOfFocus()).toBe("Icon size"));
    await new Promise((r) => setTimeout(r, 100));
    expect(rowOfFocus()).toBe("Icon size");
  });

  it("changes the mood, names the change, and undoes it", async () => {
    await app();
    const before = useDraft.getState().draft;
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("calmer"); enter();
    expect(screen.getByRole("dialog").textContent).toMatch(/Made it calmer/);
    expect(useDraft.getState().draft).not.toBe(before);
    type("undo"); enter();
    expect(useDraft.getState().draft).toEqual(before);
  });

  it("turns matching the wallpaper on and off, and picks the screen the preview is drawn for", async () => {
    useMatchWall.setState({ on: false });
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    await app();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    type("match the accent"); enter();
    expect(useMatchWall.getState().on).toBe(true);
    type("stop matching"); enter();
    expect(useMatchWall.getState().on).toBe(false);
    type("ultrawide"); enter();
    expect(useScreenFit.getState().shape).toBe("21:9");
  });
});

// each entry's row must be on its page under that label, so the index can't point at a control that moved or was renamed
describe("the settings index", () => {
  const has = (row: string, nth = 0) => document.querySelectorAll(`[data-row="${row}"]`).length > nth;
  it.each(SETTINGS.map((s) => [s.name, s] as const))("%s is on its page, or behind the switch that turns its part on", async (_, s) => {
    await app(`/${s.page}`);
    await waitFor(() => expect(has(s.row, s.nth) || (!!s.gate && has(s.gate))).toBe(true), { timeout: 3000 });
  });

  it.each(SETTINGS.filter((s) => s.gate).map((s) => [s.name, s] as const))("%s is there once its part is on", async (_, s) => {
    await app(`/${s.page}`);
    await waitFor(() => expect(has(s.row, s.nth) || has(s.gate!)).toBe(true), { timeout: 3000 });
    if (!has(s.row, s.nth)) { const sw = document.querySelector<HTMLInputElement>(`[data-row="${s.gate}"] input`)!; fireEvent.click(sw); }
    await waitFor(() => expect(has(s.row, s.nth)).toBe(true), { timeout: 3000 });
  });
});
