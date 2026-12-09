import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { BUILT_IN, setWallpaperTo } from "./pictures";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
// jsdom can't read pixels, so a picture of your own is orange and blue here
vi.mock("./wall-colours", async (real) => ({ ...(await real<typeof import("./wall-colours")>()), wallColours: async (_t: unknown, _u: unknown, known?: string[]) => ({ colours: known ?? ["#ff8800", "#2266ff"], accent: known?.[0] ?? "#ff8800" }) }));
const { useMatchWall } = await import("./match-wall");

const mine = { ...BUILT_IN[0].asset, id: "pic-mine", sha256: "a".repeat(64), file: "mine.jpg" };
const accent = () => useDraft.getState().draft.designTokens.color.accent;
beforeEach(() => { localStorage.clear(); useMatchWall.setState({ on: false }); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);
const open = async () => {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/customize"] })} />);
  await screen.findByRole("heading", { level: 1 });
};

describe("Match the wallpaper, in Quick edit", () => {
  it("starts off; turning it on sets the wallpaper's accent in one undo step and says what it does", async () => {
    await open();
    const sw = screen.getByRole("switch", { name: "Match the wallpaper" }) as HTMLInputElement;
    expect(sw.checked).toBe(false);
    expect(screen.queryByText(/The accent changes with the wallpaper/)).toBeNull();
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; }); // something else first
    await act(async () => { fireEvent.click(sw); });
    expect(sw.checked).toBe(true);
    expect(accent()).toBe("#5cd2ff"); // Midnight City's own picture: its first hand-picked colour
    expect(useDraft.getState().past).toHaveLength(2); // its own step, so Undo takes back just the match
    expect(screen.getByText("The accent changes with the wallpaper. Picking a colour yourself turns this off.").id).toBe(sw.getAttribute("aria-describedby"));
    expect(localStorage.getItem("crackedui.match-wall")).toBe("on");
  });

  it("offers colours worked out from your own picture, named in words, and follows it when you change it", async () => {
    useMatchWall.getState().set(true);
    await open();
    await act(async () => { useDraft.getState().edit((d) => setWallpaperTo(d, mine)); });
    const group = await screen.findByRole("group", { name: "Colours from this wallpaper" });
    await within(group).findByRole("button", { name: "Orange" });
    expect(within(group).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Orange", "Blue"]);
    expect(within(group).queryByRole("button", { name: "Neon violet" })).toBeNull(); // the template's colours belong to its picture, not yours
    expect(accent()).toBe("#ff8800");
    expect((await screen.findAllByText("Wallpaper changed, accent matched")).length).toBeGreaterThan(0); // the note names both, not just the accent
    fireEvent.click(within(group).getByRole("button", { name: "Blue" })); // picking one yourself
    expect((screen.getByRole("switch", { name: "Match the wallpaper" }) as HTMLInputElement).checked).toBe(false);
  });
});
