import { describe, expect, it, beforeAll } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { MODULES, SECTIONS } from "./modules";

beforeAll(() => {
  // jsdom has no matchMedia; prefs.ts reads it on import
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
});

describe("module registry", () => {
  it("has 30 modules with unique ids in known sections", () => {
    expect(MODULES).toHaveLength(32);
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(32); // the island, the notification panel, Windows look, Apply to my PC, Desktops you loved and Mix and match each added one
    for (const m of MODULES) {
      expect(SECTIONS).toContain(m.section);
      expect(m.about.length).toBeGreaterThan(10);
      expect(m.milestone).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("router", () => {
  it("opens a page for every module, with its name as the heading", async () => {
    const { routes } = await import("./App");
    for (const m of MODULES) {
      render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/${m.id}`] })} />);
      expect(await screen.findByRole("heading", { level: 1, name: m.name })).toBeTruthy();
      cleanup();
    }
  }, 40_000); // renders all 25 pages in turn; a busy machine running test files in parallel needs the room

  it("sends an unknown address to the dashboard", async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/nope"] })} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
    cleanup();
  });
});
