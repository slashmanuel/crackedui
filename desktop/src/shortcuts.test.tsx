import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";
import { matches, SHORTCUTS, shortcutsHere } from "./shortcuts";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.setItem("crackedui.welcome", "done");
  useTrial.setState({ open: null });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const asMac = () => vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

describe("keyboard shortcuts", () => {
  it("? opens a searchable list, Escape closes it and puts focus back", async () => {
    await open("/settings");
    const btn = (await screen.findAllByRole("button"))[0]; btn.focus();
    fireEvent.keyDown(btn, { key: "?" });
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(within(dialog).getAllByRole("term")).toHaveLength(shortcutsHere().length);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find a shortcut" }), { target: { value: "undo" } });
    expect(within(dialog).getAllByRole("term").map((t) => t.textContent)).toEqual(["Undo the last change to your theme"]);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find a shortcut" }), { target: { value: "zzz" } });
    expect(within(dialog).getByText(/No shortcut for "zzz"/)).toBeTruthy();
    fireEvent.keyDown(within(dialog).getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it("stays the only dialog: Ctrl+K and Ctrl+Z wait, and Escape works after a click on the list", async () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; });
    await open("/settings");
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    fireEvent.keyDown(document.body, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog", { name: "Command palette" })).toBeNull();
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(useDraft.getState().draft.designTokens.color.accent).toBe("#123456");
    (document.activeElement as HTMLElement).blur(); // a click on the list text leaves focus nowhere
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("typing ? in a text box types it, and ? does nothing while a trial is open", async () => {
    await open("/dashboard");
    const box = await screen.findByRole("textbox", { name: "Find a page" });
    fireEvent.keyDown(box, { key: "?" });
    expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).toBeNull();
    useTrial.getState().view();
    fireEvent.keyDown(document.body, { key: "?" });
    expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).toBeNull();
  });

  it("Settings shows the same list, and the palette offers it with its key", async () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; }); // so Undo is offered
    await open("/settings");
    expect(await screen.findByText("Show this list")).toBeTruthy();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const keys = await screen.findByRole("option", { name: /Keyboard shortcuts/ }); // the palette's code may still be arriving
    expect(keys.textContent).toContain("?");
    expect(screen.getByRole("option", { name: /^Undo/ }).textContent).toContain("Ctrl+Z");
  });

  it("names the keys a Mac has, and keeps rows to the system that has that key", async () => {
    expect(shortcutsHere().some((s) => s.keys.flat().includes("Menu"))).toBe(true); // Windows: the menu key
    expect(shortcutsHere().some((s) => s.only === "mac")).toBe(false);
    asMac();
    expect(shortcutsHere().some((s) => s.keys.flat().includes("Menu"))).toBe(false);
    expect(shortcutsHere().filter((s) => matches(s, "cmd z")).map((s) => s.what)).toEqual(["Undo the last change to your theme", "Redo"]);
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; });
    await open("/settings");
    const btn = (await screen.findAllByRole("button"))[0]; btn.focus();
    fireEvent.keyDown(btn, { key: "?" });
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    const undo = within(dialog).getByText("Undo the last change to your theme").closest("div")!;
    expect(undo.querySelector("dd")!.textContent).toBe("⌘+Z");
    expect(undo.querySelector("kbd")!.getAttribute("aria-label")).toBe("Command"); // said as a word, not a symbol
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find a shortcut" }), { target: { value: "zzz" } });
    expect(within(dialog).getByText(/No shortcut for "zzz"\. ⌘K searches everything else\./)).toBeTruthy();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find a shortcut" }), { target: { value: "" } });
    expect(within(dialog).queryByText("Open the picked part's menu")).toBeNull(); // Shift+F10 needs Fn on a Mac: Control-click is the way
    const redo = within(dialog).getByText("Redo").closest("div")!;
    expect(redo.querySelector("dd")!.textContent).toBe("⌘+Yor⇧+⌘+Z"); // modifiers in a Mac's order
    const ctrlClick = within(dialog).getByText(/like a right-click/).closest("div")!;
    expect(ctrlClick.querySelector("dd")!.textContent).toBe("⌃+Click"); // the real Control key, not ⌘
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Search everything, Command K" }).textContent).toBe("⌘K");
    fireEvent.keyDown(window, { key: "k", metaKey: true }); // ⌘K opens the palette, which writes Undo the Mac way
    expect((await screen.findByRole("option", { name: /^Undo/ })).textContent).toContain("⌘Z");
  });

  it("gives a Mac its own tiling tips on the Layouts page", async () => {
    await open("/layouts");
    expect(await screen.findByRole("heading", { name: "Snap it in Windows today" })).toBeTruthy();
    cleanup(); asMac();
    await open("/layouts");
    expect(await screen.findByRole("heading", { name: "Tile it on your Mac today" })).toBeTruthy();
    expect([...document.querySelectorAll("kbd")].map((k) => k.textContent)).not.toContain("Win"); // no Windows key on a Mac
  });

  it("finds shortcuts by what they do, where they work, or their keys", () => {
    const studio = shortcutsHere().filter((s) => matches(s, "studio"));
    expect(studio.map((s) => s.what)).toEqual(["Move the picked part: the clock or a widget 1 pixel, a shortcut one place on its grid, the dock or taskbar to that edge",
      "Move the clock or a widget 10 pixels", "Open the picked part's menu"]);
    expect(SHORTCUTS.filter((s) => matches(s, "ctrl z")).map((s) => s.what)).toEqual(["Undo the last change to your theme", "Redo"]);
  });
});
