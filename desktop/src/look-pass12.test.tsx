import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { early } from "./palette-gate";
import { templateById, useDraft, useDraftSaving } from "./theme-state";
import { useTrial } from "./trial-state";

// the palette's code loads when the browser goes idle: here the test decides when that is
const idle = vi.hoisted(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  const waiting: (() => void)[] = [];
  Object.assign(window, { requestIdleCallback: (f: () => void) => waiting.push(f), cancelIdleCallback: () => {} });
  return waiting;
});
beforeEach(() => { localStorage.clear(); useDraftSaving.setState({ ok: true }); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { act(() => useTrial.getState().open && useTrial.getState().close()); cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function app(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
  act(() => idle.splice(0).forEach((f) => f()));
  await waitFor(() => expect(early.live).toBe(true));
}
/** Every px text size written inside an overlay, as numbers. */
const sizes = (root: Element) => [...root.querySelectorAll<Element>("[class*='text-[']")].flatMap((e) => [...e.getAttribute("class")!.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => ({ n: +m[1], what: e.textContent!.slice(0, 30) })));
/** Under the 12 px floor, or a half size the app uses nowhere else. */
const off = (root: Element) => sizes(root).filter((x) => x.n < 12 || !Number.isInteger(x.n)).map((x) => `${x.n}px ${x.what}`);
const toast = () => document.querySelector<HTMLElement>("[data-change-toast]")!;

describe("pass 12: things that open on top of a page", () => {
  it("Ctrl K search: whole sizes from 12 px up with results and with no match, and the picked result keeps an outline in High Contrast", async () => {
    await app("/dashboard");
    fireEvent.keyDown(window, { key: "k", code: "KeyK", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: "Command palette" });
    expect(off(dialog)).toEqual([]);
    expect(screen.getByText("Esc").getAttribute("class")).toContain("text-[12px]");
    const picked = () => screen.getAllByRole("option").filter((o) => o.getAttribute("aria-selected") === "true");
    expect(picked()).toHaveLength(1);
    expect(picked()[0].className).toContain("forced-colors:outline-[Highlight]");
    for (const o of screen.getAllByRole("option").filter((x) => x.getAttribute("aria-selected") !== "true")) expect(o.className).not.toContain("forced-colors:outline");
    const first = picked()[0];
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(picked()[0]).not.toBe(first); // the outline moves with the arrow keys
    expect(picked()[0].className).toContain("forced-colors:outline-[Highlight]");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "qqzx" } });
    expect(screen.getByText("Built-in helper")).toBeTruthy(); // no match still offers the helper
    expect(off(dialog)).toEqual([]);
  });

  it("cloud chat: whole sizes from 12 px up, and the Undo under a reply is a 24 px target", async () => {
    await app("/dashboard");
    fireEvent.click(screen.getByRole("button", { name: "CrackedUI cloud chat" }));
    const chat = document.getElementById("cloud-chat")!;
    expect(screen.getByText("Built in, no AI yet").getAttribute("class")).toContain("text-[12px]");
    fireEvent.change(screen.getByRole("textbox", { name: "Message the cloud" }), { target: { value: "pink" } });
    fireEvent.submit(chat.querySelector("form")!);
    const undo = await screen.findByRole("button", { name: "Undo this change" }, { timeout: 3000 });
    expect(undo.className).toMatch(/(^|\s)py-1(\s|$)/); // 12 px text and its icon plus 4 px above and below
    expect(off(chat)).toEqual([]);
  });

  it("trial: the seconds left in the countdown ring keep the 12 px floor", async () => {
    await app("/dashboard");
    act(() => useTrial.getState().start("Arena", () => {}));
    const dialog = await screen.findByRole("dialog", { name: "Trying Arena" });
    expect(dialog.querySelector("svg text")!.getAttribute("class")).toContain("text-[12px]");
    expect(off(dialog)).toEqual([]);
  });

  it("the change note moves above the storage warning instead of covering it: when the warning comes while a note shows, while the note fades, and when the warning grows", async () => {
    let top = 700; const grow: (() => void)[] = [];
    vi.stubGlobal("ResizeObserver", class { f: () => void; constructor(f: () => void) { this.f = f; } observe(el: Element) { if (el.matches('[data-not-saving]')) grow.push(() => this.f()); } disconnect() {} }); // only the warning's watcher is woken
    const rect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) { return this.matches('[data-not-saving]') ? ({ top } as DOMRect) : rect.call(this); });
    await app("/studio");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const r = screen.getByRole("radio", { name: "Left" });
    fireEvent.pointerDown(r); fireEvent.pointerUp(r); fireEvent.click(r);
    expect(toast().style.visibility).toBe("visible");
    expect(toast().style.bottom).toBe(""); // its own place, from the class (above the phone bar on a phone)
    act(() => useDraftSaving.setState({ ok: false })); // the warning comes while the note is up, with no new change
    expect((await screen.findByRole("alert")).textContent).toContain("aren't being saved");
    expect(toast().style.bottom).toBe(`${innerHeight - 700 + 8}px`);
    top = 660; act(() => grow.forEach((f) => f())); // the warning grows a line ("Copied.")
    expect(toast().style.bottom).toBe(`${innerHeight - 660 + 8}px`);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(toast().style.visibility).toBe("hidden");
    expect(toast().style.bottom).toBe(`${innerHeight - 660 + 8}px`); // it fades where it was, not down onto the warning
    act(() => useDraftSaving.setState({ ok: true }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(toast().style.bottom).toBe("");
  });

  it("the hover card beside a sidebar link keeps the 12 px floor, with no half sizes", async () => {
    const src = (await import("./nav-tip.tsx?raw")).default;
    const found = [...src.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => +m[1]);
    expect(found.length).toBeGreaterThan(2);
    expect(found.filter((n) => n < 12 || !Number.isInteger(n))).toEqual([]);
  });
});
