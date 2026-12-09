import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

// prefs.ts reads matchMedia as soon as it is imported, so the stub must exist before the imports run
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const { GlassThemeSwitch } = await import("./glass-switch");
const { usePrefs } = await import("./prefs");

beforeEach(() => { usePrefs.setState({ mode: "system" }); document.documentElement.dataset.theme = "dark"; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const sw = () => screen.getByRole("switch", { name: "Dark mode" });

describe("glass theme switch", () => {
  it("toggles from the keyboard and reports its state", async () => {
    render(<GlassThemeSwitch />);
    expect(sw().getAttribute("aria-checked")).toBe("true");
    await act(async () => { fireEvent.click(sw(), { detail: 0 }); await Promise.resolve(); }); // Space/Enter arrive as a click with detail 0; the page observer reports a tick later
    expect(usePrefs.getState().mode).toBe("light");
    expect(sw().getAttribute("aria-checked")).toBe("false");
  });

  it("does nothing when asked for the side it is already on, so Match Windows stays on", () => {
    render(<GlassThemeSwitch />);
    fireEvent.keyDown(sw(), { key: "ArrowRight" }); // already dark
    expect(usePrefs.getState().mode).toBe("system");
  });

  it("follows the page when Windows changes the theme", async () => {
    render(<GlassThemeSwitch />);
    await act(async () => { document.documentElement.dataset.theme = "light"; await Promise.resolve(); });
    expect(sw().getAttribute("aria-checked")).toBe("false");
  });

  it("builds the lens map once, on a CPU canvas, so startup never waits on a GPU readback", () => {
    const fake = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };
    const get = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fake as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,x");
    for (let i = 0; i < 3; i++) { render(<GlassThemeSwitch />); cleanup(); }
    render(<GlassThemeSwitch />);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][1]).toEqual({ willReadFrequently: true });
    expect(document.querySelector("feImage")?.getAttribute("href")).toBe("data:image/png;base64,x");
  });

  it("works the same in the collapsed sidebar", () => {
    render(<GlassThemeSwitch compact />);
    fireEvent.click(sw());
    expect(usePrefs.getState().mode).toBe("light");
  });
});
