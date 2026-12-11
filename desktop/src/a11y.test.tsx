import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { TEMPLATES } from "./schema/theme";
import { TRIAL_MS, useTrial } from "./trial";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.clear(); localStorage.setItem("crackedui.welcome", "done");
  useTrial.setState({ open: null });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
async function open(path: string) {
  const { routes } = await import("./App");
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return router;
}

describe("moving between pages", () => {
  it("names the page in the window title and puts focus on its heading, but not on the first page", async () => {
    await open("/dashboard");
    expect(document.title).toBe("Dashboard · CrackedUI");
    expect(document.activeElement).not.toBe(screen.getByRole("heading", { level: 1 })); // opening the app doesn't steal focus
    fireEvent.click(within(screen.getByRole("navigation", { name: "Pages" })).getByRole("link", { name: "Studio" }));
    const h = await screen.findByRole("heading", { level: 1, name: "Studio" });
    await waitFor(() => expect(document.activeElement).toBe(h));
    expect(document.title).toBe("Studio · CrackedUI");
  });

  it("opening the app at / lands on the Dashboard without taking focus", async () => {
    await open("/");
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    await new Promise((r) => setTimeout(r, 50));
    expect(document.activeElement).not.toBe(screen.getByRole("heading", { level: 1 }));
    expect(document.title).toBe("Dashboard · CrackedUI");
  });

  it("the page title is the first heading: the sidebar's section names aren't headings", async () => {
    await open("/settings");
    expect(screen.getAllByRole("heading")[0]).toBe(screen.getByRole("heading", { level: 1, name: "Settings" }));
  });
});

describe("switch names", () => {
  // speech control users say what they see: "click Hide until pointed at"
  it.each(["/customize", "/studio", "/dock", "/taskbar", "/launcher", "/start", "/tray", "/windows", "/widgets"])("on %s, start with the label beside them", async (path) => {
    await open(path);
    const switches = screen.queryAllByRole("switch");
    let checked = 0;
    for (const sw of switches) {
      const label = sw.parentElement?.firstElementChild?.firstElementChild;
      if (!sw.parentElement?.className.includes("justify-between") || !label) continue; // not in a labelled row
      expect(sw.getAttribute("aria-label")!.startsWith(label.textContent!)).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("the trial countdown", () => {
  it("Stop the countdown keeps the theme on screen until you choose, however the trial started", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const other = TEMPLATES.find((t) => t.metadata.id !== "midnight-city")!;
    await open("/dashboard");
    fireEvent.click(await screen.findByRole("button", { name: `Try ${other.metadata.name} full size for 15 seconds` }));
    fireEvent.click(screen.getByRole("button", { name: "Stop the countdown" }));
    expect(screen.getByText("Countdown stopped. Keep it or go back.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Keep it" }));
    act(() => { useTrial.getState().pause(false); }); // leaving the bar doesn't restart it
    await act(async () => { vi.advanceTimersByTime(TRIAL_MS * 2); });
    expect(screen.getByRole("dialog", { name: `Trying ${other.metadata.name}` })).toBeTruthy();
    expect(useDraft.getState().draft.metadata.id).toBe(other.metadata.id);
  });
});
