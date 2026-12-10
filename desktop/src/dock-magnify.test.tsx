import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useTrial } from "./trial";
import { dockScale, dockShifts, REACH } from "./dock-magnify";
import { settleVersion } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useTrial.setState({ open: null }); });
afterEach(() => { vi.restoreAllMocks(); act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); });

const dockOf = () => useDraft.getState().draft.components.find((c) => c.type === "dock")!;

describe("the size curve", () => {
  it("peaks at the pointer, falls off smoothly and is 1 beyond the reach", () => {
    expect(dockScale(0, 170, 48)).toBeCloseTo(1.7);
    const near = dockScale(30, 170, 48), far = dockScale(90, 170, 48);
    expect(near).toBeLessThan(1.7); expect(far).toBeLessThan(near); expect(far).toBeGreaterThan(1);
    expect(dockScale(REACH * 48, 170, 48)).toBe(1);
    expect(dockScale(-1000, 170, 48)).toBe(1); expect(dockScale(REACH * 48 * 1.3, 170, 48)).toBe(1); // the cosine rises again past the reach
    expect(dockScale(-30, 170, 48)).toBe(near); // either side alike
  });

  it("slides icons apart by what the grown ones add, keeping the row centred", () => {
    const s = dockShifts([1, 1.5, 1, 1], 40); // the second grows by 20 px
    expect(s[0]).toBeCloseTo(-10); expect(s[1]).toBe(0); expect(s[2]).toBeCloseTo(10); expect(s[3]).toBeCloseTo(10);
    expect(dockShifts([1, 1, 1], 40)).toEqual([0, 0, 0].map((n) => n)); // nothing grows, nothing slides
  });
});

describe("the Dock page control", () => {
  async function page() {
    useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dock"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Dock" });
  }
  it("is off to start; on writes magnify and format 6, off deletes it and the file keeps its older format", async () => {
    await page();
    const sw = screen.getByRole("switch", { name: "Grow icons under the pointer (dock)" });
    expect((sw as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByRole("slider", { name: "Grow icons to" })).toBeNull();
    const before = settleVersion(structuredClone(useDraft.getState().draft)).schemaVersion;
    expect(before).toBeLessThan(6);
    fireEvent.click(sw);
    const on = dockOf(); expect(on.type === "dock" && on.props.magnify).toBe(150);
    expect(settleVersion(structuredClone(useDraft.getState().draft)).schemaVersion).toBe(6);
    fireEvent.change(screen.getByRole("slider", { name: "Grow icons to" }), { target: { value: "190" } });
    const set = dockOf(); expect(set.type === "dock" && set.props.magnify).toBe(190);
    fireEvent.click(screen.getByRole("switch", { name: "Grow icons under the pointer (dock)" }));
    const off = dockOf(); expect(off.type === "dock" && "magnify" in off.props).toBe(false);
    expect(settleVersion(structuredClone(useDraft.getState().draft)).schemaVersion).toBe(before);
  });
});

/** The full-size view of a template with magnify on. The dock's boxes are drawn here by hand: jsdom has no layout. */
async function view(magnify: number | undefined, anchor?: string) {
  const t = structuredClone(templateById("midnight-city")), d = t.components.find((c) => c.type === "dock")!;
  if (d.type === "dock") { if (magnify) d.props.magnify = magnify; if (anchor) d.frame.anchor = anchor as never; }
  useDraft.setState({ baseId: "midnight-city", draft: t, undo: null, parkedClock: null, past: [], future: [] });
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  const side = /(left|right)$/.test(anchor ?? "");
  const rect = (l: number, tp: number, w: number, h: number) => ({ left: l, top: tp, right: l + w, bottom: tp + h, width: w, height: h, x: l, y: tp, toJSON() {} }) as DOMRect;
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(48);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(48);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.matches('[data-part="dock"]')) return side ? rect(0, 100, 72, 400) : rect(100, 700, 400, 72);
    const i = [...(this.parentElement?.querySelectorAll(":scope > span:not([aria-hidden])") ?? [])].indexOf(this);
    return this.parentElement?.matches('[data-part="dock"]') && i >= 0 ? (side ? rect(12, 110 + i * 58, 48, 48) : rect(110 + i * 58, 712, 48, 48)) : rect(0, 0, 0, 0);
  });
  act(() => useTrial.getState().view());
  const dialog = screen.getByRole("dialog");
  return { dialog, tiles: [...dialog.querySelectorAll<HTMLElement>('[data-part="dock"] > span:not([aria-hidden])')], stage: dialog.querySelector<HTMLElement>("[data-stage]")! };
}
const frame = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
const scaleOf = (e: HTMLElement) => +(/scale\(([\d.]+)\)/.exec(e.style.transform)?.[1] ?? 1);

