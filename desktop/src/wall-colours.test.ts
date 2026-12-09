import { describe, expect, it, vi } from "vitest";
import { ratio } from "./dock-fit";
import { colourName, palette, pickAccent, readable } from "./wall-colours";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const fill = (parts: [number[], number][]) => parts.flatMap(([c, n]) => Array.from({ length: n }, () => c));
const night = fill([[[16, 24, 48], 700], [[40, 200, 240], 200], [[240, 80, 180], 90], [[255, 255, 255], 10]]); // navy sky, cyan and pink neon

describe("colours from a wallpaper", () => {
  it("lists the picture's colours by how much of it they cover, leaving out white specks and near-copies", () => {
    const p = palette(night);
    expect(p).toHaveLength(3);
    expect(colourName(p[0])).toBe("Deep blue");
    expect(colourName(p[1])).toBe("Cyan");
    expect(colourName(p[2])).toBe("Pink");
    expect(palette(fill([[[30, 200, 240], 500], [[34, 196, 236], 500]]))).toHaveLength(1); // two shades of the same cyan are one colour
  });

  it("falls back to the greys of a picture with no colour", () => {
    expect(palette(fill([[[90, 90, 90], 600], [[200, 200, 200], 400]])).map(colourName)).toEqual(["Grey", "Light grey"]);
  });

  it("takes the boldest colour that reads at 3:1 on the dock, not simply the biggest", () => {
    const dark = [20, 26, 40];
    const a = pickAccent(palette(night), dark)!;
    expect(colourName(a)).toBe("Cyan");
    expect(ratio(rgb(a), dark)).toBeGreaterThanOrEqual(3);
  });

  it("makes the boldest colour lighter on a dark dock and darker on a light one when none reads as it is", () => {
    const lightDock = [240, 240, 245], pale = ["#ffd0e8", "#d8f0ff"];
    const a = pickAccent(pale, lightDock)!;
    expect(ratio(rgb(a), lightDock)).toBeGreaterThanOrEqual(3);
    expect(readable("#2a1f5c", [10, 12, 20])).not.toBe("#2a1f5c"); // too dark on a dark dock: lifted
    expect(readable("#5cd2ff", [10, 12, 20])).toBe("#5cd2ff"); // already reads: left alone
    expect(pickAccent([], lightDock)).toBeNull();
  });

  it("names colours in plain words", () => {
    expect(["#c8402f", "#ffd36e", "#3f74b0", "#ffffff", "#2b2b2b"].map(colourName)).toEqual(["Red", "Light yellow", "Blue", "White", "Deep grey"]);
  });
});
