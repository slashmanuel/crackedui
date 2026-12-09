import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { checkTheme } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { answer } from "./assistant";

// prefs.ts reads matchMedia as soon as it is imported, so the stub must exist before the imports run
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null }); });
afterEach(cleanup);
const draft = () => useDraft.getState().draft;
const dock = () => draft().components.find((c) => c.type === "dock")!;
const clock = () => draft().components.find((c) => c.type === "clock");

describe("the cloud's phrases", () => {
  it("turns Match the wallpaper on and off", async () => {
    const { useMatchWall } = await import("./match-wall");
    expect(answer("match my wallpaper").say).toBe("The accent now follows the wallpaper. Picking a colour yourself turns this off.");
    expect(useMatchWall.getState().on).toBe(true);
    expect(answer("use colours from the wallpaper").say).toMatch(/^The accent now follows/);
    expect(answer("stop matching the wallpaper").say).toBe("The accent stays as it is now when the wallpaper changes.");
    expect(useMatchWall.getState().on).toBe(false);
    expect(answer("make the wallpaper pink").say).toBe("I can only change the accent colour. Wallpapers are in Quick edit."); // still not a wallpaper changer
  });

  it("names the closest phrase it knows when it can't read a message, and changes nothing", () => {
    const before = draft();
    const r = answer("calm and quiet for studying");
    expect(r).toEqual({ say: "I don't know that one yet. The closest I know is “Study”. Say that and I'll do it.", changed: false });
    expect(draft()).toBe(before);
    expect(answer("arnea please").say).toContain("The closest I know is “Arena”"); // a swapped pair of letters (the usual help names Arena too)
    for (const plain of ["link it up", "lock screen", "rock", "area", "noon", "inkjet", "trigger"]) expect(answer(plain).say, plain).not.toContain("The closest I know"); // ordinary words aren't typos
    expect(answer("mdnigt").say).toContain("The closest I know is “Midnight”"); // two letters missing from a long word
    expect(answer("quiet please").say).toMatch(/Try “Arena”/); // nothing near: the usual help
  });

  it("knows Catppuccin Mocha by either word", () => {
    expect(answer("catppuccin please").say).toContain("Switched to Catppuccin Mocha");
    expect(useDraft.getState().baseId).toBe("catppuccin-mocha");
  });

  it("switches template first, then edits it, and the file stays valid", () => {
    const r = answer("Arena with the dock on the left, make it pink, 12 hour");
    expect(r.changed).toBe(true);
    expect(useDraft.getState().baseId).toBe("arena");
    expect(dock().frame.anchor).toBe("center-left");
    expect(draft().designTokens.color.accent).toBe("#ff5fa2");
    expect(clock()?.type === "clock" && clock()!.props.hour12).toBe(true);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("keeps icon sizes inside 32 to 80 px", () => {
    for (let i = 0; i < 8; i++) answer("bigger icons");
    expect(dock().type === "dock" && dock().props.iconSize).toBe(80);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("answers questions without changing anything, and is honest about not being an AI", () => {
    const before = draft();
    expect(answer("is this a real AI?").say).toMatch(/without any AI service/);
    expect(answer("can I apply it?").say).toMatch(/desktop app/);
    expect(answer("qwerty").changed).toBe(false);
    expect(draft()).toBe(before);
  });

  it("only touches what each part of a sentence names (the misfires a review found)", () => {
    answer("make it pink");
    answer("reset the clock"); // not a full reset
    expect(draft().designTokens.color.accent).toBe("#ff5fa2");
    answer("apply a blue accent"); // an edit, not the Apply speech
    expect(draft().designTokens.color.accent).toBe("#3b82f6");
    answer("move the clock to the right"); // the clock moves, the dock stays
    expect(dock().frame.anchor).toBe("bottom-center");
    expect(clock()!.frame.anchor).toBe("top-right");
    answer("make the clock bigger");
    expect(dock().type === "dock" && dock().props.iconSize).toBe(48);
    answer("make the icons minimal"); // no template swap
    expect(useDraft.getState().baseId).toBe("midnight-city");
    answer("don't hide the dock");
    expect(dock().type === "dock" && dock().props.autoHide).toBe(false);
    expect(answer("hey make it red").say).toBe("Accent set to red.");
    expect(answer("make the wallpaper blue").changed).toBe(false);
    expect(answer("dock bigger, anything else?").say).not.toMatch(/Switched/);
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("does not offer Undo for a resize that changed nothing", () => {
    for (let i = 0; i < 5; i++) answer("bigger icons");
    expect(answer("bigger icons")).toMatchObject({ changed: false, say: "Dock icons are already 80 px, the biggest they go." });
  });

  it("brings back a switched-off clock's own settings", () => {
    answer("12 hour"); answer("no clock");
    expect(clock()).toBeUndefined();
    answer("show the clock");
    expect(clock()?.type === "clock" && clock()!.props.hour12).toBe(true);
  });
});

describe("theme store", () => {
  it("keeps edited work in the undo slot while hopping through templates", () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; });
    useDraft.getState().pick("arena");
    useDraft.getState().pick("cloud-nine");
    useDraft.getState().restore();
    expect(useDraft.getState().baseId).toBe("midnight-city");
    expect(draft().designTokens.color.accent).toBe("#123456");
  });
});

describe("the cloud on the Dashboard", () => {
  it("opens, answers, changes the preview and undoes from the chat", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });

    const cloud = screen.getByRole("button", { name: "CrackedUI cloud chat" });
    fireEvent.click(cloud);
    expect(cloud.getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(screen.getByLabelText("Message the cloud"), { target: { value: "lofi" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getAllByText("Switched to Lo-fi Room.").length).toBe(2); // the bubble, and the line read out to screen readers
    expect(screen.getByRole("heading", { level: 2, name: "Lo-fi Room" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Undo this change" }));
    expect(useDraft.getState().baseId).toBe("midnight-city");
    expect(screen.getByText("Undone.")).toBeTruthy();

    // a change made elsewhere retires the chat's Undo, so it can't throw that change away
    fireEvent.change(screen.getByLabelText("Message the cloud"), { target: { value: "pink" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getByRole("button", { name: "Undo this change" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Arena" }));
    expect(screen.queryByRole("button", { name: "Undo this change" })).toBeNull();

    fireEvent.keyDown(screen.getByLabelText("Message the cloud"), { key: "Escape" });
    expect(cloud.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(cloud);
    vi.useRealTimers();
  });
});

describe("the cloud on every page", () => {
  it("waits in its corner on other pages, moves into Describe it, and comes back when you leave", async () => {
    const { routes } = await import("./App");
    const router = createMemoryRouter(routes, { initialEntries: ["/studio"] });
    render(<RouterProvider router={router} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    expect(screen.getByRole("button", { name: "CrackedUI cloud chat" })).toBeTruthy(); // not only on the Dashboard
    await act(() => router.navigate("/ai"));
    await screen.findByRole("heading", { level: 1, name: "Describe it" });
    expect(screen.queryByRole("button", { name: "CrackedUI cloud chat" })).toBeNull(); // it lives in the page now
    expect(document.querySelector("[data-cloud-seat]")).toBeTruthy();
    expect(document.documentElement.hasAttribute("data-cloud-entering")).toBe(false); // no animation here, so the page is never left closed
    await act(() => router.navigate("/settings"));
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    expect(screen.getByRole("button", { name: "CrackedUI cloud chat" })).toBeTruthy();
  });

  it("never leaves Describe it closed when the trip can't be made, and drops a reply that would land unseen", async () => {
    const fake = () => ({ finished: new Promise(() => {}), cancel() {} }) as unknown as Animation;
    HTMLElement.prototype.animate = vi.fn(fake); // animations "work", but jsdom lays nothing out, so the seat has no size
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => setTimeout(f, 16));
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    try {
      const { routes } = await import("./App");
      const router = createMemoryRouter(routes, { initialEntries: ["/studio"] });
      render(<RouterProvider router={router} />);
      await screen.findByRole("heading", { level: 1, name: "Studio" });
      fireEvent.click(screen.getByRole("button", { name: "CrackedUI cloud chat" }));
      const box = screen.getByRole("textbox", { name: "Message the cloud" });
      fireEvent.change(box, { target: { value: "make it pink" } });
      fireEvent.submit(box.closest("form")!);
      const accent = draft().designTokens.color.accent;
      await act(() => router.navigate("/ai"));
      await screen.findByRole("heading", { level: 1, name: "Describe it" });
      await act(() => new Promise((r) => setTimeout(r, 700))); // longer than the reply's 480 ms
      expect(draft().designTokens.color.accent).toBe(accent); // the chat closed, so the reply never came
      expect(document.documentElement.hasAttribute("data-cloud-entering")).toBe(false);
      expect(screen.queryByRole("button", { name: "CrackedUI cloud chat" })).toBeNull();
    } finally { delete (HTMLElement.prototype as { animate?: unknown }).animate; vi.unstubAllGlobals(); hidden.mockRestore(); }
  });

  it("ducks to the screen's edge while a control, text or a picture is under it, and comes back out when the spot is clear", async () => {
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => setTimeout(f, 16));
    const under: Element[] = [];
    const doc = document as Document & { elementsFromPoint?: (x: number, y: number) => Element[] };
    const had = doc.elementsFromPoint;
    doc.elementsFromPoint = () => under; // jsdom lays nothing out, so we say what sits under the cloud's corner
    try {
      const { routes } = await import("./App");
      render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
      await screen.findByRole("heading", { level: 1, name: "Settings" });
      const cloud = screen.getByRole("button", { name: "CrackedUI cloud chat" });
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(false); // nothing under it
      under.push(screen.getAllByRole("radio", { name: "Light" })[0]);
      fireEvent.scroll(document.querySelector("main")!);
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(true);
      under.length = 0;
      fireEvent.scroll(document.querySelector("main")!);
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(false);
      under.push(screen.getByRole("heading", { level: 1, name: "Settings" })); // a line of text
      fireEvent.scroll(document.querySelector("main")!);
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(true);
      const img = document.createElement("img"), box = document.createElement("div");
      box.append(document.createElement("span")); // a wrapper with no words of its own isn't content
      under.splice(0, 1, box);
      fireEvent.scroll(document.querySelector("main")!);
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(false);
      under.push(img); // a picture
      fireEvent.scroll(document.querySelector("main")!);
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(cloud.hasAttribute("data-duck")).toBe(true);
    } finally { doc.elementsFromPoint = had; vi.unstubAllGlobals(); }
  });
});
