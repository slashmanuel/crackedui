import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useLibrary.setState({ items: [] }); useDraft.setState({ baseId: "arena", draft: templateById("arena"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

describe("Settings", () => {
  it("starts over and Undo brings back the themes, the draft and its history", async () => {
    useLibrary.getState().save(templateById("arena"), "arena", "Keep me");
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Settings" });

    fireEvent.click(screen.getByRole("button", { name: /Start over/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start over/ })); // a second press must not replace what Undo brings back
    expect(useLibrary.getState().items).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem("theme-library")!)).toEqual([]);
    expect(useDraft.getState().draft.metadata.id).toBe("midnight-city");
    expect(screen.getByText(/Removed 1 saved theme and went back/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(useLibrary.getState().items.map((s) => s.id)).toEqual(["keep-me"]);
    expect(useDraft.getState().draft.designTokens.color.accent).toBe("#123456");
    expect(useDraft.getState().past).toHaveLength(1);
    expect(screen.getByText("Everything is back.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Start over/ })); // focus doesn't fall to the page
  });

  it("names the font licence and links its text", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
    const link = await screen.findByRole("link", { name: "SIL Open Font License 1.1, for Nunito" });
    expect(link.getAttribute("href")).toBe("/licenses/nunito-OFL.txt");
    // every bundled font names its own licence, so links read differently to a screen reader
    for (const [font, file] of [["Playfair Display", "playfair-display"], ["Caveat", "caveat"], ["Oswald", "oswald"], ["Space Grotesk", "space-grotesk"], ["Outfit", "outfit"]])
      expect(screen.getByRole("link", { name: `SIL Open Font License 1.1, for ${font}` }).getAttribute("href")).toBe(`/licenses/${file}-OFL.txt`);
    expect(await screen.findByText(/A browser preview/)).toBeTruthy();
  });
});
