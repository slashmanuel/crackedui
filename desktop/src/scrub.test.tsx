import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { clockOf, dockGap, dockOf } from "./customize";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); delete (Element.prototype as { animate?: unknown }).animate; });
const studio = async () => {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Studio" });
};
const dock = () => dockOf(useDraft.getState().draft), steps = () => useDraft.getState().past.length;

describe("dragging numbers", () => {
  it("a click on a label that doesn't drag puts you in its number field, and changes nothing", async () => {
    await studio();
    const label = screen.getByText("Gap from the edge").closest<HTMLElement>("[data-scrub]")!, before = steps();
    fireEvent.pointerDown(label, { button: 0, clientX: 100 });
    fireEvent.pointerMove(label, { clientX: 102 }); // a hand's wobble, under one step
    fireEvent.pointerUp(label, { clientX: 102 });
    expect(document.activeElement).toBe(screen.getByRole("spinbutton", { name: "Gap from the edge, dock" }));
    expect(steps()).toBe(before);
  });

  it("a label dragged sideways changes its number, Shift by tens, and the whole drag is one undo step", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["Date"] });
    await studio();
    const label = screen.getByText("Gap from the edge").closest<HTMLElement>("[data-scrub]")!;
    fireEvent.pointerDown(label, { button: 0, clientX: 100 });
    fireEvent.pointerMove(label, { clientX: 120 }); // 5 steps of 4 px
    expect(dockGap(dock().frame)).toBe(17);
    vi.setSystemTime(Date.now() + 1500); // a pause mid-drag, longer than quick edits merge for
    fireEvent.pointerMove(label, { clientX: 120, shiftKey: true }); // Shift pressed mid-drag: no jump
    expect(dockGap(dock().frame)).toBe(17);
    fireEvent.pointerMove(label, { clientX: 128, shiftKey: true }); // 2 steps of 10
    expect(dockGap(dock().frame)).toBe(37);
    fireEvent.pointerMove(label, { clientX: 132 }); // Shift let go: no jump back either
    expect(dockGap(dock().frame)).toBe(37);
    fireEvent.pointerMove(label, { clientX: 136 }); // and steps of 1 from there
    expect(dockGap(dock().frame)).toBe(38);
    fireEvent.pointerUp(label);
    expect(steps()).toBe(1);
    act(() => useDraft.getState().back());
    expect(dockGap(dock().frame)).toBe(12);
    vi.useRealTimers();
  });

  it("a slider shows its value while dragged and makes one step a drag, but one step an arrow key", async () => {
    await studio();
    const slider = screen.getByRole("slider", { name: "Dock icon size" });
    fireEvent.pointerDown(slider);
    expect(document.querySelector("[data-bubble]")?.textContent).toBe("48");
    fireEvent.change(slider, { target: { value: "56" } });
    fireEvent.change(slider, { target: { value: "64" } });
    expect(document.querySelector("[data-bubble]")?.textContent).toBe("64");
    fireEvent.pointerUp(slider);
    expect(document.querySelector("[data-bubble]")).toBeNull();
    expect(steps()).toBe(1);
    fireEvent.change(slider, { target: { value: "68" } }); // arrow keys
    fireEvent.change(slider, { target: { value: "72" } });
    expect(steps()).toBe(3);
  });

  it("a slider used from the keyboard shows its value too, and its track fills to the thumb", async () => {
    await studio();
    const slider = screen.getByRole("slider", { name: "Dock icon size" }) as HTMLInputElement;
    expect(slider.style.getPropertyValue("--f")).toBe(String((48 - 32) / (80 - 32)));
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(document.querySelector("[data-bubble]")?.textContent).toBe("48");
    fireEvent.blur(slider);
    expect(document.querySelector("[data-bubble]")).toBeNull();
  });

  it("a slider wrapped under its label shows its value beside it, not over the label's hint", async () => {
    await studio();
    const slider = screen.getByRole("slider", { name: "Dock icon size" }), box = slider.parentElement!, label = box.closest("[data-row]")!.firstElementChild as HTMLElement;
    const at = (el: HTMLElement, top: number, bottom: number) => vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ top, bottom } as DOMRect);
    at(label, 0, 36); at(box, 8, 28); // side by side: the slider sits level with its label
    fireEvent.pointerDown(slider, { button: 0 });
    expect(document.querySelector("[data-bubble]")?.hasAttribute("data-beside")).toBe(false);
    fireEvent.pointerUp(slider);
    at(box, 44, 64); // wrapped: under the label
    fireEvent.pointerDown(slider, { button: 0 });
    expect(document.querySelector("[data-bubble]")?.hasAttribute("data-beside")).toBe(true);
    fireEvent.pointerUp(slider);
  });

  it("two quick drags are two undo steps, and a right-click isn't a drag", async () => {
    await studio();
    const slider = screen.getByRole("slider", { name: "Dock icon size" });
    for (const v of ["56", "64"]) { fireEvent.pointerDown(slider, { button: 0 }); fireEvent.change(slider, { target: { value: v } }); fireEvent.pointerUp(slider); }
    expect(steps()).toBe(2);
    fireEvent.pointerDown(slider, { button: 2 });
    expect(document.querySelector("[data-bubble]")).toBeNull();
  });

  it("the part pages' sliders make one undo step a drag as well", async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/start"] })} />);
    if (!screen.queryByRole("slider", { name: "Start panel width" })) fireEvent.click(await screen.findByRole("switch", { name: "Show the start panel" }));
    const slider = await screen.findByRole("slider", { name: "Start panel width" }), before = steps();
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "540" } });
    fireEvent.change(slider, { target: { value: "600" } });
    fireEvent.pointerUp(slider);
    expect(steps()).toBe(before + 1);
    expect(screen.getByText("600 px")).toBeTruthy();
  });

  it("a segmented control's thumb sits under the picked option and moves with the pick", async () => {
    const { Segmented } = await import("./preview");
    const left = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetLeft")!, width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
    Object.defineProperty(HTMLElement.prototype, "offsetLeft", { configurable: true, get() { return this.textContent === "Right" ? 60 : 2; } });
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return this.textContent === "Right" ? 50 : 40; } });
    try {
      const { rerender } = render(<Segmented name="Side" value="l" options={[{ v: "l", label: "Left" }, { v: "r", label: "Right" }]} onChange={() => {}} />);
      const group = screen.getByRole("radiogroup", { name: "Side" });
      expect([group.style.getPropertyValue("--x"), group.style.getPropertyValue("--w")]).toEqual(["2px", "40px"]);
      rerender(<Segmented name="Side" value="r" options={[{ v: "l", label: "Left" }, { v: "r", label: "Right" }]} onChange={() => {}} />);
      expect([group.style.getPropertyValue("--x"), group.style.getPropertyValue("--w")]).toEqual(["60px", "50px"]);
    } finally { Object.defineProperty(HTMLElement.prototype, "offsetLeft", left); Object.defineProperty(HTMLElement.prototype, "offsetWidth", width); }
  });

  it("a typed number past the limit shows the limit the theme really uses", async () => {
    await studio();
    const field = screen.getByRole("spinbutton", { name: "Gap from the edge, dock" }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: "999" } });
    expect(dockGap(dock().frame)).toBe(200);
    fireEvent.change(field, { target: { value: "998" } }); // the theme already uses 200, so nothing else repaints the field
    expect(field.value).toBe("200");
  });

  it("a typed number the theme limits further (the clock stays on screen) shows what the theme uses", async () => {
    await studio();
    fireEvent.click(screen.getByRole("radio", { name: /Clock/ }));
    const field = screen.getByRole("spinbutton", { name: "Clock x offset" }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: "1999" } });
    const kept = clockOf(useDraft.getState().draft)!.frame.x;
    expect(kept).toBeLessThan(1999);
    fireEvent.change(field, { target: { value: "1998" } }); // the theme keeps the same x, so only the field can put it right
    expect(field.value).toBe(String(kept));
  });
});

