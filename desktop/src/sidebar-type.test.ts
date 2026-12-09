import { describe, expect, it } from "vitest";
import app from "./App.tsx?raw";

describe("the sidebar's text keeps the app's 12 px floor", () => {
  it("no size under 12 px in App.tsx (section headings, counts, Ctrl K, the folded Menu label)", () => {
    const sizes = [...app.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => +m[1]);
    expect(sizes.length).toBeGreaterThan(5);
    expect(sizes.filter((n) => n < 12)).toEqual([]);
  });
});
