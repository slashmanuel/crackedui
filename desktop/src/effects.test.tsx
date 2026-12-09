import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
import { gpuVerdict, lite, useEffects } from "./prefs";
afterEach(cleanup);

describe("Effects", () => {
  it("Light turns lite mode on, Full turns it off, Auto follows what the computer looks like, and the choice is kept", () => {
    useEffects.getState().setEffects("light");
    expect(lite()).toBe(true);
    expect(localStorage.getItem("effects")).toBe("light");
    useEffects.getState().setEffects("full");
    expect(lite()).toBe(false);
    useEffects.setState({ slow: true, slowWhy: "a test said so" });
    useEffects.getState().setEffects("auto");
    expect(lite()).toBe(true);
    useEffects.setState({ slow: false });
    useEffects.getState().setEffects("auto");
    expect(lite()).toBe(false);
  });

  it("Settings says what Auto chose and why", async () => {
    const { MemoryRouter } = await import("react-router");
    const { SettingsPage: Settings } = await import("./settings");
    useEffects.setState({ effects: "auto", slow: true, slowWhy: "no graphics card is helping to draw the app" });
    render(<MemoryRouter><Settings /></MemoryRouter>);
    expect(screen.getByText("Auto chose Light, because no graphics card is helping to draw the app.")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Full" }));
    expect(lite()).toBe(false);
    expect(screen.getByText("Full is on.")).toBeTruthy();
  });

  it("keeps the graphics check for a week, then checks again", () => {
    localStorage.removeItem("effects-gpu");
    const soft = "no graphics card is helping to draw the app";
    const sign = vi.fn((): string | null => soft);
    expect(gpuVerdict(sign, 0)).toBe(soft);
    expect(gpuVerdict(sign, 6 * 864e5)).toBe(soft);
    expect(sign).toHaveBeenCalledTimes(1);
    sign.mockReturnValue(""); // a new driver
    expect(gpuVerdict(sign, 8 * 864e5)).toBe("");
    expect(sign).toHaveBeenCalledTimes(2);
    localStorage.setItem("effects-gpu", "{broken");
    expect(gpuVerdict(sign, 9 * 864e5)).toBe("");
    expect(sign).toHaveBeenCalledTimes(3);
    expect(gpuVerdict(sign, 5 * 864e5)).toBe(""); // the clock was set back: checks again rather than trusting a date in the future
    expect(sign).toHaveBeenCalledTimes(4);
  });

  it("doesn't keep a graphics check that got no answer", () => {
    localStorage.removeItem("effects-gpu");
    const sign = vi.fn((): string | null => null); // WebGL failed this once
    expect(gpuVerdict(sign, 0)).toBe("");
    expect(localStorage.getItem("effects-gpu")).toBeNull();
    sign.mockReturnValue("no graphics card is helping to draw the app");
    expect(gpuVerdict(sign, 1)).toBe("no graphics card is helping to draw the app");
    localStorage.removeItem("effects-gpu");
  });
});
