import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { MOODS } from "./moods";

vi.hoisted(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useLibrary.setState({ items: [] }); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);
const open = async (path: string) => {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
};

describe("moods on Qloudy Agent", () => {
  it("shows every mood as a named button in a labelled group", async () => {
    await open("/ai");
    const group = screen.getByRole("group", { name: "Or pick a mood" });
    for (const m of MOODS) expect(within(group).getByRole("button", { name: m.name })).toBeTruthy();
  });

  it("a press changes the theme, the note names the mood, and Undo brings it back", async () => {
    await open("/ai");
    const before = useDraft.getState().draft;
    fireEvent.click(within(screen.getByRole("group", { name: "Or pick a mood" })).getByRole("button", { name: "Calmer" }));
    expect(useDraft.getState().draft).not.toBe(before);
    expect(useDraft.getState().past).toHaveLength(1);
    const status = () => document.querySelector("[data-change-status]")!.textContent;
    await vi.waitFor(() => expect(status()).toBe("Made it calmer"));
    useDraft.getState().back();
    expect(useDraft.getState().draft).toBe(before);
    await vi.waitFor(() => expect(status()).toBe("Undid: made it calmer"));
  });

  it("a press that can't change anything says so, and adds no undo step", async () => {
    await open("/ai");
    const btn = () => within(screen.getByRole("group", { name: "Or pick a mood" })).getByRole("button", { name: "Less busy" });
    const said = () => document.querySelector("[data-mood-status]")!.textContent;
    fireEvent.click(btn());
    expect(said()).toBe("");
    fireEvent.click(btn());
    expect(useDraft.getState().past).toHaveLength(1);
    expect(said()).toBe("Less busy is already on.");
    act(() => useDraft.getState().back()); // no longer true once it's undone
    expect(said()).toBe("");
  });
});
