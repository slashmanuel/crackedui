import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme } from "./schema/theme";
import { useTrial } from "./trial";
import { SETTINGS } from "./settings-index";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never;
beforeEach(() => { localStorage.clear(); localStorage.setItem("crackedui.welcome", "done"); useTrial.setState({ open: null }); load("midnight-city"); });
afterEach(cleanup);

const load = (id: string) => useDraft.setState({ baseId: id, draft: templateById(id), undo: null, parkedClock: null, past: [], future: [] });
const draft = () => useDraft.getState().draft;
async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/system"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Windows look" });
  return screen.getByRole("region", { name: "Windows look settings" });
}
const radio = (box: HTMLElement, group: string, name: string) => within(within(box).getByRole("radiogroup", { name: group })).getByRole("radio", { name });

describe("the Windows look page", () => {
  it("sets light or dark, and Custom splits Windows from apps, each change a valid format 7 theme", async () => {
    const box = await open(), before = draft().schemaVersion;
    expect(radio(box, "Light or dark", "Leave as is")).toHaveProperty("checked", true);
    fireEvent.click(radio(box, "Light or dark", "Dark"));
    expect(draft().system).toEqual({ appearance: { windows: "dark", apps: "dark" } });
    expect(draft().schemaVersion).toBe(7);
    fireEvent.click(radio(box, "Light or dark", "Custom"));
    expect(draft().system?.appearance).toEqual({ windows: "dark", apps: "light" }); // Custom starts different, or it would read as Dark
    fireEvent.click(radio(box, "App mode", "Dark"));
    expect(radio(box, "Light or dark", "Dark")).toHaveProperty("checked", true); // the same two again is plain Dark
    expect(checkTheme(draft()).ok).toBe(true);
    fireEvent.click(radio(box, "Light or dark", "Leave as is"));
    expect(draft().system).toBeUndefined();
    expect(draft().schemaVersion).toBe(before); // nothing left: the file goes back to the format it had
  });

  it("the accent starts linked to the theme's accent, and the lock screen starts as the wallpaper, listed once", async () => {
    const box = await open();
    fireEvent.click(within(box).getByRole("switch", { name: "Set the Windows accent" }));
    expect(draft().system?.accent).toBe("{color.accent}");
    fireEvent.click(within(box).getByRole("switch", { name: "Set the lock screen picture" }));
    expect(draft().system?.lockScreen).toBe(draft().displays[0].wallpaper.asset);
    expect(draft().assets.filter((a) => a.kind === "image")).toHaveLength(1);
    expect(within(box).getByRole("figure", { name: "Lock screen preview" })).toBeTruthy();
    const other = templateById("cloud-nine").metadata.name;
    fireEvent.click(within(within(box).getByRole("radiogroup", { name: "Lock screen picture" })).getByRole("radio", { name: other }));
    expect(draft().assets.filter((a) => a.kind === "image")).toHaveLength(2);
    expect(draft().assets.find((a) => a.id === draft().system?.lockScreen)?.sha256).toBe(templateById("cloud-nine").assets[0].sha256);
    expect(checkTheme(draft()).ok).toBe(true);
    fireEvent.click(within(box).getByRole("switch", { name: "Set the lock screen picture" }));
    fireEvent.click(within(box).getByRole("switch", { name: "Set the Windows accent" }));
    expect(draft().system).toBeUndefined();
    expect(draft().assets.filter((a) => a.kind === "image")).toHaveLength(1);
  });

  it("Save for Windows downloads a theme pack named after the theme, and says plainly when the wallpaper isn't here", async () => {
    const fetched: string[] = [], clicked: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => { fetched.push(u); return new Response(new Uint8Array([0xff, 0xd8, 0xff])); }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download); });
    const box = await open();
    fireEvent.click(within(box).getByRole("button", { name: "Save for Windows" }));
    expect(await within(box).findByText("Saved midnight-city.deskthemepack. Open it on a Windows PC to switch to this theme.")).toBeTruthy();
    expect(clicked).toEqual(["midnight-city.deskthemepack"]);
    expect(fetched).toEqual(["/wallpapers/midnight-city.jpg"]); // the full-size picture, not the small copy
    cleanup(); clicked.length = 0;
    useDraft.getState().edit((d) => { const a = d.assets.find((x) => x.id === d.displays[0].wallpaper.asset)!; a.sha256 = "c".repeat(64); a.file = "mine.png"; });
    const again = await open();
    fireEvent.click(within(again).getByRole("button", { name: "Save for Windows" }));
    expect(await within(again).findByText(/This theme's wallpaper, mine\.png, isn't on this computer/)).toBeTruthy();
    expect(clicked).toEqual([]);
    click.mockRestore(); vi.unstubAllGlobals();
  });

  it("Ctrl+K finds each of its settings by a row the page really has", async () => {
    const box = await open();
    for (const s of SETTINGS.filter((x) => x.page === "system")) expect(box.querySelector(`[data-row="${s.row}"]`), s.name).toBeTruthy();
  });
});
