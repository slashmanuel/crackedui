import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { TEMPLATES, type Theme } from "./schema/theme";
import { Preview } from "./customize";
import { MIN_WIDTH, RESTART_MS, RESTART_WINDOW_MS, RESTARTS, SCENE_START_MS, sceneOf, stillReason, useLive } from "./live-wall";
import { spread } from "./preview-motion";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

let width = 0, hidden = false, reduce = false, shaderOk = true, linkDone = true, parallel = true;
const DONE = 0x91b1; // COMPLETION_STATUS_KHR
let frames = new Map<number, FrameRequestCallback>(), nextFrame = 1; // keyed by id, so cancelling the wrong one shows up
const motionListeners = new Set<() => void>();
// a stand-in WebGL context: every call is recorded; uniform locations are their names so the test can read what was set
const gls = new WeakMap<HTMLCanvasElement, ReturnType<typeof fakeGl>>();
function fakeGl() {
  const lose = vi.fn(), calls: [string, unknown[]][] = [];
  const known: Record<string, unknown> = {
    getShaderParameter: () => shaderOk, getProgramParameter: (_p: unknown, k: number) => { calls.push(["getProgramParameter", [k]]); return k === DONE ? linkDone : shaderOk; },
    getShaderInfoLog: () => "refused", getProgramInfoLog: () => "",
    getUniformLocation: (_p: unknown, n: string) => n, getAttribLocation: () => 0,
    getExtension: (n: string) => (n === "KHR_parallel_shader_compile" ? (parallel ? { COMPLETION_STATUS_KHR: DONE } : null) : { loseContext: lose }),
    createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
  };
  const gl = new Proxy({}, { get: (_t, k: string) => (k in known ? known[k] : /^[A-Z_0-9]+$/.test(k) ? 1 : (...a: unknown[]) => { calls.push([k, a]); }) });
  const u1s = () => calls.filter(([k, a]) => k === "uniform1f" && a[0] === "U1");
  return { gl, lose, calls, draws: () => calls.filter(([k]) => k === "drawArrays").length, u1: () => u1s()[u1s().length - 1]?.[1][1] };
}
const flush = (now: number) => act(() => { const f = [...frames.values()]; frames.clear(); f.forEach((cb) => cb(now)); });

beforeEach(() => {
  localStorage.clear();
  width = 0; hidden = false; reduce = false; shaderOk = true; linkDone = true; parallel = true; frames = new Map();
  useLive.setState({ on: true });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
  vi.stubGlobal("ResizeObserver", class { constructor(private f: (e: unknown[]) => void) {} observe() { this.f([{ contentRect: { width } }]); } disconnect() {} });
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(nextFrame, cb); return nextFrame++; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames.delete(id); });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion") && reduce, media: q, addEventListener: (_k: string, f: () => void) => motionListeners.add(f), removeEventListener: (_k: string, f: () => void) => motionListeners.delete(f) }));
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement, kind: string) {
    if (kind !== "webgl") return null; // other code draws on 2d canvases; only the scene gets the stand-in
    if (!gls.has(this)) gls.set(this, fakeGl());
    return gls.get(this)!.gl as never;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); document.documentElement.removeAttribute("data-lite"); motionListeners.clear(); });

// the preview loads the scene's code after the first paint; load it once so each test below draws in one go
beforeAll(async () => {
  const r = render(<Preview t={templateById("arena")} />);
  await waitFor(() => expect(r.container.querySelector("[data-live]")).not.toBeNull());
  r.unmount();
});

const canvas = (c: HTMLElement) => c.querySelector<HTMLCanvasElement>("[data-live] canvas")!;
// a big preview, past the wait before its scene starts, with the frame that finds the shader built already run
const big = (t: Theme) => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] }); // frames stay with the stub above
  width = 900; const r = render(<StrictMode><Preview t={t} /></StrictMode>);
  act(() => { vi.advanceTimersByTime(SCENE_START_MS); });
  flush(0); return r;
};

