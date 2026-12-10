import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let calm = false;
const move = (x: number, y: number, on: Element = document.body) => {
  const e = new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, "pointerType", { value: "mouse" });
  Object.defineProperty(e, "timeStamp", { value: Date.now() }); // the fake clock, so the 45 ms pacing follows vi.advanceTimersByTime
  on.dispatchEvent(e);
};
/** moves the pointer `n` times by (dx, dy), one frame of `ms` apart */
const glide = (n: number, dx: number, dy: number, ms = 16, on?: Element) => {
  for (let i = 0; i < n; i++) { at.x += dx; at.y += dy; move(at.x, at.y, on); vi.advanceTimersByTime(ms); }
};
const anim = () => (Element.prototype.animate as ReturnType<typeof vi.fn>).mock.calls.filter(([k]) => String(k[0].transform).includes("rotate"));
const x = (t: string) => Number(/translate3d\((-?[\d.]+)px/.exec(t)![1]);
const at = { x: 0, y: 0 };
const wisps = () => document.querySelectorAll(".cur-wisp").length;

// each test's cursor must stop listening when the test ends, or it would answer the next test's moves too
const added: [EventTarget, string, EventListenerOrEventListenerObject, unknown][] = [];
for (const t of [window, document]) {
  const add = t.addEventListener.bind(t);
  t.addEventListener = ((type: string, fn: EventListenerOrEventListenerObject, o?: unknown) => { added.push([t, type, fn, o]); add(type, fn, o as never); }) as never;
}

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  calm = false;
  delete (globalThis as { cloudCursor?: boolean }).cloudCursor;
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-lite");
  window.matchMedia = ((q: string) => ({ matches: q.includes("reduced-motion") ? calm : true, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  Element.prototype.animate = vi.fn(() => ({ cancel() {}, onfinish: null })) as never;
  Element.prototype.getAnimations = () => [];
  at.x = 100; at.y = 300;
});
afterEach(() => { vi.useRealTimers(); for (const [t, type, fn, o] of added.splice(0)) t.removeEventListener(type, fn, o as never); });

describe("the cloud cursor's trail", () => {
  it("a quick move leaves soft puffs behind, never more than 24 at once", async () => {
    (await import("./cloud-cursor")).startCloudCursor();
    move(at.x, at.y); vi.advanceTimersByTime(16);
    glide(30, 24, 0); // about 1500 px a second for half a second: one puff per 45 ms at most, not one per move
    expect(anim().length).toBeLessThanOrEqual(12);
    glide(170, 24, 0); // and on, for three seconds in all
    expect(wisps()).toBe(24);
    const [from, to] = anim()[0][0] as { transform: string; opacity: number }[];
    expect(to.opacity).toBe(0); // it dissolves
    expect(from.opacity).toBeGreaterThan(0);
  });

  it("puffs drift the way the pointer goes, even right after a turn", async () => {
    (await import("./cloud-cursor")).startCloudCursor();
    at.x = 1200; move(at.x, at.y); vi.advanceTimersByTime(16);
    glide(20, 24, 0); // right
    const before = anim().length;
    glide(12, -24, 0); // then sharply left
    const left = anim().slice(before).map(([k]) => k as { transform: string }[]);
    expect(left.length).toBeGreaterThan(0);
    for (const [from, to] of left) expect(x(to.transform)).toBeLessThan(x(from.transform)); // leftward, against the small wind to the right
  });

  it("no trail over a text field, and no burst when the pointer comes back far away", async () => {
    (await import("./cloud-cursor")).startCloudCursor();
    const field = document.body.appendChild(document.createElement("input"));
    move(at.x, at.y, field); vi.advanceTimersByTime(16);
    glide(30, 24, 0, 16, field);
    expect(wisps()).toBe(0);
    const out = new MouseEvent("pointerout", { bubbles: true, relatedTarget: null });
    document.body.dispatchEvent(out);
    vi.advanceTimersByTime(500);
    at.x = 20; at.y = 20; move(at.x, at.y); vi.advanceTimersByTime(16); // back in, on the far side
    glide(30, 1, 0, 100); // and slowly
    expect(wisps()).toBe(0);
  });

  it("a slow nudge leaves no trail", async () => {
    (await import("./cloud-cursor")).startCloudCursor();
    move(at.x, at.y); vi.advanceTimersByTime(16);
    glide(60, 1, 0, 100); // 10 px a second
    expect(wisps()).toBe(0);
  });

  it("with reduced motion there is no cloud and no trail", async () => {
    calm = true;
    (await import("./cloud-cursor")).startCloudCursor();
    move(at.x, at.y); vi.advanceTimersByTime(16);
    glide(60, 24, 0);
    expect(wisps()).toBe(0);
    expect(document.querySelector(".cur-cloud")).toBeNull();
  });
});
