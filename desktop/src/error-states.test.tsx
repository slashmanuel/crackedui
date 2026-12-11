import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { Theme } from "./schema/theme";
import { templateById, useDraft, useDraftSaving } from "./theme-state";
import { usePictures } from "./pictures";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.clear(); localStorage.setItem("crackedui.welcome", "done");
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
  useDraftSaving.setState({ ok: true });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
async function open(path: string) {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
}
const noClipboard = () => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
const accent = (v: string) => act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = v; }));

describe("storage full or blocked", () => {
  it("says the changes aren't being saved, offers the theme file, and goes away once saving works again", async () => {
    await open("/customize");
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    accent("#ff7a59");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Your changes aren't being saved");
    noClipboard();
    fireEvent.click(within(alert).getByRole("button", { name: "Copy as text" }));
    expect(await within(alert).findByRole("link", { name: "Developer tools" })).toBeTruthy(); // no clipboard: where to copy it by hand
    full.mockRestore();
    accent("#5cd2ff");
    await waitFor(() => expect(screen.queryByText(/Your changes aren't being saved/)).toBeNull());
  });

  it("changing light or dark still works when storage is blocked", async () => {
    const { usePrefs } = await import("./prefs");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("blocked", "SecurityError"); });
    expect(() => usePrefs.getState().setMode("light")).not.toThrow();
    expect(usePrefs.getState().mode).toBe("light");
  });
});

describe("a picture that isn't on this computer", () => {
  function lostPicture(): Theme {
    const t = structuredClone(templateById("midnight-city")), a = t.assets.find((x) => x.id === t.displays[0].wallpaper.asset)!;
    a.file = "holiday.jpg"; a.sha256 = "a".repeat(64);
    return t;
  }
  it("Quick edit and What's inside say why the background is a plain colour, and how to fix it", async () => {
    await waitFor(() => expect(usePictures.getState().ready).toBe(true));
    useDraft.setState({ draft: lostPicture() });
    await open("/customize");
    expect(screen.getByText(/This theme's picture, holiday\.jpg, isn't on this computer/)).toBeTruthy();
    cleanup();
    await open("/dashboard");
    expect(screen.getByText(/Its picture, holiday\.jpg, isn't on this computer/)).toBeTruthy();
  });

  it("a picture you have says nothing", async () => {
    await open("/customize");
    expect(screen.queryByText(/isn't on this computer/)).toBeNull();
  });
});

describe("no clipboard", () => {
  it("Developer tools says, on screen, where to copy the file by hand", async () => {
    noClipboard();
    await open("/devtools");
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    const said = await screen.findByText("Copying was blocked. Select the text in the file view instead.");
    expect(said.className).not.toContain("sr-only"); // seen, not only heard
  });
});

describe("Developer tools with trouble", () => {
  it("opens even when storage can't be read", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new DOMException("blocked", "SecurityError"); });
    await open("/devtools");
    expect(screen.getByRole("heading", { level: 1, name: "Developer tools" })).toBeTruthy();
  });

  it("a dropped file that can't be read says so", async () => {
    await open("/devtools");
    const broken = { name: "theme.json", size: 10, text: () => Promise.reject(new Error("unreadable")) };
    fireEvent.drop(screen.getByRole("textbox", { name: "Theme file to check" }), { dataTransfer: { files: [broken], types: ["Files"] } });
    expect(await screen.findByText(/theme\.json couldn't be read/)).toBeTruthy();
  });
});

describe("a cursor that isn't on this computer", () => {
  it("the Cursor page names the file, says what shows instead, and points to the fix", async () => {
    await waitFor(() => expect(usePictures.getState().ready).toBe(true));
    act(() => useDraft.getState().edit((d) => { d.assets.push({ id: "my-arrow", kind: "cursor", file: "arrow.cur", sha256: "b".repeat(64), bytes: 14 }); d.cursor = { arrow: "my-arrow" }; }));
    await open("/cursor");
    expect(await screen.findByText("arrow.cur isn't on this computer, so Windows' own cursor is used. Pick another, or add it with Add files.")).toBeTruthy();
  });
});