describe("living wallpapers", () => {
  it("every template's own picture has a scene; your own picture, or one not set to Fill, stays still", () => {
    expect(new Set(TEMPLATES.map((t) => sceneOf(t)))).toEqual(new Set(["midnight", "cloud", "lofi", "ink", "dawn", "arena", "mocha"]));
    const own = structuredClone(templateById("midnight-city"));
    own.assets.find((a) => a.id === own.displays[0].wallpaper.asset)!.sha256 = "a".repeat(64);
    expect(sceneOf(own)).toBeNull();
    const fit = structuredClone(templateById("midnight-city"));
    fit.displays[0].wallpaper.fit = "contain";
    expect(sceneOf(fit)).toBeNull();
  });

  it("says why it is held still, in the order a person would check", () => {
    const all = { on: true, reduced: false, lite: false, low: false };
    expect(stillReason(all)).toBe("");
    expect(stillReason({ ...all, on: false, reduced: true })).toBe("Motion is off.");
    expect(stillReason({ ...all, reduced: true, lite: true })).toMatch(/reduce motion/);
    expect(stillReason({ ...all, lite: true, low: true })).toMatch(/Light effects/);
    expect(stillReason({ ...all, low: true })).toMatch(/battery is low/);
  });

  it("small template cards never open a WebGL context; a big preview does, hidden from screen readers", () => {
    width = MIN_WIDTH - 1;
    const small = render(<Preview t={templateById("arena")} />);
    expect(small.container.querySelector("canvas")).toBeNull();
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
    small.unmount();
    const { container } = big(templateById("arena"));
    expect(canvas(container).closest("[aria-hidden='true']")).not.toBeNull();
    expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith("webgl", expect.anything());
  });

  it("waits for the switch to paint before making a WebGL context, and starts with the colour picked meanwhile", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    width = 900;
    const t = templateById("arena"), { container, rerender } = render(<StrictMode><Preview t={templateById("midnight-city")} /></StrictMode>);
    act(() => { vi.advanceTimersByTime(SCENE_START_MS - 1); });
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalledWith("webgl", expect.anything());
    rerender(<StrictMode><Preview t={t} /></StrictMode>); // switched again before the first scene started: it never starts
    const red = structuredClone(t); red.designTokens.color.accent = "#ff0000";
    act(() => { vi.advanceTimersByTime(SCENE_START_MS - 1); });
    rerender(<StrictMode><Preview t={red} /></StrictMode>);
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalledWith("webgl", expect.anything());
    act(() => { vi.advanceTimersByTime(1); });
    expect(vi.mocked(HTMLCanvasElement.prototype.getContext).mock.calls.filter(([k]) => k === "webgl")).toHaveLength(1);
    flush(0); flush(1000);
    expect(gls.get(canvas(container))!.u1()).toBe(0); // red is hue 0, though the scene was set up while the accent was another
  });

  it("starts again on a fresh canvas after the graphics chip resets, a few times at most", () => {
    const { container } = big(templateById("arena")); // a scene with no picture to load, so it can show at once
    const restart = () => {
      const before = canvas(container);
      act(() => { before.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); });
      expect(before.style.display).toBe("none"); // the still picture shows meanwhile
      act(() => { vi.advanceTimersByTime(RESTART_MS); });
      act(() => { vi.advanceTimersByTime(SCENE_START_MS); });
      flush(0);
      const now = canvas(container);
      return now !== before && now.style.display !== "none" && now.style.opacity === "1";
    };
    for (let i = 0; i < RESTARTS; i++) expect(restart()).toBe(true);
    expect(restart()).toBe(false); // a driver that keeps failing gets the still picture, not a loop
  });

  it("keeps coming back after every sleep when the losses are far apart", () => {
    const { container } = big(templateById("arena"));
    let clock = 1_000_000; vi.spyOn(Date, "now").mockImplementation(() => clock);
    for (let i = 0; i < RESTARTS + 3; i++) {
      const before = canvas(container);
      act(() => { before.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); });
      act(() => { vi.advanceTimersByTime(RESTART_MS); });
      act(() => { vi.advanceTimersByTime(SCENE_START_MS); });
      flush(0);
      expect(canvas(container)).not.toBe(before);
      clock += RESTART_WINDOW_MS; // the next sleep, a while later
    }
  });

  it("waits for the window to show before starting again, and tries again if the chip isn't back yet", () => {
    const { container } = big(templateById("arena")), first = canvas(container);
    hidden = true;
    act(() => { first.dispatchEvent(new Event("webglcontextlost")); });
    act(() => { vi.advanceTimersByTime(RESTART_MS + SCENE_START_MS); });
    expect(canvas(container)).toBe(first); // still asleep: nothing is built
    const real = vi.mocked(HTMLCanvasElement.prototype.getContext).getMockImplementation()!;
    let down = true; // the chip comes back a moment after the window shows
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(function (this: HTMLCanvasElement, k: string) { return k === "webgl" && down ? null : real.call(this, k); } as never);
    hidden = false;
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    act(() => { vi.advanceTimersByTime(SCENE_START_MS); });
    const second = canvas(container);
    expect(second).not.toBe(first);
    expect(gls.has(second)).toBe(false); // no context to be had yet
    down = false;
    act(() => { vi.advanceTimersByTime(RESTART_MS); });
    act(() => { vi.advanceTimersByTime(SCENE_START_MS); });
    flush(0);
    expect(canvas(container)).not.toBe(second);
    expect(canvas(container).style.opacity).toBe("1");
  });

  it("builds the shader in the background: the still picture shows until the driver is done, and nothing waits on it", () => {
    linkDone = false;
    const { container } = big(templateById("arena"));
    const c = canvas(container), g = gls.get(c)!;
    flush(16); flush(32);
    expect(c.style.opacity).toBe("0");
    expect(g.calls.some(([k, a]) => k === "getProgramParameter" && a[0] !== DONE)).toBe(false); // never asked the blocking question
    linkDone = true;
    flush(48);
    expect(c.style.opacity).toBe("1");
  });

  it("without the background-compile extension it asks on the next frame, after the switch has painted", () => {
    parallel = false;
    const { container } = big(templateById("arena"));
    expect(canvas(container).style.opacity).toBe("1");
  });

  it("closing the preview or losing the context while the shader builds stops cleanly and never starts the scene", () => {
    linkDone = false;
    const first = big(templateById("arena"));
    const g = gls.get(canvas(first.container))!;
    first.unmount();
    expect(frames.size).toBe(0);
    flush(16);
    expect(g.calls.some(([k]) => k === "useProgram")).toBe(false);
    const second = big(templateById("arena"));
    const c = canvas(second.container);
    act(() => { c.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); });
    expect(c.style.display).toBe("none");
    expect(frames.size).toBe(0);
  });

  it("a painted scene waits for both its shader and its picture, whichever arrives last", () => {
    const imgs: { onload: (() => void) | null }[] = [];
    vi.stubGlobal("Image", class { onload: (() => void) | null = null; onerror = null; naturalWidth = 1280; naturalHeight = 720; set src(_v: string) { imgs.push(this); } });
    // shader first, picture later
    const a = big(templateById("midnight-city"));
    const ca = canvas(a.container), ga = gls.get(ca)!;
    expect(ca.style.opacity).toBe("0");
    expect(ga.draws()).toBe(0);
    act(() => { imgs.forEach((i) => i.onload?.()); });
    expect(ca.style.opacity).toBe("1");
    a.unmount(); imgs.length = 0;
    // picture first, shader later
    linkDone = false;
    const b = big(templateById("midnight-city"));
    const cb = canvas(b.container), gb = gls.get(cb)!;
    act(() => { imgs.forEach((i) => i.onload?.()); });
    expect(cb.style.opacity).toBe("0");
    expect(gb.draws()).toBe(0);
    linkDone = true;
    flush(16);
    expect(cb.style.opacity).toBe("1");
  });

  it("runs at 30 frames a second at most, survives React mounting it twice, and draws nothing while the window is hidden", () => {
    const { container } = big(templateById("arena"));
    const c = canvas(container), g = gls.get(c)!;
    expect(c.style.opacity).toBe("1");
    const at = g.draws();
    flush(1000); expect(g.draws()).toBe(at + 1);
    flush(1010); expect(g.draws()).toBe(at + 1); // 10 ms later: too soon
    flush(1040); expect(g.draws()).toBe(at + 2);
    hidden = true;
    flush(1080); expect(g.draws()).toBe(at + 2);
    expect(frames.size).toBe(0); // stopped asking for frames
    hidden = false;
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    flush(2000); expect(g.draws()).toBe(at + 3);
  });

  it("fades out and stops when Light effects or reduced motion is turned on while it runs, and comes back after", async () => {
    const { container } = big(templateById("arena"));
    const c = canvas(container);
    await act(async () => { document.documentElement.setAttribute("data-lite", ""); await Promise.resolve(); });
    expect(c.style.opacity).toBe("0");
    flush(1000); expect(frames.size).toBe(0);
    await act(async () => { document.documentElement.removeAttribute("data-lite"); await Promise.resolve(); });
    expect(c.style.opacity).toBe("1");
    act(() => { reduce = true; motionListeners.forEach((f) => f()); });
    expect(c.style.opacity).toBe("0");
    act(() => { useLive.getState().set(false); reduce = false; motionListeners.forEach((f) => f()); });
    expect(c.style.opacity).toBe("0"); // Motion is off
  });

  it("the arena follows a new accent colour on its next frame without starting over", () => {
    const t = templateById("arena"), { container, rerender } = big(t);
    const c = canvas(container), g = gls.get(c)!, made = vi.mocked(HTMLCanvasElement.prototype.getContext).mock.calls.length;
    const red = structuredClone(t);
    red.designTokens.color.accent = "#ff0000";
    rerender(<StrictMode><Preview t={red} /></StrictMode>);
    flush(1000);
    expect(canvas(container)).toBe(c);
    expect(vi.mocked(HTMLCanvasElement.prototype.getContext).mock.calls.length).toBe(made);
    expect(g.u1()).toBe(0); // red is hue 0
  });

  it("gives its WebGL context back when the preview goes", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] }); // frames stay with the stub above
    const { container, unmount } = big(templateById("arena"));
    const g = gls.get(canvas(container))!;
    act(() => { vi.advanceTimersByTime(50); });
    expect(g.lose).not.toHaveBeenCalled(); // React's second mount kept it
    unmount();
    act(() => { vi.advanceTimersByTime(50); });
    expect(g.lose).toHaveBeenCalled();
  });

  it("a picture that won't load, or a shader the graphics driver refuses, leaves the still picture and closes cleanly", async () => {
    vi.stubGlobal("Image", class { onerror: (() => void) | null = null; set src(_v: string) { queueMicrotask(() => this.onerror?.()); } });
    const one = big(templateById("midnight-city"));
    await act(async () => { await Promise.resolve(); });
    expect(canvas(one.container).style.display).toBe("none");
    expect(() => one.unmount()).not.toThrow();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] }); // frames stay with the stub above
    shaderOk = false;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const two = big(templateById("arena"));
    const g = gls.get(canvas(two.container))!;
    expect(canvas(two.container).style.display).toBe("none");
    expect(canvas(two.container).style.opacity).toBe("0");
    two.unmount();
    act(() => { vi.advanceTimersByTime(50); });
    expect(g.lose).toHaveBeenCalled();
  });

  it("the Motion switch on the Wallpaper page names the scene, reads out why it's still, and remembers being off", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/wallpaper"] })} />);
    await screen.findByRole("switch", { name: "Wallpaper motion" });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); // the lazy page can draw twice while it settles
    const sw = () => screen.getByRole<HTMLInputElement>("switch", { name: "Wallpaper motion" });
    expect(sw().checked).toBe(true);
    const said = () => document.getElementById(sw().getAttribute("aria-describedby")!)!.textContent;
    expect(said()).toBe("Rain falls and the neon signs flicker.");
    fireEvent.click(sw());
    expect(sw().checked).toBe(false);
    expect(localStorage.getItem("live-wallpaper")).toBe("off");
    fireEvent.click(sw());
    await act(async () => { document.documentElement.setAttribute("data-lite", ""); await Promise.resolve(); });
    expect(said()).toMatch(/Held still because Light effects is on/);
  });

  it("a new template's wallpaper spreads in over the scene, still under the clock and the dock", () => {
    HTMLElement.prototype.animate = vi.fn(() => ({ onfinish: null, cancel() {}, finished: Promise.resolve() })) as never;
    const { container } = big(templateById("midnight-city"));
    const fig = container.querySelector("figure")!;
    spread(fig, "red", "blue");
    const kids = [...fig.children] as HTMLElement[];
    const live = kids.findIndex((k) => k.dataset.live !== undefined), first = kids.findIndex((k) => k.dataset.spread !== undefined);
    const clock = kids.findIndex((k) => k.dataset.part === "clock"), dock = kids.findIndex((k) => k.dataset.part === "dock");
    expect(live).toBe(0);
    expect(first).toBe(1);
    expect(kids.filter((k) => k.dataset.spread !== undefined).every((k) => kids.indexOf(k) < clock && kids.indexOf(k) < dock)).toBe(true);
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });
});
