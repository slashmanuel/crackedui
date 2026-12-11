import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
import { BUILT_IN } from "./pictures";
import { sceneOf } from "./live-wall";
import { templateById } from "./theme-state";
import { defaultPlan, parsePlan, slotsNow, useSchedule, withPicture } from "./wall-schedule";

const at = (h: number, m = 0, day = 15) => new Date(2026, 11, day, h, m, 0, 0);
const plan = () => defaultPlan().slots; // 06:00, 11:00, 18:00, 22:00

describe("which slot is showing", () => {
  it("picks the latest slot that has started, and the next one after it", () => {
    const a = slotsNow(plan(), at(7));
    expect([a.now, a.next]).toEqual([0, 1]);
    expect(a.nextAt).toEqual(at(11));
    const b = slotsNow(plan(), at(18)); // a slot starts on its own minute
    expect([b.now, b.next]).toEqual([2, 3]);
  });
  it("wraps past midnight: the last slot runs on until the first one starts", () => {
    const late = slotsNow(plan(), at(23, 30));
    expect([late.now, late.next]).toEqual([3, 0]);
    expect(late.nextAt).toEqual(at(6, 0, 16)); // tomorrow
    const early = slotsNow(plan(), at(3));
    expect([early.now, early.next]).toEqual([3, 0]);
    expect(early.nextAt).toEqual(at(6)); // today
  });
  it("goes by the time, not by the order of the list", () => {
    const s = plan().map((x) => ({ ...x }));
    s[2].at = 8 * 60; // Evening moved before Day
    const r = slotsNow(s, at(9));
    expect([r.now, r.next]).toEqual([2, 1]);
  });
});

describe("what is read back", () => {
  const good = () => JSON.parse(JSON.stringify({ on: true, slots: plan() }));
  it("keeps a good plan", () => expect(parsePlan(good())).toEqual({ on: true, slots: plan() }));
  it.each([
    ["nothing", null], ["text", "x"], ["a number", 3], ["no slots", { on: true }],
    ["three slots", (() => { const p = good(); p.slots.pop(); return p; })()],
    ["a time past midnight", (() => { const p = good(); p.slots[0].at = 1440; return p; })()],
    ["a time with minutes in the fraction", (() => { const p = good(); p.slots[0].at = 5.5; return p; })()],
    ["a picture that isn't a hash", (() => { const p = good(); p.slots[1].sha = "../../x"; return p; })()],
    ["two slots at one time", (() => { const p = good(); p.slots[1].at = p.slots[0].at; return p; })()],
    ["on that isn't true or false", (() => { const p = good(); p.on = "yes"; return p; })()],
  ])("falls back to off for %s", (_, raw) => expect(parsePlan(raw)).toEqual(defaultPlan()));
  it("starts off, with a picture the app ships in every slot", () => {
    const d = defaultPlan(), shipped = BUILT_IN.map((p) => p.asset.sha256);
    expect(d.on).toBe(false);
    expect(d.slots).toHaveLength(4);
    d.slots.forEach((s) => expect(shipped).toContain(s.sha));
  });
});

describe("the saved setting", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { useSchedule.setState({ ...defaultPlan() }); localStorage.clear(); });
  it("is saved when changed and read back on the next start", async () => {
    useSchedule.getState().setOn(true);
    expect(useSchedule.getState().setTime(1, 12 * 60)).toBe(true);
    const sha = BUILT_IN[0].asset.sha256;
    useSchedule.getState().setPicture(3, sha);
    vi.resetModules();
    const again = await import("./wall-schedule");
    const s = again.useSchedule.getState();
    expect([s.on, s.slots[1].at, s.slots[3].sha]).toEqual([true, 720, sha]);
  });
  it("starts off when what is stored is damaged", async () => {
    localStorage.setItem("wall-schedule", "{not json");
    vi.resetModules();
    expect((await import("./wall-schedule")).useSchedule.getState().on).toBe(false);
    localStorage.setItem("wall-schedule", JSON.stringify({ on: true, slots: [{ at: 1, sha: "x" }] }));
    vi.resetModules();
    expect((await import("./wall-schedule")).useSchedule.getState().on).toBe(false);
  });
  it("won't give two slots the same time", () => {
    expect(useSchedule.getState().setTime(0, 18 * 60)).toBe(false); // Evening starts then
    expect(useSchedule.getState().slots[0].at).toBe(6 * 60);
    expect(useSchedule.getState().setTime(0, -5)).toBe(false);
    expect(useSchedule.getState().setTime(0, 1440)).toBe(false);
  });
  it("still works when storage is blocked", () => {
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(() => useSchedule.getState().setOn(true)).not.toThrow();
    expect(useSchedule.getState().on).toBe(true);
    set.mockRestore();
  });
});

describe("the picture a slot swaps in", () => {
  it("replaces the theme's picture without touching the theme it came from", () => {
    const t = templateById("midnight-city"), mocha = templateById("catppuccin-mocha");
    const asset = mocha.assets.find((a) => a.id === mocha.displays[0].wallpaper.asset)!;
    const w = withPicture(t, asset);
    expect(w.assets.find((a) => a.id === w.displays[0].wallpaper.asset)?.sha256).toBe(asset.sha256);
    expect(t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)?.sha256).not.toBe(asset.sha256);
    expect(sceneOf(w)).toBe("mocha"); // a living wallpaper follows the picture showing
    expect(sceneOf(t)).toBe("midnight");
  });
});
