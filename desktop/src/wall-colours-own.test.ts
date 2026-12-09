import { describe, expect, it, vi } from "vitest";
import { dockRect, inBox, ratio } from "./dock-fit";
import { templateById } from "./theme-state";
import { dockOf } from "./preview";
import { resolve } from "./schema/theme";
import { SUITS } from "./swatches";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
// a dusky photo of your own: two dark blues 25° apart and a dull purple; jsdom has no canvas, so the small screen is made by hand
const dusk = vi.hoisted(() => {
  const W = 128, H = 72, data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set(i < W * H * 0.5 ? [10, 30, 45, 255] : i < W * H * 0.8 ? [12, 18, 50, 255] : [120, 100, 140, 255], i * 4);
  return { width: W, height: H, data };
});
vi.mock("./dock-fit", async (real) => ({ ...(await real<typeof import("./dock-fit")>()), screenPixels: async () => dusk }));
const { colourName, wallColours } = await import("./wall-colours");
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// what the dock's surface looks like over this picture, worked out the way the app does (surface at 80%)
const behind = (t: ReturnType<typeof templateById>) => {
  const under = inBox(dusk as ImageData, dockRect(t)), surface = rgb(resolve(t, dockOf(t).style.background));
  return surface.map((v, i) => v * 0.8 + 0.2 * under.reduce((n, p) => n + p[i], 0) / under.length);
};

describe("colours worked out from your own picture", () => {
  it("reach 3:1 on the dock like the hand-picked ones, and never offer two with the same name", async () => {
    const t = templateById("midnight-city"), got = (await wallColours(t, "mine.jpg"))!;
    const names = got.colours.map(colourName);
    expect(new Set(names).size).toBe(names.length);
    expect(got.colours.length).toBeLessThan(3); // the two dark blues are one choice
    for (const c of got.colours) expect(ratio(rgb(c), behind(t)), c).toBeGreaterThanOrEqual(3);
    expect(got.colours).toContain(got.accent);
  });

  it("a template's own picture: the accent is the boldest hand-picked colour that reads on its dock", async () => {
    const t = templateById("midnight-city"), known = SUITS["midnight-city"].map(([h]) => h), got = (await wallColours(t, "x.jpg", known))!;
    expect(got.colours).toEqual(known);
    expect(known).toContain(got.accent);
    expect(ratio(rgb(got.accent), behind(t))).toBeGreaterThanOrEqual(3);
  });

  it("no picture to read, no colours", async () => {
    expect(await wallColours(templateById("midnight-city"), null)).toBeNull();
  });
});
