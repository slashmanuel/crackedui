import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls: { cmd: string; args?: unknown }[] = [];
let song: { title: string; artist: string; playing: boolean } | null = null, loud = { level: 40, muted: false };
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: async (cmd: string, args?: unknown) => { calls.push({ cmd, args }); return cmd === "media_now" ? song : cmd === "volume_now" ? loud : cmd === "work_area" ? { w: 1920, h: 1032 } : null; },
}));
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

const { IslandView } = await import("./island-draw");
const { WidgetView } = await import("./widgets-draw");
const { deskHot, showParts } = await import("./part-windows");
const { freshIsland } = await import("./island-page");
const { templateById } = await import("./theme-state");
const media = await import("./system-media");
type Theme = ReturnType<typeof templateById>;

const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
const t: Theme = templateById("midnight-city");
const island = { ...freshIsland(t), props: { ...freshIsland(t).props, shows: ["media", "volume"] as ("media" | "volume" | "battery")[], expandOnHover: true } };
const widget = (w: number | "auto" = 320) => ({
  id: "music", type: "widget" as const, display: t.displays[0].id, layer: "desktop" as const,
  frame: { anchor: "top-right" as const, x: -40, y: 120, width: w, height: 110 },
  style: { background: "#101418", text: "#ffffff", accent: "#7aa2ff", radius: 12, font: "system" },
  props: { kind: "media" as const, look: "detailed" as const },
});
afterEach(() => { cleanup(); calls.length = 0; song = null; loud = { level: 40, muted: false }; vi.useRealTimers(); });

describe("music and volume in the preview", () => {
  it("asks Windows nothing and says Nothing playing", async () => {
    render(<WidgetView t={t} w={widget() as never} now={new Date()} />);
    await settle();
    expect(calls).toEqual([]);
    expect(screen.getByText("Nothing playing")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  });
});

describe("music and volume on the desktop", () => {
  it("the music widget shows the song and its buttons press play, next and previous", async () => {
    media.goLive();
    song = { title: "Glory Box", artist: "Portishead", playing: true };
    render(<WidgetView t={t} w={widget() as never} now={new Date()} />);
    await settle();
    expect(screen.getByText("Glory Box")).toBeTruthy();
    expect(screen.getByText("Portishead")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(calls.filter((c) => c.cmd === "media_act").map((c) => c.args)).toEqual([{ action: "toggle" }, { action: "next" }, { action: "previous" }]);
  });

  it("the island names a new song for a moment, shows Windows' volume when it changes, and plays or pauses on a click", async () => {
    media.goLive();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<IslandView t={t} p={island} />);
    await settle();
    const pill = document.querySelector<HTMLElement>('[data-part="island"]')!;
    expect(pill.dataset.state).toBe("rest"); // the first volume reading is only remembered
    fireEvent.click(pill);
    expect(calls.some((c) => c.cmd === "media_act")).toBe(false); // nothing playing: a click does nothing

    song = { title: "Glory Box", artist: "Portishead", playing: true };
    await act(async () => { vi.advanceTimersByTime(1600); });
    await settle();
    expect(pill.dataset.state).toBe("media");
    expect(pill.textContent).toContain("Glory Box by Portishead");
    fireEvent.click(pill);
    expect(calls.filter((c) => c.cmd === "media_act").map((c) => c.args)).toEqual([{ action: "toggle" }]);

    await act(async () => { vi.advanceTimersByTime(2100); });
    loud = { level: 75, muted: false };
    await act(async () => { vi.advanceTimersByTime(700); });
    await settle();
    expect(pill.dataset.state).toBe("volume");
    expect(pill.textContent).toContain("75");
  });

  it("an island that shows music takes clicks on its pill even when it doesn't grow on hover", async () => {
    const still = (shows: ("media" | "volume" | "battery")[]) => ({ ...t, components: [...t.components.filter((c) => c.type !== "island"), { ...island, props: { ...island.props, expandOnHover: false, shows } }] });
    const inside = async (shows: ("media" | "volume" | "battery")[]) => { calls.length = 0; await showParts(still(shows) as never); return (calls.find((c) => c.cmd === "show_part" && (c.args as { part: string }).part === "island")!.args as { inside?: unknown }).inside; };
    expect(await inside(["media", "volume"])).toBeTruthy();
    expect(await inside(["volume"])).toBeUndefined(); // nothing to click for: every click goes through
  });

  it("the desk takes the pointer over the music widget only", () => {
    const area = { w: 1920, h: 1032 };
    expect(deskHot({ ...t, components: [...t.components, widget() as never] }, area)).toEqual({ inside: { x: 1920 - 40 - 320, y: 120, w: 320, h: 110 } });
    expect(deskHot({ ...t, components: t.components.filter((c) => c.type !== "widget") }, area)).toEqual({});
    expect(deskHot({ ...t, components: [...t.components, widget("auto") as never] }, area)).toEqual({}); // no size, no spot to take
  });
});
