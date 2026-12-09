import { afterEach, beforeEach, describe as group, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { describe } from "./change-words";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const toast = () => document.querySelector<HTMLElement>("[data-change-toast]")!;

group("the change note", () => {
  it("names a change, undoes it from its button, and says what was undone", async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    expect(toast().style.visibility).toBe("hidden");
    const status = document.querySelector("[data-change-status]")!;
    expect(status.getAttribute("role")).toBe("status"); // there before the first change, outside the box that hides
    expect(toast().contains(status)).toBe(false);
    expect(toast().className).toMatch(/\bbg-bg\b/); // opaque, so Undo stays readable over a bright wallpaper

    const left = screen.getByRole("radio", { name: "Left" });
    fireEvent.pointerDown(left); fireEvent.pointerUp(left); fireEvent.click(left);
    expect(toast().textContent).toContain("Dock moved to the left");
    expect(status.textContent).toBe("Dock moved to the left"); // read out from the region that was already there
    expect(toast().querySelector("[aria-hidden]")!.textContent).toBe("Dock moved to the left"); // the drawn copy isn't read twice
    expect(toast().style.visibility).toBe("visible");
    expect(toast().style.transition).toMatch(/opacity 200ms/); // a pointer change eases in

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("button", { name: "Undo dock moved to the left" })); // not the bar's own Undo
    expect(toast().textContent).toContain("Undid: dock moved to the left");
    expect(toast().querySelector("button")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Undo" })); // the button went: focus moved to the bar's Undo
    expect(useDraft.getState().draft.components.find((c) => c.type === "dock")!.frame.anchor).toBe("bottom-center");
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(toast().style.visibility).toBe("hidden"); // and the note still goes away
  });

  it("calls picking a template again a switch, not an undo, and names a drag once when it is let go", async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    act(() => useDraft.getState().pick("arena"));
    act(() => useDraft.getState().pick("midnight-city")); // the template object is the same one an older undo step holds
    expect(toast().textContent).toContain("Switched to Midnight City");
    expect(toast().textContent).not.toContain("Undid");

    const slider = screen.getByRole("slider", { name: "Dock icon size" });
    const said = () => document.querySelector("[data-change-status] > span")!;
    const before = said();
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "56" } });
    fireEvent.change(slider, { target: { value: "64" } });
    expect(said()).toBe(before); // nothing read out mid-drag
    fireEvent.pointerUp(slider);
    expect(said().textContent).toBe("Dock icons set to 64 px");
  });

  it("says what Ctrl+Z undid without moving, and hides itself, out of the Tab order, a few seconds later", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    act(() => useDraft.getState().edit((d) => { d.components.find((c) => c.type === "dock")!.props.autoHide = true; }));
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(toast().textContent).toContain("Undid: dock hides until pointed at");
    expect(toast().style.transition).toBe("none");
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(toast().style.visibility).toBe("hidden");
  });
});

group("a change in plain words", () => {
  it("names template switches and edits, and stays quiet for a save", () => {
    const a = templateById("midnight-city");
    expect(describe(a, templateById("arena"))).toBe("Switched to Arena");
    const b = structuredClone(a); b.components.find((c) => c.type === "clock")!.props.hour12 = true;
    expect(describe(a, b)).toBe("Clock set to 12-hour");
    const saved = structuredClone(a); saved.metadata.id = "mine-1"; saved.metadata.name = "Mine";
    expect(describe(a, saved)).toBeNull();
  });
});
