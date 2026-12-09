import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { TEMPLATES } from "./schema/theme";
import { TRIAL_MS, useTrial } from "./trial";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.clear();
  useTrial.setState({ open: null });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
const other = TEMPLATES.find((t) => t.metadata.id !== "midnight-city")!, name = other.metadata.name;
const draft = () => useDraft.getState().draft;
async function tryOther() {
  await open("/dashboard");
  const tryBtn = await screen.findByRole("button", { name: `Try ${name} full size for 15 seconds` });
  tryBtn.focus(); fireEvent.click(tryBtn); // a real click focuses the button; jsdom's doesn't
  return started();
}
/** Past the moment a held Enter from the Try button is ignored. */
function started() {
  useTrial.setState((s) => (s.open?.mode === "trial" ? { open: { ...s.open, startedAt: s.open.startedAt - 1000 } } : {}));
  return screen.getByRole("dialog", { name: `Trying ${name}` });
}

describe("trying a theme for 15 seconds", () => {
  it("Keep it keeps the template, and Ctrl+Z can still take it back", async () => {
    await tryOther();
    expect(draft().metadata.id).toBe(other.metadata.id);
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(draft().metadata.id).toBe(other.metadata.id);
    expect(screen.getByText(`Kept ${name}. Ctrl+Z still takes it back.`)).toBeTruthy();
    expect(useDraft.getState().past.length).toBe(1);
  });

  it("Go back, or Escape, leaves everything as it was, undo history included", async () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ff0000"; });
    const before = useDraft.getState();
    await tryOther();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(draft()).toBe(before.draft);
    expect(useDraft.getState().past).toBe(before.past);
    expect(screen.getByText("Went back to Midnight City.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: `Try ${name} full size for 15 seconds` })); // the button came back as a new element

    fireEvent.click(screen.getByRole("button", { name: `Try ${name} full size for 15 seconds` }));
    (document.activeElement as HTMLElement | null)?.blur(); // a click on the picture leaves focus nowhere
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(draft()).toBe(before.draft);
  });

  it("goes back by itself when time runs out, but not while you point at the bar", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const dialog = await tryOther();
    const bar = dialog.querySelector(".trial-bar")!;
    fireEvent.pointerEnter(bar);
    act(() => { vi.advanceTimersByTime(TRIAL_MS + 2000); });
    expect(screen.getByText("Paused. Goes back to Midnight City when you leave this bar")).toBeTruthy();
    expect(draft().metadata.id).toBe(other.metadata.id);
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.pointerLeave(bar);
    act(() => { vi.advanceTimersByTime(TRIAL_MS + 400); });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(draft().metadata.id).toBe("midnight-city");
    expect(screen.getByText("Time's up, so it went back to Midnight City.")).toBeTruthy();
  });

  it("waits while the window is hidden, so looking away doesn't cost the choice", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const dialog = await tryOther();
    act(() => { vi.advanceTimersByTime(50); }); // let the dialog's first focus land (jsdom runs frames on a timer, faked here)
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.pointerLeave(dialog.querySelector(".trial-bar")!); // the countdown runs
    const hide = (on: boolean) => act(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => on }); document.dispatchEvent(new Event("visibilitychange")); });
    try {
      act(() => { vi.advanceTimersByTime(5000); });
      hide(true);
      expect(screen.getByText("Paused while this window is hidden.")).toBeTruthy();
      act(() => { vi.advanceTimersByTime(TRIAL_MS * 4); }); // away for a minute
      hide(false);
      expect(draft().metadata.id).toBe(other.metadata.id);
      act(() => { vi.advanceTimersByTime(TRIAL_MS - 5000 + 400); }); // the 10 seconds that were left
      expect(draft().metadata.id).toBe("midnight-city");
    } finally { delete (document as { hidden?: boolean }).hidden; }
  });

  it("an edit while trying counts as keeping it", async () => {
    await tryOther();
    act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#00ff00"; }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(draft().metadata.id).toBe(other.metadata.id);
  });

  it("Ctrl+Z does nothing while a trial is open", async () => {
    await tryOther();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(draft().metadata.id).toBe(other.metadata.id);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("View full size shows the theme with nothing to undo, and Close returns focus", async () => {
    await open("/dashboard");
    const btn = await screen.findByRole("button", { name: "View full size" });
    btn.focus(); fireEvent.click(btn);
    expect(screen.getByRole("dialog", { name: "Midnight City at full size" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it("a Keep pressed the moment the trial opens is ignored, and closing the window mid-trial keeps what you had", async () => {
    await open("/dashboard");
    fireEvent.click(await screen.findByRole("button", { name: `Try ${name} full size for 15 seconds` }));
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    dispatchEvent(new Event("pagehide"));
    expect(draft().metadata.id).toBe("midnight-city");
    expect(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => localStorage.getItem(k)!.includes('"draft"'))!)!).draft.metadata.id).toBe("midnight-city");
  });
});

describe("choosing without the countdown", () => {
  it("Use this sits next to Try and switches to the template with no trial", async () => {
    await open("/dashboard");
    fireEvent.click(await screen.findByRole("button", { name: `Use this: ${name}` }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(draft().metadata.id).toBe(other.metadata.id);
  });

  it("under View full size, one sentence says what is kept and that Windows waits for the desktop app", async () => {
    const { APPLY_LATER } = await import("./pages");
    await open("/dashboard");
    const view = await screen.findByRole("button", { name: "View full size" });
    expect(document.getElementById(view.getAttribute("aria-describedby")!)!.textContent).toBe(APPLY_LATER);
    expect(APPLY_LATER).toMatch(/saved on this computer.*desktop app/);
  });

  it("says it once, in the Preview only chip every page header has, not under each page", async () => {
    const { APPLY_LATER } = await import("./pages");
    for (const path of ["/dashboard", "/customize", "/widgets", "/dock"]) {
      await open(path);
      await screen.findByRole("heading", { level: 1 });
      const chip = screen.getByRole("button", { name: "Preview only" });
      expect(document.getElementById(chip.getAttribute("popovertarget")!)!.textContent).toContain(APPLY_LATER);
      expect(document.body.textContent!.split(APPLY_LATER).length - 1, path).toBe(1);
      expect(document.body.textContent, path).not.toMatch(/Until Apply to Windows arrives/);
      cleanup();
    }
    await open("/customize");
    await screen.findByRole("heading", { level: 1, name: "Quick edit" });
    fireEvent.click(within(document.getElementById("apply-pop")!).getByRole("button", { name: "View full size", hidden: true })); // jsdom keeps a closed popover hidden, as browsers do
    expect(useTrial.getState().open?.mode).toBe("view");
  });

  it("the tile you choose stays where it was on screen while the panel above changes height", async () => {
    await open("/dashboard");
    const tile = (await screen.findByRole("button", { name: `Use this: ${name}` })).closest<HTMLElement>("[data-tile]")!, main = document.querySelector("main")!;
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => setTimeout(f, 16)); vi.stubGlobal("cancelAnimationFrame", (n: number) => clearTimeout(n)); // frames jsdom doesn't run
    let above = 0, scrolled = 0; // jsdom lays nothing out: the panel above shrinks by 80 px on the pick, and a card settles 30 px later
    tile.getBoundingClientRect = () => ({ top: (draft().metadata.id === other.metadata.id ? 220 : 300) + above - scrolled }) as DOMRect;
    const by: number[] = []; main.scrollBy = ((_x: number, y: number) => { by.push(y); scrolled += y; }) as never;
    fireEvent.click(screen.getByRole("button", { name: `Use this: ${name}` }));
    expect(by).toEqual([-80]);
    above = 30; await act(() => new Promise((r) => setTimeout(r, 60))); // a few frames later
    expect(by).toEqual([-80, 30]);
    fireEvent.keyDown(window, { key: "ArrowDown" }); above = 50; await act(() => new Promise((r) => setTimeout(r, 60)));
    expect(by).toEqual([-80, 30]); // once you move, it lets go
  });

  it("the trial's pause button shows its name, not only a tooltip", async () => {
    await tryOther();
    const stop = screen.getByRole("button", { name: "Stop the countdown" });
    expect(stop.hasAttribute("aria-label")).toBe(false); // its name is the words on it
    expect([...stop.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() === "Stop the countdown")).toBe(true); // shown, not tucked in a screen-reader-only span
  });
});
