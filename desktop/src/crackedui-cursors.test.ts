import { describe, expect, it } from "vitest";
import { encodeCur, look, SHAPES, staleCursors } from "./crackedui-cursors";
import type { Kept } from "./files";
import { sniff } from "./files";
import { CURSOR_ROLES } from "./schema/theme";

const img = (px: number, hot: [number, number]) => {
  const rgba = new Uint8ClampedArray(px * px * 4);
  rgba.set([10, 20, 30, 40], 0); // top-left pixel: R G B A
  return { px, hot, rgba };
};

describe("CrackedUI cursors", () => {
  it("has a shape for every pointer role, each clicking inside its square", () => {
    for (const r of CURSOR_ROLES) {
      const [x, y] = SHAPES[r].hot;
      expect(x >= 0 && x < 32 && y >= 0 && y < 32, r).toBe(true);
    }
  });

  it("writes a real .cur: the app's own check takes it as a still cursor", () => {
    const f = encodeCur([img(32, [5, 3]), img(48, [5, 3])]);
    expect(sniff(f)).toMatchObject({ kind: "cursor", ext: "cur", animated: false });
    const v = new DataView(f.buffer);
    expect(v.getUint16(4, true)).toBe(2); // two sizes
    expect(f.length).toBe(6 + 32 + (40 + 32 * 32 * 4 + 4 * 32) + (40 + 48 * 48 * 4 + 8 * 48));
  });

  it("scales the hotspot with each size and stores rows bottom-up as BGRA", () => {
    const f = encodeCur([img(32, [5, 3]), img(48, [5, 3])]), v = new DataView(f.buffer);
    expect([v.getUint16(10, true), v.getUint16(12, true)]).toEqual([5, 3]);
    expect([v.getUint16(26, true), v.getUint16(28, true)]).toEqual([8, 5]); // 5 × 1.5 rounds to 8, 3 × 1.5 to 5
    const at = v.getUint32(18, true);
    expect(v.getInt32(at + 8, true)).toBe(64); // height counts the mask too
    const last = at + 40 + (31 * 32) * 4; // the top row is stored last
    expect([...f.slice(last, last + 4)]).toEqual([30, 20, 10, 40]);
  });

  it("a new set replaces only cursors the app drew before, keeping ones a saved theme uses and your own files, whatever their name", () => {
    const k = (sha256: string, name: string, kind: Kept["kind"] = "cursor") => ({ sha256, name, kind }) as Kept;
    const items = [k("new", "CrackedUI Busy"), k("old", "CrackedUI Busy"), k("saved", "CrackedUI Move"), k("mine", "CrackedUI Busy"), k("snd", "CrackedUI chime", "sound")];
    expect(staleCursors(items, new Set(["new"]), new Set(["saved"]), new Set(["new", "old", "saved", "snd"])).map((f) => f.sha256)).toEqual(["old"]);
  });

  it("tints with the theme's accent, and falls back to the cloud's blue when the accent is a token link", () => {
    expect(look("tint", "#ff0000").bottom).toBe("rgba(209, 0, 0, 0.97)");
    expect(look("tint", "{color.primary}").bottom).toBe(look("tint", "#2d6bf3").bottom);
  });
});
