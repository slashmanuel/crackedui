import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
// stands in for a page file that can't be fetched, like an old file name after an update
vi.mock("./settings", () => { throw new Error("Failed to fetch dynamically imported module"); });
beforeEach(() => localStorage.setItem("crackedui.welcome", "done"));
afterEach(cleanup);

describe("a page whose file can't be fetched", () => {
  it("says so inside the app, keeps the sidebar, and offers a way out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Settings didn't load.");
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to the Dashboard" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeTruthy(); // the sidebar is still there
    expect(screen.queryByText(/Unexpected Application Error/)).toBeNull();
  });
});