describe("names that say what you see", () => {
  it("a number field's name starts with the label next to it", async () => {
    await studio();
    for (const label of ["Gap from the edge", "Corners"]) {
      expect(screen.getByText(label)).toBeTruthy(); // the words on screen
      expect(screen.getByRole("spinbutton", { name: new RegExp(`^${label}`) })).toBeTruthy(); // and the field's name starts with them
    }
  });
});

describe("the theme check", () => {
  it("draws its tick once when the theme passes again, and not for a keyboard change", async () => {
    const drawn = vi.fn((_frames?: unknown, _opts?: unknown) => ({ onfinish: null, cancel() {} }));
    Element.prototype.animate = drawn as never;
    await studio();
    const bad = () => act(() => useDraft.getState().edit((d) => { dockOf(d).props.iconSize = 500; }));
    bad();
    expect(screen.queryByText("Passes the theme check")).toBeNull();
    fireEvent.pointerDown(document.body);
    act(() => useDraft.getState().back());
    expect(screen.getByText("Passes the theme check")).toBeTruthy();
    expect(drawn).toHaveBeenCalledWith([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], expect.objectContaining({ duration: 260 }));
    drawn.mockClear();
    bad();
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(screen.getByText("Passes the theme check")).toBeTruthy();
    expect(drawn.mock.calls.filter(([f]) => JSON.stringify(f).includes("strokeDashoffset"))).toHaveLength(0);
  });
});
