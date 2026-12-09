import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
}
const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const PARTS = ["/desktop", "/shortcuts", "/taskbar", "/dock", "/launcher", "/start", "/tray", "/windows", "/wallpaper", "/cursor", "/sounds", "/layouts", "/typography"];

describe("the Parts pages share Quick edit's rhythm", () => {
  it.each(PARTS)("%s: one card heading size, nothing under the 12 px floor", async (path) => {
    await open(path);
    const main = document.querySelector("main") ?? document.body;
    for (const h of main.querySelectorAll("h2:not(.sr-only)")) expect(h.className, h.textContent!).toContain("text-[13px]");
    expect(main.querySelector('[class*="text-[11px]"], [class*="text-[10px]"]')).toBeNull();
  });

  it.each(["/desktop", "/shortcuts", "/taskbar", "/dock", "/launcher", "/start", "/tray", "/windows", "/wallpaper"])("%s: settings come straight after the preview, notes after them, in a column as wide as Quick edit's", async (path) => {
    await open(path);
    const settings = await screen.findByRole("region", { name: / settings$/ }), notes = screen.getByRole("link", { name: "Open the Studio" });
    expect(before(settings, notes)).toBe(true); // on one column the switch isn't below the notes
    const grid = settings.closest("[class*='grid-cols-[minmax(0,1fr)_']")!;
    expect(grid.className).toContain("_360px]");
    expect(grid.className).toContain("gap-6"); // Quick edit's space between preview and settings
    expect(settings.parentElement).not.toBe(grid); // a grid cell of its own would stretch to the preview's height
  });

  it("Layouts: the choice before the Windows how-to, and the gap on the shared row", async () => {
    await open("/layouts");
    const pick = screen.getByRole("radiogroup", { name: "Layout" }), snap = screen.getByRole("heading", { name: "Snap it in Windows today" });
    expect(before(pick, snap)).toBe(true);
    const row = document.querySelector('[data-row="Space between windows"]')!;
    expect(row.className).toContain("py-3");
    expect(within(row as HTMLElement).getByRole("radiogroup", { name: "Space between windows" })).toBeTruthy();
  });

  it("Typography has the same undo bar, and Undo takes a font pick back", async () => {
    await open("/typography");
    const was = JSON.stringify(useDraft.getState().draft);
    const other = screen.getAllByRole("radio").find((r) => r.getAttribute("aria-checked") === "false")!;
    fireEvent.click(other);
    expect(JSON.stringify(useDraft.getState().draft)).not.toBe(was);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(JSON.stringify(useDraft.getState().draft)).toBe(was);
  });

  it.each(["/cursor", "/sounds"])("%s: your files come first on one column, as the page says: bring them in, then choose", async (path) => {
    await open(path);
    const add = screen.getByRole("button", { name: "Add files" }), slots = document.getElementById("slots")!;
    expect(before(add, slots)).toBe(true);
    const files = add.closest("section")!;
    expect(files.className).toContain("@3xl:col-start-2"); // back on the right on two columns
  });

  it("Desktop shortcuts: a shortcut's hotkey isn't drawn under the 12 px floor", async () => {
    await open("/shortcuts");
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
    type("Name", "Notes"); type("Where it goes", "C:\\Windows\\notepad.exe");
    fireEvent.change(screen.getByLabelText("Hotkey"), { target: { value: "ctrl+alt+shift+1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));
    const key = (await screen.findAllByText("Ctrl+Alt+Shift+1")).find((e) => e.tagName === "KBD")!;
    expect(key.className).toContain("text-[12px]");
    expect((document.querySelector("main") ?? document.body).querySelector('[class*="text-[11px]"]')).toBeNull();
  });

  it.each(["/cursor", "/sounds"])("%s: rows keep the shared row's padding, and the empty box has the cards' corners", async (path) => {
    await open(path);
    const rows = [...document.querySelectorAll("section[aria-labelledby='slots'] li")];
    expect(rows.length).toBeGreaterThan(0);
    for (const li of rows) expect(li.className).toContain("py-3");
    const empty = (await screen.findByRole("heading", { level: 3 })).parentElement!;
    expect(empty.className).toContain("rounded-xl");
  });
});
