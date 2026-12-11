import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

describe("the Describe it page", () => {
  it("applies a description as one undo step and says what it did", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/ai"] })} />);
    fireEvent.change(await screen.findByLabelText("Describe your desktop"), { target: { value: "arena, dock on the left and pink" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const s = useDraft.getState();
    expect(s.baseId).toBe("arena");
    expect(s.draft.designTokens.color.accent).toBe("#ff5fa2");
    expect(s.past).toHaveLength(1);
    expect(screen.getAllByText(/Switched to Arena/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }) /* the bar's; the change note has its own */);
    expect(useDraft.getState().baseId).toBe("midnight-city");
  });

  it("every listed phrase does something the helper understands", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/ai"] })} />);
    const buttons = await screen.findAllByRole("button", { name: /.+/ });
    for (const b of buttons.filter((x) => x.closest('[role="group"]'))) {
      act(() => { useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), parkedClock: null, past: [], future: [] }); }); // each phrase from a fresh theme
      fireEvent.click(b);
      const said = screen.getByRole("list", { name: "What the helper did" }).firstElementChild!.textContent!;
      expect(said, b.textContent!).not.toMatch(/don't know that one/);
    }
  });
});
