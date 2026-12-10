import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string, h1: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: h1 });
}
const page = () => document.querySelector("main")!; // the page itself; the sidebar is the builder's
/** Every px text size written on the page that's under the 12 px floor, whatever the number. */
const sizes = () => [...page().querySelectorAll<HTMLElement>("[class*='text-[']")].flatMap((e) => [...e.className.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => ({ n: +m[1], e })));
const under12 = () => sizes().filter((x) => x.n < 12).map((x) => `${x.n}px ${x.e.textContent?.slice(0, 30)}`);
const stageGrid = () => page().querySelector(".stage-col")!.parentElement!;

describe("pass 11: Cloudy Agent, Widgets, Developer tools and the Studio settings", () => {
  it("Developer tools: the checks a theme needs and the file fingerprints keep the 12 px floor", async () => {
    await open("/devtools", "Developer tools");
    expect(screen.getByText("wallpaper.static").className).toContain("text-[12px]");
    expect(under12()).toEqual([]);
  });

  it("Studio: the \"off\" beside a turned-off clock keeps the 12 px floor", async () => {
    await open("/studio", "Studio");
    fireEvent.click(screen.getByRole("radio", { name: /^Clock/ }));
    fireEvent.click(screen.getByRole("switch", { name: /Show the clock/ }));
    const off = await within(screen.getByRole("radio", { name: /^Clock/ })).findByText("off"); // other parts this theme leaves off say it too
    expect(off.closest("[role=radio]")).toBeTruthy();
    expect(off.className).toContain("text-[12px]");
    for (const part of ["Wallpaper", "Dock", "Clock", "Colours and fonts"]) { // every settings column the Studio shows
      fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${part}`) }));
      expect(screen.getByRole("region", { name: `${part} settings` })).toBeTruthy();
      expect(under12(), part).toEqual([]);
    }
  });

  it("Widgets: the picked kind keeps an outline in High Contrast, where its border colour and fill are dropped", async () => {
    await open("/widgets", "Widgets");
    const picked = screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")!;
    expect(picked.className).toContain("forced-colors:outline-[Highlight]");
    for (const t of screen.getAllByRole("tab").filter((x) => x !== picked)) expect(t.className).not.toContain("forced-colors:outline");
    fireEvent.click(screen.getByRole("tab", { name: /Weather/ }));
    expect(screen.getByRole("tab", { name: /Weather/ }).className).toContain("forced-colors:outline-[Highlight]");
    expect(under12()).toEqual([]);
  });

  it.each([["/ai", "Cloudy Agent"], ["/widgets", "Widgets"], ["/studio", "Studio"]])("%s: the preview and the settings are 24 px apart, like Quick edit", async (path, h1) => {
    await open(path, h1);
    expect(stageGrid().className).toMatch(/(^|\s)gap-6(\s|$)/);
    expect(under12()).toEqual([]);
  });

  it("Cloudy Agent: the phrase box uses the page's 13 px, not a size of its own", async () => {
    await open("/ai", "Cloudy Agent");
    const box = screen.getByRole("textbox", { name: "Describe your desktop" });
    expect(box.className).toContain("text-[13px]");
    expect(sizes().filter((x) => !Number.isInteger(x.n))).toEqual([]); // no half sizes anywhere on the page
  });
});
