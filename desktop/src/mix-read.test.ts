import { describe, expect, it } from "vitest";
import { checkTheme } from "./schema/theme";
import { mix, readable, startPicks } from "./mix";

// a plain white screen at a tenth of 1920x1080, the size the look check reads
const white = { width: 192, height: 108, data: new Uint8ClampedArray(192 * 108 * 4).fill(255), colorSpace: "srgb" } as ImageData;

describe("keeping a mix readable", () => {
  it("a light-text clock on a white picture is fixed, and the result still passes the theme check", () => {
    const raw = mix({ ...startPicks("ink-paper"), colours: "midnight-city" });
    const { t, fixed } = readable(raw, white);
    expect(fixed).toContain("Made the clock easier to read");
    expect(JSON.stringify(t.components.find((c) => c.type === "clock")!.style)).not.toBe(JSON.stringify(raw.components.find((c) => c.type === "clock")!.style));
    expect(checkTheme(t).ok).toBe(true);
    expect(raw.designTokens.color.text).toBe(mix({ ...startPicks("ink-paper"), colours: "midnight-city" }).designTokens.color.text); // the mix itself isn't changed
  });

  it("with no picture to measure, nothing is guessed", () => {
    const raw = mix(startPicks("arena"));
    expect(readable(raw, null)).toEqual({ t: raw, fixed: [], left: [] });
  });

  it("fixing the dock changes the dock's own icons, never the accent you picked", () => {
    const raw = mix({ ...startPicks("ink-paper"), colours: "ink-paper" });
    for (const p of [raw]) { const d = p.components.find((c) => c.type === "dock")!; d.style.background = "#ffffff"; (p.designTokens.color as Record<string, string>).accent = "#fefefe"; }
    const { t, fixed } = readable(raw, white);
    expect(fixed).toContain("Made the dock icons stand out");
    expect(t.designTokens.color.accent).toBe("#fefefe");
    expect(checkTheme(t).ok).toBe(true);
  });
});
