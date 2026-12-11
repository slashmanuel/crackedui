import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { templateById } from "./theme-state";
import { Preview, setDock, dockOf } from "./customize";
import type { Theme } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
let calls: { el: Element; frames: Keyframe[] }[] = [];
beforeEach(() => {
  calls = [];
  HTMLElement.prototype.animate = vi.fn(function (this: Element, frames: Keyframe[]) { calls.push({ el: this, frames }); return { onfinish: null, cancel() {} }; }) as never;
});
afterEach(() => { cleanup(); delete (HTMLElement.prototype as { animate?: unknown }).animate; });
const moved = (t: Theme) => { const d = structuredClone(t); setDock(dockOf(d), "left"); return d; };

describe("the preview's details", () => {
  it("rings the part that changed, and only that part", () => {
    const t = templateById("midnight-city");
    const { container, rerender } = render(<Preview t={t} />);
    expect(container.querySelector("[data-ring]")).toBeNull(); // nothing on first draw
    rerender(<Preview t={moved(t)} />);
    expect([...container.querySelectorAll("[data-ring]")].map((r) => (r as HTMLElement).dataset.ring)).toEqual(["dock"]);
    expect(calls.some((c) => (c.el as HTMLElement).dataset.ring === "dock")).toBe(true);
    const before = calls.length;
    fireEvent.keyDown(document.body, { key: "ArrowLeft" }); // the same kind of change, from the keyboard
    rerender(<Preview t={t} />);
    expect(calls).toHaveLength(before); // no new ring
  });

  it("waits for a drag to end before ringing", () => {
    const t = templateById("midnight-city");
    const { container, rerender } = render(<Preview t={t} />);
    fireEvent.pointerDown(document.body);
    rerender(<Preview t={moved(t)} />);
    expect(container.querySelector("[data-ring]")).toBeNull();
    fireEvent.pointerUp(document.body);
    expect(container.querySelector('[data-ring="dock"]')).toBeTruthy();
  });

  it("opens a new template from where you clicked, with the dock settling slot by slot; from the keyboard it just appears", () => {
    const { container, rerender } = render(<Preview t={templateById("midnight-city")} />);
    fireEvent.pointerDown(document.body, { clientX: 5, clientY: 5 }); fireEvent.pointerUp(document.body);
    rerender(<Preview t={templateById("arena")} />);
    expect(container.querySelectorAll("[data-spread]")).toHaveLength(2); // the old picture and the new one opening over it
    expect(container.querySelector("[data-ring]")).toBeNull(); // a new template isn't "a change to one part"
    const tiles = calls.filter((c) => (c.el as HTMLElement).closest('[data-part="dock"]'));
    expect(tiles).toHaveLength(5);

    calls = [];
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    rerender(<Preview t={templateById("cloud-nine")} />);
    expect(calls).toHaveLength(0);
  });
});
