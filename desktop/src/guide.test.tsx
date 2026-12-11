import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HOW } from "./guide";
import { MODULES } from "./modules";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
afterEach(cleanup);

async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/guide"] })} />);
  await screen.findByRole("heading", { level: 1, name: "How to use" });
  return routes;
}

describe("How to use", () => {
  it("has a line for every page that is built, and none for pages that don't exist", async () => {
    const routes = await open();
    const built = routes[0].children!.map((c) => c.path).filter((p): p is string => !!p && p !== ":id" && p !== "guide");
    expect(built.filter((p) => !HOW[p])).toEqual([]); // a new page needs its line in HOW (src/guide.tsx)
    // and only built pages have one: the guide shows a page without a line as "Coming soon", with no link
    expect(Object.keys(HOW).filter((id) => !built.includes(id))).toEqual([]);
  });

  it("walks through a first theme in four steps that link to their pages, and marks pages that aren't built", async () => {
    await open();
    const steps = within(screen.getByRole("heading", { name: "Your first theme" }).closest("section")!).getAllByRole("listitem");
    expect(steps.map((s) => s.querySelector("h3")!.textContent)).toEqual(["Pick a starting point", "Make it yours", "Save it", "Share it"]);
    expect(within(steps[1]).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/customize", "/studio", "/ai"]);
    const community = screen.getByRole("heading", { name: "Community" }).closest("section")!;
    expect(within(community).getAllByText("Coming soon")).toHaveLength(1); // Plugins; Marketplace and Profile are built
    expect(within(community).getAllByRole("link", { name: "Marketplace" }).length).toBeGreaterThan(0);
    const parts = screen.getByRole("heading", { name: "Parts" }).closest("section")!;
    expect(within(parts).getByRole("link", { name: "Desktop shortcuts" }).getAttribute("href")).toBe("/shortcuts");
  });

  it("opens the search and the shortcut list from its buttons", async () => {
    await open();
    const heard: string[] = [];
    const on = (e: Event) => heard.push(e.type);
    addEventListener("open-palette", on); addEventListener("open-shortcuts", on);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(screen.getByRole("button", { name: "All shortcuts" }));
    removeEventListener("open-palette", on); removeEventListener("open-shortcuts", on);
    expect(heard).toEqual(["open-palette", "open-shortcuts"]);
  });

  it("comes first in the sidebar", () => {
    expect(MODULES[0]).toMatchObject({ id: "guide", name: "How to use", section: "Home" });
  });
});
