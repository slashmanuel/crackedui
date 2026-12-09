import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
const dock = () => useDraft.getState().draft.components.find((c) => c.type === "dock")!;

describe("the Dock, Wallpaper and Widgets pages", () => {
  it("Dock edits the shared draft, and Undo on the page takes it back", async () => {
    await open("/dock");
    await screen.findByRole("heading", { level: 1, name: "Dock" });
    fireEvent.click(screen.getByRole("switch", { name: "Hide until pointed at (dock)" }));
    expect(dock().type === "dock" && dock().props.autoHide).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }) /* the bar's; the change note has its own */);
    expect(dock().type === "dock" && dock().props.autoHide).toBe(false);
  });

  it("Wallpaper and Widgets show only their own settings", async () => {
    await open("/wallpaper");
    expect(await screen.findByRole("region", { name: "Wallpaper settings" })).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Show the clock" })).toBeNull();
    cleanup();
    await open("/widgets");
    expect(await screen.findByRole("tabpanel", { name: /^Clock/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Show the date" }));
    const c = useDraft.getState().draft.components.find((x) => x.type === "clock")!;
    expect(c.type === "clock" && c.props.showDate).toBe(!(templateById("midnight-city").components.find((x) => x.type === "clock") as { props: { showDate: boolean } }).props.showDate);
  });
});
