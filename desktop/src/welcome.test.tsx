import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { TEMPLATES } from "./schema/theme";
import { useTrial } from "./trial";
import { pickFor } from "./welcome";
import { loneTile } from "./lone-tile";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  useTrial.setState({ open: null });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
  localStorage.clear(); // after the store reset, which saves a draft: this is a first visit
});
afterEach(cleanup);

async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
}
const past = () => useTrial.setState((s) => (s.open?.mode === "trial" ? { open: { ...s.open, startedAt: s.open.startedAt - 1000 } } : {}));

describe("the first visit", () => {
  it("reaches a full-size trial of a matching template in three clicks", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Games" }));
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByRole("heading", { name: "Try Arena" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Try Arena" }));
    fireEvent.click(screen.getByRole("button", { name: "Try it full size" }));
    expect(screen.getByRole("dialog", { name: "Trying Arena" })).toBeTruthy();
    expect(useDraft.getState().baseId).toBe("arena");
    expect(localStorage.getItem("crackedui.welcome")).toBe("done");

    past(); fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(screen.getByRole("heading", { name: "Try Arena" })).toBeTruthy(); // still there for another go
    fireEvent.click(screen.getByRole("button", { name: "Show another" }));
    expect(screen.getByRole("heading", { name: "Try Cloud Nine" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try it full size" }));
    past(); fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("heading", { name: "Try Cloud Nine" })).toBeNull();
    expect(useDraft.getState().baseId).toBe("cloud-nine");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Start from a template" })); // not lost with the card
  });

  it("the second click of a double-click isn't taken as the next answer", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Games" }), { detail: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Dark" }), { detail: 2 });
    expect(screen.getByRole("group", { name: "Dark or light?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Relaxing" }));
    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.getElementById(screen.getByRole("heading", { name: "Try Cloud Nine" }).getAttribute("aria-describedby")!)!.textContent).toContain("crescent moon");
  });

  it("Show another goes through every template once before repeating", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Work" }));
    fireEvent.click(screen.getByRole("button", { name: "Either" }));
    const seen = TEMPLATES.map(() => { const h = screen.getByRole("heading", { level: 2, name: /^Try / }).textContent; fireEvent.click(screen.getByRole("button", { name: "Show another" })); return h; });
    expect(seen[0]).toBe("Try Midnight City");
    expect(new Set(seen).size).toBe(TEMPLATES.length);
    expect(screen.getByRole("heading", { level: 2, name: /^Try / }).textContent).toBe(seen[0]);
  });

  it("Skip hides it for good", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("heading", { name: "Let's find your desktop" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Start from a template" }));
    cleanup();
    await open();
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(screen.queryByRole("heading", { name: "Let's find your desktop" })).toBeNull();
  });

  it("after Skip, brings the named templates up to the top of the view", async () => {
    const seen = vi.fn();
    Element.prototype.scrollIntoView = seen;
    try {
      await open();
      fireEvent.click(await screen.findByRole("button", { name: "Skip" }));
      expect(document.getElementById("welcome-h")).toBeNull(); // the card itself is gone
      expect(seen.mock.contexts[0]).toBe(screen.getByRole("heading", { name: "Start from a template" }).closest("section"));
      expect(seen).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    } finally { delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView; }
  });

  it("lets you pick any template's picture by name", async () => {
    await open();
    await screen.findByRole("button", { name: "Skip" });
    const pics = screen.getByRole("group", { name: "Or pick one you like the look of" });
    for (const t of TEMPLATES) expect(screen.getByRole("button", { name: `${t.metadata.name}, try this one` })).toBeTruthy();
    expect(pics.textContent).toContain("Ink & Paper"); // the names show, not only in the button's name
    const tiles = [...pics.querySelectorAll("button")], last = tiles[tiles.length - 1];
    expect(last.className).toContain(loneTile(TEMPLATES.length, "welcome") || "rounded-[12px]"); // the last picture sits like the Dashboard's: centred when alone on its row
    expect(tiles.slice(0, -1).every((b) => !b.className.includes("col-span"))).toBe(true);
    expect(tiles.every((b) => b.className.includes("flex-col"))).toBe(true); // a button centres its content: in a row with a two-line name, pictures would sit at different heights
    fireEvent.click(screen.getByRole("button", { name: "Ink & Paper, try this one" }), { detail: 1 });
    expect(document.getElementById("welcome-h")!.textContent).toBe("Try Ink & Paper");
  });

  it("stops asking once a theme is chosen anywhere, and stays away after a reload", async () => {
    await open();
    await screen.findByRole("button", { name: "Skip" });
    fireEvent.click(screen.getByRole("radio", { name: /^Ink & Paper/ })); // a template picked in the grid below
    expect(document.getElementById("welcome-h")).toBeNull();
    cleanup();
    useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city") });
    localStorage.removeItem("draft-theme"); // even with no saved draft, the card knows it was answered
    await open();
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(document.getElementById("welcome-h")).toBeNull();
  });

  it("doesn't show to someone who already has a theme saved", async () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; });
    await open();
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(screen.queryByRole("heading", { name: "Let's find your desktop" })).toBeNull();
  });

  it("every template is some answer's suggestion, and every one has a mood line", () => {
    const picked = new Set((["focus", "work", "code", "play", "unwind"] as const).flatMap((f) => (["dark", "light"] as const).map((t) => pickFor(f, t))));
    expect([...picked].sort()).toEqual(TEMPLATES.map((t) => t.metadata.id).sort());
    for (const t of TEMPLATES) expect(t.metadata.description?.length).toBeGreaterThan(20);
  });
});

// last: it reloads modules
describe("a welcome card that won't download", () => {
  it("leaves the Dashboard opening without it", async () => {
    localStorage.clear();
    vi.resetModules();
    vi.doMock("./welcome", () => { throw new Error("offline"); });
    const { loadWelcome } = await import("./dashboard");
    await expect(loadWelcome()).resolves.toBeNull();
    vi.doUnmock("./welcome");
  });
});
