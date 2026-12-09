import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { themeLoad } from "./theme-load";
import { templateById } from "./theme-state";
import { useLive } from "./live-wall";
import type { Theme } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useLive.setState({ on: true }); });
afterEach(cleanup);

const withBar = (t: Theme, autoHide: boolean) => {
  const x = structuredClone(t), bar = x.components.find((c) => c.type === "taskbar");
  if (bar) bar.props.autoHide = autoHide;
  return x;
};
const withWeather = (t: Theme) => {
  const x = structuredClone(t);
  x.components.push({ id: "w1", type: "widget", display: x.displays[0].id, frame: { anchor: "top-left", x: 24, y: 24, width: 300, height: 160 }, layer: "desktop", props: { kind: "weather", look: "small", units: "c" }, style: {} } as never);
  return x;
};

describe("how hard a theme makes the computer work", () => {
  it("calls a moving wallpaper busy, and light once it's held still", () => {
    const t = templateById("midnight-city");
    expect(themeLoad(t, "")).toMatchObject({ level: "busy" });
    expect(themeLoad(t, "").why[0]).toMatch(/wallpaper moves all the time/);
    expect(themeLoad(t, "Motion is off.")).toEqual({ level: "light", why: [] });
  });

  it("counts the glass over a moving wallpaper in one plain sentence, hidden taskbar or not", () => {
    const t = templateById("catppuccin-mocha"); // the template with a taskbar and a moving wallpaper
    for (const hide of [false, true]) expect(themeLoad(withBar(t, hide), "").why[0]).toMatch(/every glass part over it/);
    expect(themeLoad(withBar(t, false), "Motion is off.").why.join(" ")).not.toMatch(/glass/);
  });

  it("counts every widget as a small job, naming the weather's", () => {
    const still = structuredClone(templateById("midnight-city"));
    still.displays[0].wallpaper.fit = "contain"; // a scene only plays on a picture that fills the screen
    expect(themeLoad(still, "")).toEqual({ level: "light", why: [] });
    expect(themeLoad(withWeather(still), "")).toEqual({ level: "some", why: ["A widget updates on its own, the weather every 10 minutes."] });
  });

  it("holds the wallpaper still from the Dashboard line, and lets it move again", async () => {
    const { default: Battery } = await import("./battery-line");
    render(<Battery t={templateById("midnight-city")} />);
    expect(screen.getByText("Heavier. Likely to use more battery.")).toBeTruthy();
    expect(screen.getByText("An estimate from what the theme does.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hold the wallpaper still" }));
    expect(useLive.getState().on).toBe(false);
    expect(screen.getByText("Light. Nothing moves on its own.")).toBeTruthy();
    expect(screen.getByText("Motion is off.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Let it move again" }));
    expect(useLive.getState().on).toBe(true);
  });
});
