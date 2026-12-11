import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { clicks, installClicks, useClicks } from "./click-sounds";

let stop = () => {};
beforeEach(() => { localStorage.clear(); useClicks.setState({ on: true }); stop = installClicks(); });
afterEach(() => { stop(); cleanup(); vi.restoreAllMocks(); });
const heard = () => vi.spyOn(clicks, "play").mockImplementation(() => {});

describe("click sounds", () => {
  it("taps when a button goes down, once, and also for Enter or Space", () => {
    const p = heard();
    render(<button type="button">Save</button>);
    const b = screen.getByRole("button");
    fireEvent.pointerDown(b, { button: 0 }); fireEvent.click(b, { detail: 1 });
    expect(p.mock.calls).toEqual([["press"]]);
    fireEvent.keyDown(b, { key: "Enter" }); fireEvent.click(b, { detail: 0 }); // the keyboard: no pointerdown first
    expect(p.mock.calls).toEqual([["press"], ["press"]]);
    b.click(); // a script, not a person
    expect(p.mock.calls).toHaveLength(2);
  });

  it("says on or off for a checkbox and a switch, ticks for a choice, and stays quiet for disabled buttons", async () => {
    const p = heard();
    render(<>
      <input type="checkbox" aria-label="Mac too" />
      <button type="button" role="switch" aria-checked="false" onClick={(e) => { const b = e.currentTarget; setTimeout(() => b.setAttribute("aria-checked", "true"), 50); }}>Dark</button>
      <button type="button" role="switch" aria-checked="true" onClick={(e) => e.currentTarget.setAttribute("aria-checked", "true")}>Stays</button>
      <select aria-label="Screen" defaultValue="a"><option value="a">A</option><option value="b">B</option></select>
      <button type="button" disabled>Nope</button>
    </>);
    fireEvent.click(screen.getByRole("checkbox"));
    const [late, stays] = screen.getAllByRole("switch");
    fireEvent.pointerDown(late, { button: 0 }); fireEvent.click(late, { detail: 1 }); // flips a little later, like a view transition
    fireEvent.click(stays, { detail: 1 }); // released where it already was: no change, no sound
    await new Promise((r) => setTimeout(r, 80));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "b" } });
    fireEvent.pointerDown(screen.getByText("Nope"), { button: 0 });
    expect(p.mock.calls).toEqual([["on"], ["on"], ["tick"]]);
  });

  it("plays nothing once turned off, and remembers that", async () => {
    useClicks.getState().set(false);
    expect(localStorage.getItem("crackedui.clicks")).toBe("off");
    const made = vi.fn();
    (globalThis as { AudioContext?: unknown }).AudioContext = class { constructor() { made(); } };
    render(<button type="button">Save</button>);
    fireEvent.pointerDown(screen.getByRole("button"), { button: 0 });
    expect(made).not.toHaveBeenCalled();
    delete (globalThis as { AudioContext?: unknown }).AudioContext;
  });

  it("keeps every tap quiet and short", () => {
    const peaks: number[] = [], ends: number[] = [];
    const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime(v: number) { peaks.push(v); }, exponentialRampToValueAtTime(_v: number, at: number) { ends.push(at); }, value: 0 });
    const node = () => ({ connect() {}, start() {}, stop() {}, type: "", frequency: param(), Q: param(), gain: param(), buffer: null });
    (globalThis as { AudioContext?: unknown }).AudioContext = class {
      state = "running"; currentTime = 0; sampleRate = 8000; destination = {};
      createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node;
      createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
    };
    for (const k of ["press", "tick", "on", "off"] as const) clicks.play(k);
    expect(peaks.length).toBeGreaterThan(0);
    expect(Math.max(...peaks)).toBeLessThanOrEqual(0.05);
    expect(Math.max(...ends.filter((t) => t > 0.001))).toBeLessThan(0.2); // the longest sound, the switch's second note, ends inside 0.2 s
    delete (globalThis as { AudioContext?: unknown }).AudioContext;
  });
});
