import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Preview } from "./preview";
import { BUILT_IN } from "./pictures";
import { templateById, useDraft } from "./theme-state";
import { defaultPlan, useSchedule } from "./wall-schedule";

vi.hoisted(() => { window.matchMedia = ((q: string) => ({ matches: (globalThis as { __reduce?: boolean }).__reduce && /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const wallOf = (id: string) => { const t = templateById(id); return t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)!.file.replace(/.jpe?g$/, ""); };
const bg = (c: HTMLElement) => c.querySelector<HTMLElement>("figure")!.style.background;
const day = (h: number, m = 0, s = 0) => new Date(2026, 11, 15, h, m, s);
// the plan's pictures: Morning study-os, Day cloud-nine, Evening lofi-room, Night midnight-city
let anims: Element[] = [];
beforeEach(() => {
  localStorage.clear(); (globalThis as { __reduce?: boolean }).__reduce = false; anims = [];
  useDraft.setState({ baseId: "arena", draft: templateById("arena"), undo: null, parkedClock: null, past: [], future: [] });
  useSchedule.setState({ ...defaultPlan() });
  HTMLElement.prototype.animate = vi.fn(function (this: Element) { anims.push(this); return { onfinish: null, cancel() {} }; }) as never;
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); delete (HTMLElement.prototype as { animate?: unknown }).animate; useSchedule.setState({ ...defaultPlan() }); });

describe("the preview follows the time of day", () => {
  it("draws the theme's own picture while the schedule is off", () => {
    vi.setSystemTime(day(19));
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    expect(bg(container)).toContain(wallOf("arena"));
    expect(bg(container)).not.toContain(wallOf("lofi-room"));
  });

  it("draws the slot for the current time when it is on, and switches at the boundary without a reload", () => {
    vi.setSystemTime(day(17, 59, 30));
    useSchedule.setState({ on: true });
    const timeout = vi.spyOn(globalThis, "setTimeout");
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    expect(bg(container)).toContain(wallOf("cloud-nine")); // Day, until 18:00
    const waits = timeout.mock.calls.map((c) => c[1] as number).filter((n) => n > 25_000 && n < 40_000);
    expect(waits.length).toBeGreaterThan(0); // one timer to the next boundary, not a poll
    act(() => { vi.advanceTimersByTime(29_000); });
    expect(bg(container)).toContain(wallOf("cloud-nine"));
    act(() => { vi.advanceTimersByTime(2_000); });
    expect(bg(container)).toContain(wallOf("lofi-room")); // Evening
    expect(bg(container)).not.toContain(wallOf("cloud-nine"));
  });

  it("crosses over to a new picture with a fade, and without one when motion is reduced", () => {
    vi.setSystemTime(day(17, 59, 50));
    useSchedule.setState({ on: true });
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    anims = [];
    act(() => { vi.advanceTimersByTime(11_000); });
    expect(container.querySelector("[data-slot-fade]")).toBeTruthy();
    expect(anims.some((e) => (e as HTMLElement).dataset.slotFade !== undefined)).toBe(true);
    cleanup();

    (globalThis as { __reduce?: boolean }).__reduce = true;
    vi.setSystemTime(day(21, 59, 50));
    const r = render(<Preview t={useDraft.getState().draft} />);
    anims = [];
    act(() => { vi.advanceTimersByTime(11_000); });
    expect(bg(r.container)).toContain(wallOf("midnight-city")); // it still changes
    expect(r.container.querySelector("[data-slot-fade]")).toBeNull();
  });

  it("draws the slot's picture straight away when the preview opens: no fade until the clock moves to another slot", () => {
    vi.setSystemTime(day(19));
    useSchedule.setState({ on: true });
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    expect(bg(container)).toContain(wallOf("lofi-room"));
    expect(container.querySelector("[data-slot-fade]")).toBeNull(); // opening the page isn't a change of picture
    expect(anims.some((e) => (e as HTMLElement).dataset.slotFade !== undefined)).toBe(false);
  });

  it("turned on late in the day, it goes straight to that slot: no flash of the morning picture from when the app opened", () => {
    vi.setSystemTime(day(7));
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    vi.setSystemTime(day(23)); // the app stayed open all day with the schedule off
    act(() => { useSchedule.getState().setOn(true); });
    expect(bg(container)).toContain(wallOf("midnight-city"));
    const fade = container.querySelector<HTMLElement>("[data-slot-fade]");
    expect(fade?.style.background ?? "").not.toContain(wallOf("study-os")); // the fade, if any, starts from the theme's picture, never Morning's
  });

  it("leaves other themes' previews alone, and the timer stops when the schedule goes off", () => {
    vi.setSystemTime(day(19));
    useSchedule.setState({ on: true });
    const other = render(<Preview t={templateById("ink-paper")} />);
    expect(bg(other.container)).toContain(wallOf("ink-paper"));
    other.unmount();
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    expect(bg(container)).toContain(wallOf("lofi-room"));
    act(() => { useSchedule.getState().setOn(false); });
    expect(bg(container)).toContain(wallOf("arena"));
    const before = vi.getTimerCount();
    act(() => { vi.advanceTimersByTime(24 * 3600_000); });
    expect(vi.getTimerCount()).toBeLessThanOrEqual(before); // nothing left running for the schedule
  });

  it("falls back to the theme's picture when a slot's own picture is gone", () => {
    vi.setSystemTime(day(19));
    useSchedule.setState({ on: true, slots: defaultPlan().slots.map((s, i) => (i === 2 ? { ...s, sha: "a".repeat(64) } : s)) });
    useDraft.setState({ draft: templateById("ink-paper") }); // not the first template, so a wrong fallback can't match by luck
    const { container } = render(<Preview t={useDraft.getState().draft} />);
    expect(bg(container)).toContain(wallOf("ink-paper"));
  });

  it("a living wallpaper follows the slot's picture, and stays put when the schedule is off", async () => {
    vi.setSystemTime(day(19)); // Evening: lofi-room
    useDraft.setState({ draft: templateById("midnight-city") });
    useSchedule.setState({ on: true });
    const live = (c: HTMLElement) => c.querySelector("[data-live]")?.getAttribute("data-live");
    const r = render(<Preview t={useDraft.getState().draft} />);
    await act(async () => { await vi.dynamicImportSettled(); });
    expect(live(r.container)).toBe("lofi");
    act(() => { useSchedule.getState().setOn(false); });
    expect(live(r.container)).toBe("midnight"); // the theme's own scene is back
  });
});

describe("the settings on the Wallpaper page", () => {
  async function open() {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    vi.useRealTimers(); // the page loads its code in the background
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/wallpaper"] })} />);
    return screen.findByRole("switch", { name: "Change the wallpaper with the time of day" });
  }
  it("is off by default and shows the four slots once it is on", async () => {
    const sw = await open();
    expect((sw as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByLabelText("Evening starts at")).toBeNull();
    fireEvent.click(sw);
    expect(useSchedule.getState().on).toBe(true);
    for (const n of ["Morning", "Day", "Evening", "Night"]) {
      expect(screen.getByLabelText(`${n} starts at`)).toBeTruthy();
      expect(screen.getByLabelText(`${n} wallpaper`)).toBeTruthy();
    }
    const note = screen.getByRole("region", { name: "Wallpaper settings" }).textContent!;
    expect(note).toMatch(/changes the preview/i);
    expect(note).toMatch(/Apply to Windows/);
  });

  it("says which picture is showing and when the next one comes", async () => {
    const sw = await open();
    fireEvent.click(sw);
    const status = screen.getByRole("status", { name: "Wallpaper schedule" });
    expect(status.textContent).toMatch(/Showing now: .+ \(\w+\)\./);
    expect(status.textContent).toMatch(/\w+'s picture from \d/);
  });

  it("changes a slot's time and picture, and refuses a time another slot has", async () => {
    const sw = await open();
    fireEvent.click(sw);
    fireEvent.change(screen.getByLabelText("Evening starts at"), { target: { value: "19:30" } });
    expect(useSchedule.getState().slots[2].at).toBe(19 * 60 + 30);
    const pick = screen.getByLabelText("Night wallpaper") as HTMLSelectElement;
    const sha = BUILT_IN[1].asset.sha256;
    fireEvent.change(pick, { target: { value: sha } });
    expect(useSchedule.getState().slots[3].sha).toBe(sha);
    fireEvent.change(screen.getByLabelText("Night starts at"), { target: { value: "06:00" } }); // Morning's time
    expect(useSchedule.getState().slots[3].at).toBe(22 * 60);
    expect(within(screen.getByRole("region", { name: "Wallpaper settings" })).getByText(/already starts at/)).toBeTruthy();
  });

  it("lets a time be typed through another slot's time: the field keeps what you typed, and goes back only when you leave it", async () => {
    const sw = await open();
    fireEvent.click(sw);
    const evening = screen.getByLabelText("Evening starts at") as HTMLInputElement;
    fireEvent.change(evening, { target: { value: "11:00" } }); // the hour typed first lands on Day's time
    expect(evening.value).toBe("11:00"); // not snapped back to 18:00 under the typing
    expect(useSchedule.getState().slots[2].at).toBe(18 * 60);
    fireEvent.change(evening, { target: { value: "11:30" } });
    expect(useSchedule.getState().slots[2].at).toBe(11 * 60 + 30);
    fireEvent.change(evening, { target: { value: "06:00" } }); // Morning's time, then the field is left
    fireEvent.blur(evening);
    expect(evening.value).toBe("11:30");
  });

  it("offers only pictures the app has", async () => {
    const sw = await open();
    fireEvent.click(sw);
    const values = [...(screen.getByLabelText("Morning wallpaper") as HTMLSelectElement).options].map((o) => o.value);
    expect(values).toEqual(BUILT_IN.map((p) => p.asset.sha256));
  });
});
