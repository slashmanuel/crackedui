import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let calm = false;
const move = (x: number, y: number) => {
  const e = new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true });
  Object.defineProperty(e, "pointerType", { value: "mouse" });
  document.body.dispatchEvent(e);
};
/** moves the pointer `n` times by (dx, dy), one frame of `ms` apart */
const glide = (n: number, dx: number, dy: number, ms = 16) => {
  for (let i = 0; i < n; i++) { at.x += dx; at.y += dy; move(at.x, at.y); vi.advanceTimersByTime(ms); }
};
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
  it("a quick move leaves soft puffs behind, never more than 16 at once", async () => {
    (await import("./cloud-cursor")).startCloudCursor();
    move(at.x, at.y); vi.advanceTimersByTime(16);
    glide(60, 24, 0); // about 1500 px a second, to the right
    expect(wisps()).toBe(16);
    const first = (Element.prototype.animate as ReturnType<typeof vi.fn>).mock.calls.find(([k]) => String(k[0].transform).includes("scale"))!;
    const [from, to] = first[0] as { transform: string; opacity: number }[];
    const x = (t: string) => Number(/translate3d\((-?[\d.]+)px/.exec(t)![1]);
    expect(to.opacity).toBe(0); // it dissolves
    expect(x(to.transform)).toBeGreaterThan(x(from.transform)); // and drifts on the way the cloud was going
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
