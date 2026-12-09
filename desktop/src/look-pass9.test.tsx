import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.clear();
  useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

async function open(path: string, h1: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: h1 });
}
const page = () => document.querySelector("main")!; // the page itself; the sidebar is another pass
/** Every px text size written on the page that's under the 12 px floor, whatever the number. */
const under12 = () => [...page().querySelectorAll<HTMLElement>("[class*='text-[']")].flatMap((e) => [...e.className.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => +m[1]).filter((n) => n < 12).map((n) => `${n}px ${e.textContent?.slice(0, 30)}`));
const tall = (e: Element) => expect(e.className, e.textContent!).toMatch(/(^|\s)py-1(\s|$)/); // 13 px text plus 4 px above and below: a 24 px target

describe("pass 9: Themes and Settings", () => {
  it("the empty library's \"Not saved yet\" badge keeps the 12 px floor", async () => {
    await open("/themes", "Themes");
    expect(screen.getByText("Not saved yet").className).toContain("text-[12px]");
    expect(under12()).toEqual([]);
  });

  it("saved theme cards are only as tall as they need, and nothing on them is under 12 px with versions open", async () => {
    const lib = useLibrary.getState();
    lib.save(structuredClone(templateById("arena")), "arena");
    lib.save(structuredClone(templateById("study-os")), "study-os");
    const again = structuredClone(useLibrary.getState().items.find((s) => s.baseId === "study-os")!.theme);
    again.metadata.description = "a second save";
    lib.save(again, "study-os"); // an earlier version to show
    await open("/themes", "Themes");
    fireEvent.click(screen.getByRole("button", { name: "Open Arena" }));
    expect(await screen.findByText("Working on it")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /1 earlier/ }));
    expect(screen.getByText(/Opening a version doesn't change the library/)).toBeTruthy();

    const grid = screen.getByText("Working on it").closest("ul")!;
    expect(grid.className).toContain("items-start"); // one open card doesn't stretch the others
    expect(under12()).toEqual([]);
    for (const b of [screen.getByRole("button", { name: /^Changes since version/ }), screen.getByRole("button", { name: /^Open version/ })]) tall(b); // the two small buttons side by side on a phone
  });

  it("each open-source entry in Settings is set apart, so a wrapped name doesn't run into the next", async () => {
    await open("/settings", "Settings");
    const list = screen.getByRole("heading", { name: "Built with open-source software" }).nextElementSibling!;
    expect(list.tagName).toBe("UL");
    expect(list.className).toContain("divide-y");
    for (const li of list.querySelectorAll("li")) for (const c of ["py-2", "first:pt-0", "gap-y-1"]) expect(li.className).toContain(c); // like the shortcut list beside it
    const links = [...list.querySelectorAll("a")];
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) { expect(a.getAttribute("href")).toMatch(/^\/licenses\//); tall(a); }
    tall(screen.getByRole("link", { name: "Open Themes" }));
    expect(under12()).toEqual([]);
  });
});
