import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeSchema, type LauncherComponent, type Theme } from "./schema/theme";
import every from "../resources/theme-fixtures/valid/format-7-every-part.json";

const APPS = ["Calculator", "Google Chrome", "Notepad", "Paint", "Snipping Tool", "Visual Studio Code"];
const tauri = vi.hoisted(() => ({ calls: [] as [string, Record<string, unknown>][], fail: {} as Record<string, string> }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: vi.fn(async (cmd: string, args: Record<string, unknown> = {}) => {
    tauri.calls.push([cmd, args]);
    if (tauri.fail[cmd]) throw tauri.fail[cmd];
    return cmd === "find_apps" ? APPS : cmd === "work_area" ? { w: 1280, h: 672 } : null;
  }),
}));
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

const theme = (change?: (l: LauncherComponent) => void): Theme => {
  const t = ThemeSchema.parse(structuredClone(every));
  change?.(t.components.find((c): c is LauncherComponent => c.type === "launcher")!);
  return t;
};
const open = async (t: Theme = theme()) => {
  localStorage.setItem("crackedui.parts", JSON.stringify(t));
  const { LauncherWindow } = await import("./launcher-window");
  render(<LauncherWindow />);
  await waitFor(() => expect(tauri.calls.some(([c]) => c === "find_apps")).toBe(true));
  return screen.getByRole("combobox", { name: "Search apps" });
};
beforeEach(() => { tauri.calls = []; tauri.fail = {}; localStorage.clear(); });
afterEach(cleanup);

describe("finding an app", () => {
  it("puts names that start with the words first, then names with a word that does", async () => {
    const { matches } = await import("./launcher-window");
    expect(matches(APPS, "s", 8).map((i) => APPS[i])).toEqual(["Snipping Tool", "Visual Studio Code"]);
    expect(matches(APPS, "co", 8).map((i) => APPS[i])).toEqual(["Visual Studio Code"]);
    expect(matches(APPS, "  ", 8)).toEqual([]);
    expect(matches(APPS, "o", 2)).toHaveLength(2); // never more than the theme's number of results
  });

  it("opens the app picked with the keys, by its place in the list Rust gave, never by a path", async () => {
    const box = await open();
    fireEvent.change(box, { target: { value: "p" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["PPaint", "NNotepad", "SSnipping Tool"]); // starts with it, then has it
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(tauri.calls.filter(([c]) => c === "open_app")).toEqual([["open_app", { i: APPS.indexOf("Notepad") }]]));
  });

  it("searches the web only when the theme turns it on, with what was typed", async () => {
    const box = await open(theme((l) => { l.props.webSearch = true; }));
    fireEvent.change(box, { target: { value: "weather venice" } });
    fireEvent.click(screen.getByRole("option", { name: /Search the web for "weather venice"/ }));
    await waitFor(() => expect(tauri.calls.filter(([c]) => c === "search_web")).toEqual([["search_web", { q: "weather venice" }]]));
    cleanup();
    const quiet = await open(theme((l) => { l.props.webSearch = false; }));
    fireEvent.change(quiet, { target: { value: "weather venice" } });
    expect(screen.queryByRole("option", { name: /Search the web/ })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe('No app called "weather venice"');
  });

  it("says when an app won't open, and Escape puts the launcher away", async () => {
    tauri.fail = { open_app: "that app isn't in the Start menu any more" };
    const box = await open();
    fireEvent.change(box, { target: { value: "notepad" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByText("that app isn't in the Start menu any more")).toBeTruthy();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(tauri.calls.map(([c]) => c)).toContain("hide_launcher");
  });
});

describe("pressing the hotkey again", () => {
  it("opens an empty search at once, without reloading, and reads the Start menu again behind it", async () => {
    const box = await open();
    fireEvent.change(box, { target: { value: "paint" } });
    tauri.calls = [];
    act(() => { (window as { launcherReset?: () => void }).launcherReset!(); }); // what src-tauri/src/launcher.rs runs on the hotkey
    expect((box as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(box);
    expect(tauri.calls.map(([c]) => c)).toEqual(["find_apps"]);
    expect(screen.queryByText("Reading your Start menu…")).toBeNull(); // the last list stays while the new one is read
  });

  it("the status line sits outside the list, where screen readers read it", async () => {
    await open();
    expect(screen.getByRole("status").closest('[role="listbox"]')).toBeNull();
  });
});

describe("the launcher's hotkey on Apply", () => {
  it("registers the theme's hotkey with a window the launcher's full size, and takes it away with the theme", async () => {
    const { hideParts, launcherHeight, showParts } = await import("./part-windows");
    const t = theme();
    await showParts(t);
    const [, set] = tauri.calls.find(([c]) => c === "set_launcher")!;
    const l = t.components.find((c): c is LauncherComponent => c.type === "launcher")!;
    expect(set.hotkey).toBe(l.props.hotkey);
    expect(set.place).toMatchObject({ h: launcherHeight(l) + 48, w: l.props.width + 48 });
    tauri.calls = [];
    await hideParts();
    expect(tauri.calls).toContainEqual(["set_launcher", {}]);
  });
});
