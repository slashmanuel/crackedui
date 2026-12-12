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

    const cloud = screen.getByRole("button", { name: "Qloudy Agent chat" });
    fireEvent.click(cloud);
    expect(cloud.getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(screen.getByLabelText("Message Qloudy Agent"), { target: { value: "lofi" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getAllByText("Switched to Lo-fi Room.").length).toBe(2); // the bubble, and the line read out to screen readers
    expect(screen.getByRole("heading", { level: 2, name: "Lo-fi Room" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Undo this change" }));
    expect(useDraft.getState().baseId).toBe("midnight-city");
    expect(screen.getByText("Undone.")).toBeTruthy();

    // a change made elsewhere retires the chat's Undo, so it can't throw that change away
    fireEvent.change(screen.getByLabelText("Message Qloudy Agent"), { target: { value: "pink" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getByRole("button", { name: "Undo this change" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Arena" }));
    expect(screen.queryByRole("button", { name: "Undo this change" })).toBeNull();

    fireEvent.keyDown(screen.getByLabelText("Message Qloudy Agent"), { key: "Escape" });
    expect(cloud.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(cloud);
    vi.useRealTimers();
  });
});

describe("the cloud on every page", () => {
  it("waits in its corner on other pages, moves into Qloudy Agent, and comes back when you leave", async () => {
    const { routes } = await import("./App");
    const router = createMemoryRouter(routes, { initialEntries: ["/studio"] });
    render(<RouterProvider router={router} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    expect(screen.getByRole("button", { name: "Qloudy Agent chat" })).toBeTruthy(); // not only on the Dashboard
    await act(() => router.navigate("/ai"));
    await screen.findByRole("heading", { level: 1, name: "Qloudy Agent" });
    expect(screen.queryByRole("button", { name: "Qloudy Agent chat" })).toBeNull(); // it lives in the page now
    expect(document.querySelector("[data-cloud-seat]")).toBeTruthy();
    expect(document.documentElement.hasAttribute("data-cloud-entering")).toBe(false); // no animation here, so the page is never left closed
    await act(() => router.navigate("/settings"));
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    expect(screen.getByRole("button", { name: "Qloudy Agent chat" })).toBeTruthy();
  });

  it("never leaves Qloudy Agent closed when the trip can't be made, and drops a reply that would land unseen", async () => {
    const fake = () => ({ finished: new Promise(() => {}), cancel() {} }) as unknown as Animation;
    HTMLElement.prototype.animate = vi.fn(fake); // animations "work", but jsdom lays nothing out, so the seat has no size
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => setTimeout(f, 16));
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    try {
      const { routes } = await import("./App");
      const router = createMemoryRouter(routes, { initialEntries: ["/studio"] });
      render(<RouterProvider router={router} />);
      await screen.findByRole("heading", { level: 1, name: "Studio" });
      fireEvent.click(screen.getByRole("button", { name: "Qloudy Agent chat" }));
      const box = screen.getByRole("textbox", { name: "Message Qloudy Agent" });
      fireEvent.change(box, { target: { value: "make it pink" } });
      fireEvent.submit(box.closest("form")!);
      const accent = draft().designTokens.color.accent;
      await act(() => router.navigate("/ai"));
      await screen.findByRole("heading", { level: 1, name: "Qloudy Agent" });
      await act(() => new Promise((r) => setTimeout(r, 700))); // longer than the reply's 480 ms
      expect(draft().designTokens.color.accent).toBe(accent); // the chat closed, so the reply never came
      expect(document.documentElement.hasAttribute("data-cloud-entering")).toBe(false);
      expect(screen.queryByRole("button", { name: "Qloudy Agent chat" })).toBeNull();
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
      const cloud = screen.getByRole("button", { name: "Qloudy Agent chat" });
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
      // a page opening waits until it has settled, so the check never slows the frame the new page appears in
      let calls = 0;
      doc.elementsFromPoint = () => { calls++; return under; };
      act(() => { document.querySelector("main")!.append(document.createElement("p")); });
      await act(() => new Promise((r) => setTimeout(r, 50)));
      expect(calls).toBe(0);
      await act(() => new Promise((r) => setTimeout(r, 200)));
      expect(calls).toBeGreaterThan(0);
    } finally { doc.elementsFromPoint = had; vi.unstubAllGlobals(); }
  });
});

describe("the rest of the app, from the chat", () => {
  it("changes the taskbar, corners, font, light or dark and dock magnification, and the theme stays valid", () => {
    const radius = { ...draft().designTokens.radius };
    expect(answer("rounder corners").say).toBe("Rounder corners.");
    for (const k in radius) expect(draft().designTokens.radius[k]).toBe(Math.min(48, radius[k] + 6));
    expect(answer("square corners").say).toBe("Square corners.");
    expect(Object.values(draft().designTokens.radius).every((v) => v === 0)).toBe(true);
    expect(answer("use a serif font").say).toBe("The font is serif now.");
    expect(Object.values(draft().designTokens.typography).every((f) => f === "serif")).toBe(true);
    expect(answer("dark mode").say).toMatch(/^Dark for Windows and apps/);
    expect(draft().system?.appearance).toEqual({ windows: "dark", apps: "dark" });
    expect(answer("dock magnification").say).toBe("Dock icons grow under the pointer.");
    expect(dock().type === "dock" && dock().props.magnify).toBe(150);
    expect(answer("no dock magnification").say).toBe("Dock icons stay still under the pointer.");
    const bar = answer("taskbar on top");
    if (draft().components.some((c) => c.type === "taskbar")) {
      expect(bar.say).toBe("The taskbar is at the top now.");
    } else expect(bar).toMatchObject({ go: "taskbar", changed: false });
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });

  it("offers the page for anything it can't change itself, and premium for making new things", () => {
    const before = draft();
    expect(answer("open the cursor page")).toMatchObject({ go: "cursor", changed: false });
    expect(answer("change my mouse pointer")).toMatchObject({ go: "cursor" });
    expect(answer("add a weather widget")).toMatchObject({ go: "widgets" });
    expect(answer("desktop shortcuts")).toMatchObject({ go: "shortcuts" });
    expect(answer("can I apply it?")).toMatchObject({ go: "apply" });
    expect(answer("generate a forest wallpaper")).toMatchObject({ premium: true, changed: false });
    expect(answer("how do I get premium")).toMatchObject({ premium: true });
    expect(answer("make my wallpaper blue").premium).toBeUndefined(); // an edit, not a request to make one
    expect(answer("make a wallpaper")).toMatchObject({ premium: true });
    expect(answer("an ai wallpaper please")).toMatchObject({ premium: true });
    expect(answer("does this work on windows?").go).toBeUndefined(); // "windows" alone isn't the Window style page
    expect(answer("where do I start?").go).toBeUndefined();
    expect(answer("open the start menu")).toMatchObject({ go: "start" });
    expect(draft()).toBe(before);
  });

  it("reads edits that sound like requests to make something, and negations, the way they're meant", () => {
    expect(answer("paint the icons pink")).toMatchObject({ changed: true });
    expect(draft().designTokens.color.accent).toBe("#ff5fa2");
    expect(answer("make me a dark theme").say).toMatch(/^Dark for Windows/);
    expect(answer("make some icons bigger")).toMatchObject({ changed: true });
    expect(answer("no dark mode").say).toMatch(/^Light for Windows/);
    expect(answer("don't use dark mode").say).toMatch(/^Light for Windows/);
    const before = { ...draft().designTokens.radius };
    expect(answer("less round corners").say).toBe("Sharper corners.");
    for (const k in before) expect(draft().designTokens.radius[k]).toBe(Math.max(0, before[k] - 6));
    answer("square corners");
    expect(answer("sharper corners").say).toBe("The corners are already as square as they go.");
    const font = { ...draft().designTokens.typography };
    expect(answer("don't use a serif font").changed).toBe(false);
    expect(draft().designTokens.typography).toEqual(font);
  });
});