describe("the full-size view", () => {
  it("grows the icon under the pointer, less for its neighbours, none far away, and the over-laid button moves with it", async () => {
    const { dialog, tiles, stage } = await view(170);
    const buttons = within(dialog).getAllByRole("button", { name: /^Dock icon/ });
    fireEvent.pointerMove(stage, { clientX: 110 + 58 * 2 + 24, clientY: 735, pointerType: "mouse" }); // over the third icon
    await frame();
    expect(scaleOf(tiles[2])).toBeCloseTo(1.7, 1);
    expect(scaleOf(tiles[1])).toBeGreaterThan(1); expect(scaleOf(tiles[1])).toBeLessThan(scaleOf(tiles[2]));
    expect(scaleOf(tiles[4]) <= 1.2).toBe(true);
    expect(tiles[2].style.transformOrigin).toBe("50% 100%"); // a bottom dock grows upward
    expect(buttons[2].style.transform).toBe(tiles[2].style.transform); // the button moves exactly as its icon does
    expect(tiles[2].style.transition).toBe("none"); // follows the pointer with no easing
    fireEvent.pointerLeave(stage);
    await frame();
    expect(tiles[2].style.transform).toBe(""); // settled back
  });

  it("grows sideways from a side dock", async () => {
    const { tiles, stage } = await view(170, "center-left");
    fireEvent.pointerMove(stage, { clientX: 36, clientY: 110 + 24, pointerType: "mouse" });
    await frame();
    expect(scaleOf(tiles[0])).toBeCloseTo(1.7, 1);
    expect(tiles[0].style.transformOrigin).toBe("0% 50%");
    expect(tiles[0].style.transform).toContain("translateY");
  });

  it("does nothing when the pointer is far from the dock", async () => {
    const { tiles, stage } = await view(170);
    fireEvent.pointerMove(stage, { clientX: 600, clientY: 100, pointerType: "mouse" });
    await frame();
    expect(tiles.every((x) => x.style.transform === "")).toBe(true);
  });

  it("grows the icon whose button has keyboard focus", async () => {
    const { dialog, tiles } = await view(170);
    const b = within(dialog).getAllByRole("button", { name: /^Dock icon/ })[1], matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, s: string) { return s === ":focus-visible" ? true : matches.call(this, s); }); // jsdom doesn't know a keyboard from a mouse
    await frame(); // the view moves focus to its own button first
    act(() => b.focus());
    await frame();
    expect(scaleOf(tiles[1])).toBeCloseTo(1.7, 1);
    act(() => b.blur());
    await frame();
    expect(tiles[1].style.transform).toBe("");
  });

  it("stays still when the file has no magnify, and with reduced motion", async () => {
    let r = await view(undefined);
    fireEvent.pointerMove(r.stage, { clientX: 250, clientY: 735, pointerType: "mouse" });
    await frame();
    expect(r.tiles.every((x) => x.style.transform === "")).toBe(true);
    cleanup(); vi.restoreAllMocks();
    vi.spyOn(window, "matchMedia").mockImplementation(((q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} })) as never);
    r = await view(170);
    fireEvent.pointerMove(r.stage, { clientX: 250, clientY: 735, pointerType: "mouse" });
    await frame();
    expect(r.tiles.every((x) => x.style.transform === "")).toBe(true);
  });
});
