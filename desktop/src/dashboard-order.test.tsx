import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import * as prefs from "./prefs";
import { loneTile } from "./lone-tile";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); localStorage.setItem("crackedui.welcome", "done"); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
/** The page's width as the layout sees it: jsdom lays nothing out, so the width is set by hand. */
const widthIs = (px: number) => vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(px);
const open = async (path: string) => {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
};

describe("the Dashboard's order", () => {
  it("opens without waiting for the template previews: the first draw holds same-size frames, the previews follow", async () => {
    const { renderToString } = await import("react-dom/server");
    const { MemoryRouter } = await import("react-router");
    const { Dashboard } = await import("./dashboard");
    const first = new DOMParser().parseFromString(renderToString(<MemoryRouter><Dashboard /></MemoryRouter>), "text/html"); // the first draw only
    const tiles = first.querySelectorAll("[data-tile]");
    expect(tiles.length).toBeGreaterThan(0);
    tiles.forEach((tile) => expect(tile.querySelector("[data-preview-later].aspect-video")).not.toBeNull());
    await open("/dashboard");
    await vi.waitFor(() => expect(document.querySelectorAll("[data-tile] figure").length).toBe(document.querySelectorAll("[data-tile]").length));
    expect(document.querySelector("[data-preview-later]")).toBeNull();
  });

  it("your theme, then the templates, then the details; What's inside folds on a narrow page and This computer is a line at the foot", async () => {
    await open("/dashboard");
    const theme = screen.getByRole("region", { name: "Midnight City" }), templates = screen.getByRole("region", { name: "Start from a template" });
    expect(theme.compareDocumentPosition(templates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const details = screen.getByRole("region", { name: "How Midnight City looks" });
    expect(templates.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // the details come after the templates
    expect(within(theme).getByRole("link", { name: "Quick edit" })).toBeTruthy(); // the actions sit with your theme
    const inside = within(details).getByRole("region", { name: "What's inside" });
    const fold = inside.closest("details")!;
    expect(fold.querySelector("summary")?.textContent).toBe("What's inside, and what it can't do");
    expect(fold.open).toBe(false); // folded until asked for
    const pc = screen.getByRole("region", { name: "This computer" });
    expect(templates.compareDocumentPosition(pc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pc.className).not.toContain("rounded-xl"); // a line, not another card
    expect(screen.queryByRole("heading", { name: "What works today" })).toBeNull();
  });

  it("template names are never cut, and the last of an odd number of tiles sits centred in its row on two columns", async () => {
    await open("/dashboard");
    const tiles = [...document.querySelectorAll<HTMLElement>("[data-tile]")];
    for (const tile of tiles) expect(tile.querySelector("span[id^=tpl-]")!.className).not.toContain("truncate");
    const last = tiles[tiles.length - 1];
    if (tiles.length % 2) expect(last.className).toMatch(/col-span-2 .*justify-self-center/);
    expect(tiles.slice(0, -1).every((x) => !x.className.includes("col-span-2"))).toBe(true);
  });

  it("the last tile is centred exactly where it would sit alone: on two columns, on three, both or neither", () => {
    const two = (c: string) => c.split(" ").includes("col-span-2") && c.includes("justify-self-center");
    const three = (c: string) => c.includes("@3xl:col-span-3") && c.includes("@3xl:justify-self-center");
    const reset = (c: string) => c.includes("@3xl:col-span-1") && c.includes("@3xl:justify-self-stretch");
    for (const n of [6, 12]) expect(loneTile(n)).toBe(""); // fills both grids
    for (const n of [8]) { const c = loneTile(n); expect(two(c) || reset(c)).toBe(false); expect(three(c)).toBe(false); } // 8 % 3 = 2: two on the last row of three, nothing to centre
    for (const n of [7, 13]) { const c = loneTile(n); expect(two(c)).toBe(true); expect(three(c)).toBe(true); } // alone on both
    for (const n of [5, 9, 11]) { const c = loneTile(n); expect(two(c)).toBe(true); expect(three(c)).toBe(false); expect(reset(c)).toBe(true); } // alone on two only: back to a normal cell on three
    for (const n of [10, 4]) { const c = loneTile(n); expect(two(c)).toBe(false); expect(three(c)).toBe(true); } // alone on three only
    expect(loneTile(9)).toContain("w-[calc(50%-0.375rem)]"); // half the row minus half of gap-3, the width of the others
    expect(loneTile(10)).toContain("@3xl:w-[calc((100%-1.5rem)/3)]"); // a third minus two gaps
    // the first-visit grid: gap-2, three columns from @md, the same rule
    expect(loneTile(7, "welcome")).toBe("col-span-2 w-[calc(50%-0.25rem)] justify-self-center @md:col-span-3 @md:w-[calc((100%-1rem)/3)] @md:justify-self-center");
    expect(loneTile(9, "welcome")).toContain("@md:col-span-1 @md:w-auto @md:justify-self-stretch");
    expect(loneTile(6, "welcome")).toBe("");
  });

  it("on a page wide enough for two columns, What's inside is open from the first paint", async () => {
    widthIs(56 * 16); // the content box at 56rem, where the two-column layout starts
    await open("/dashboard");
    const inside = within(screen.getByRole("region", { name: "How Midnight City looks" })).getByRole("region", { name: "What's inside" });
    expect(inside.closest("details")).toBeNull();
    cleanup(); widthIs(56 * 16 - 1);
    await open("/dashboard");
    expect(screen.getByRole("region", { name: "What's inside" }).closest("details")).not.toBeNull(); // a pixel narrower: folded
  });

  it("a failed system check stands out from the quiet line", async () => {
    vi.spyOn(prefs, "systemCheck").mockRejectedValue(new Error("no core"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open("/dashboard");
    const pc = screen.getByRole("region", { name: "This computer" });
    const said = await within(pc).findByText(/The system check didn't work/);
    expect(said.closest("p")!.className).toContain("border-warn");
  });

  it("What works today is on How to use, with its links", async () => {
    await open("/guide");
    const card = screen.getByRole("heading", { name: "What works today" }).closest("section")!;
    expect(within(card).getByRole("link", { name: "Quick edit" }).getAttribute("href")).toBe("/customize");
    expect(within(card).getByRole("link", { name: "Settings" })).toBeTruthy();
  });
});
