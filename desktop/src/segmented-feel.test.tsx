import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Segmented } from "./preview";
const { readFileSync } = await import(/* @vite-ignore */ ["node", "fs"].join(":"));
const css = readFileSync("src/App.css", "utf8") as string; // jsdom has no file: URL, so from the project folder vitest runs in

// jsdom lays nothing out: each option is 80 px wide, side by side
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) { return this.tagName === "LABEL" ? [...this.parentElement!.querySelectorAll("label")].indexOf(this as HTMLLabelElement) * 80 : 0; });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

function Os() {
  const [v, set] = useState<"windows" | "mac">("windows");
  return <Segmented name="Your computer" value={v} options={[{ v: "windows", label: "Windows" }, { v: "mac", label: "Mac" }]} onChange={set} />;
}
const frame = () => act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));

describe("the Windows/Mac switch's glide", () => {
  it("stretches while it starts to move, lets go, and marks the picked label; a quick second pick keeps it stretched from then", async () => {
    render(<Os />);
    await frame(); // shown: the next pick glides
    const g = screen.getByRole("radiogroup", { name: "Your computer" });
    expect(g.dataset.moving).toBeUndefined();
    expect(screen.getByText("Windows").closest("label")!.hasAttribute("data-on")).toBe(true);
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("radio", { name: "Mac" }));
    expect(g.dataset.moving).toBe("");
    expect(g.style.getPropertyValue("--x")).toBe("80px");
    expect(screen.getByText("Mac").closest("label")!.hasAttribute("data-on")).toBe(true);
    act(() => { vi.advanceTimersByTime(60); });
    fireEvent.click(screen.getByRole("radio", { name: "Windows" })); // turned back mid-glide
    expect(g.style.getPropertyValue("--x")).toBe("0px");
    act(() => { vi.advanceTimersByTime(100); });
    expect(g.dataset.moving).toBe(""); // timed from the second pick, not the first
    act(() => { vi.advanceTimersByTime(10); });
    expect(g.dataset.moving).toBeUndefined();
  });

  it("doesn't stretch on the first placing", () => {
    render(<Os />);
    expect(screen.getByRole("radiogroup").dataset.moving).toBeUndefined();
  });

  it("glides on its own soft spring, slower than the buttons, and sits still under reduced motion", () => {
    expect(css).toMatch(/\.segmented\[data-ready\] > \.segmented-thumb \{ transition: translate 520ms var\(--seg-spring\)/);
    expect(css).toMatch(/--seg-spring: linear\(0,[^)]*1\.03/); // a small visible overshoot
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.segmented\[data-ready\] > \.segmented-thumb \{ transition: none; \}/);
    expect(css).toMatch(/prefers-reduced-motion: no-preference\) \{\s*\.segmented\[data-ready\]\[data-moving\] > \.segmented-thumb \{ scale: 1\.06 1;/);
  });
});
