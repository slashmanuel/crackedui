import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { templateById, useDraft } from "./theme-state";
import { BUILT_IN, setWallpaperTo } from "./pictures";
import { describe as words } from "./change-words";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const seen = vi.hoisted(() => ({ known: [] as (string[] | undefined)[] }));
vi.mock("./wall-colours", () => ({ wallColours: async (_t: unknown, _url: unknown, known?: string[]) => { seen.known.push(known); await new Promise((r) => setTimeout(r, known ? 20 : 0)); return { colours: ["#123456"], accent: known?.[0] ?? "#2effc4" }; } }));
const { followWallpaper, matchNow, useMatchWall } = await import("./match-wall");

const s = () => useDraft.getState(), accent = () => s().draft.designTokens.color.accent, wall = () => s().draft.displays[0].wallpaper.asset;
const settle = () => new Promise((r) => setTimeout(r, 40));
const mine = { ...BUILT_IN[0].asset, id: "pic-mine", sha256: "a".repeat(64), file: "mine.jpg" }; // a picture of your own
let stop: () => void;
beforeEach(() => {
  localStorage.clear(); seen.known.length = 0;
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
  useMatchWall.getState().set(true);
  stop = followWallpaper();
});
afterEach(() => stop());

describe("match the wallpaper", () => {
  it("a new wallpaper brings its accent, and one undo takes both back", async () => {
    const before = accent();
    s().edit((d) => setWallpaperTo(d, mine)); await settle();
    expect(accent()).toBe("#2effc4");
    expect(s().past).toHaveLength(1); // one step, not two
    expect(words(s().past[0].draft, s().draft)).toBe("Wallpaper changed, accent matched"); // and its note says both
    s().back(); await settle();
    expect(wall()).toBe(templateById("midnight-city").displays[0].wallpaper.asset);
    expect(accent()).toBe(before); // going back a step doesn't work out a new accent for the old picture
    expect(s().future).toHaveLength(1);
    expect(useMatchWall.getState().on).toBe(true); // Undo putting the old accent back isn't a colour picked by hand
    s().forward(); await settle();
    expect(accent()).toBe("#2effc4"); // redo brings the pair back, and nothing recolours on the way
    expect(s().past).toHaveLength(1);
    expect(useMatchWall.getState().on).toBe(true); // nor does Redo count as a colour picked by hand
  });

  it("two quick changes: the last wallpaper's accent wins, even when the first one answers later", async () => {
    s().edit((d) => setWallpaperTo(d, BUILT_IN.find((b) => b.name === "Arena")!.asset));
    s().edit((d) => setWallpaperTo(d, mine)); await settle();
    expect(accent()).toBe("#2effc4");
    expect(s().past).toHaveLength(2);
  });

  it("a template's own picture uses the colours picked for it", async () => {
    s().edit((d) => setWallpaperTo(d, BUILT_IN.find((b) => b.name === "Arena")!.asset)); await settle();
    expect(seen.known[seen.known.length - 1]?.[0]).toBe("#9cff2e");
    expect(accent()).toBe("#9cff2e");
  });

  it("picking an accent yourself turns it off, and then a new wallpaper keeps your colour", async () => {
    s().edit((d) => { d.designTokens.color.accent = "#ff0000"; });
    expect(useMatchWall.getState().on).toBe(false);
    expect(localStorage.getItem("crackedui.match-wall")).toBe("off");
    s().edit((d) => setWallpaperTo(d, mine)); await settle();
    expect(accent()).toBe("#ff0000");
  });

  it("leaves a template or an undo alone", async () => {
    s().pick("arena"); await settle();
    expect(accent()).toBe(templateById("arena").designTokens.color.accent);
    s().back(); await settle();
    expect(seen.known).toHaveLength(0);
  });

  it("Reset, Undo reset and opening a saved version neither recolour nor switch it off", async () => {
    s().edit((d) => setWallpaperTo(d, mine)); await settle(); // edited: a new picture and its accent
    s().pick("midnight-city"); await settle(); // Reset to Midnight City
    expect(accent()).toBe(templateById("midnight-city").designTokens.color.accent);
    s().restore(); await settle(); // Undo reset
    expect(accent()).toBe("#2effc4");
    s().open("midnight-city", templateById("midnight-city")); await settle(); // a saved version of the same theme
    expect(accent()).toBe(templateById("midnight-city").designTokens.color.accent);
    expect(useMatchWall.getState().on).toBe(true);
    expect(seen.known).toHaveLength(1); // only the wallpaper edit was matched
  });

  it("a colour picked, or the switch turned off, while the picture is still being read wins", async () => {
    const arena = BUILT_IN.find((b) => b.name === "Arena")!.asset; // answers 20 ms later
    s().edit((d) => setWallpaperTo(d, arena));
    s().edit((d) => { d.designTokens.color.accent = "#ff0000"; }); await settle();
    expect(accent()).toBe("#ff0000");
    useMatchWall.getState().set(true);
    s().edit((d) => setWallpaperTo(d, BUILT_IN.find((b) => b.name === "Cloud Nine")!.asset));
    useMatchWall.getState().set(false); await settle();
    expect(accent()).toBe("#ff0000");
  });

  it("a saved theme opened while the picture is read keeps its own accent, even with the same picture", async () => {
    s().edit((d) => setWallpaperTo(d, BUILT_IN.find((b) => b.name === "Arena")!.asset));
    const saved = structuredClone(s().draft); saved.designTokens.color.accent = "#00aa55";
    s().open("midnight-city", saved); await settle();
    expect(accent()).toBe("#00aa55");
  });

  it("another change made while the picture is read keeps its own undo step", async () => {
    s().edit((d) => setWallpaperTo(d, BUILT_IN.find((b) => b.name === "Arena")!.asset));
    s().edit((d) => { d.metadata.name = "Mine"; d.components.find((c) => c.type === "dock")!.frame.y -= 4; }); await settle();
    expect(accent()).toBe("#9cff2e");
    expect(s().past).toHaveLength(3); // wallpaper, the other change, the accent: nothing folded away
    s().back();
    expect(s().draft.metadata.name).toBe("Mine"); // one Undo takes back only the accent
  });

  it("turned on by hand, it matches the wallpaper that's there now as a step of its own", async () => {
    useMatchWall.getState().set(false);
    s().edit((d) => { d.designTokens.color.accent = "#ff0000"; });
    useMatchWall.getState().set(true);
    await matchNow(false);
    expect(accent()).toBe("#5cd2ff"); // the stand-in above takes the first hand-picked colour (the real choice is tested in wall-colours-own)
    expect(s().past).toHaveLength(2); // its own undo step
    s().back();
    expect(accent()).toBe("#ff0000");
  });
});
