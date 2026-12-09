import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { checkTheme } from "./schema/theme";
import { clampXY, reanchor } from "./studio";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const S = () => useDraft.getState();
const accent = () => S().draft.designTokens.color.accent;
const dockStyle = () => S().draft.components.find((c) => c.type === "dock")!.style as Record<string, unknown>;

describe("undo history", () => {
  it("undoes and redoes edits and template switches in order", () => {
    S().edit((d) => { d.designTokens.color.accent = "#111111"; });
    S().pick("arena");
    S().back();
    expect(S().baseId).toBe("midnight-city");
    expect(accent()).toBe("#111111");
    S().back();
    expect(accent()).toBe(templateById("midnight-city").designTokens.color.accent);
    expect(S().past).toHaveLength(0);
    S().forward(); S().forward();
    expect(S().baseId).toBe("arena");
    expect(S().future).toHaveLength(0);
  });

  it("makes one step of a slider drag, but two of edits a second apart", () => {
    vi.useFakeTimers();
    for (const v of [40, 44, 48, 52]) { S().edit((d) => { d.designTokens.radius.md = v; }, "radius"); vi.advanceTimersByTime(100); }
    expect(S().past).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    S().edit((d) => { d.designTokens.radius.md = 8; }, "radius");
    expect(S().past).toHaveLength(2);
  });

  it("adds no step for an edit that changes nothing, and a new edit clears redo", () => {
    S().edit(() => {});
    expect(S().past).toHaveLength(0);
    S().edit((d) => { d.designTokens.color.accent = "#222222"; });
    S().back();
    S().edit((d) => { d.designTokens.color.accent = "#333333"; });
    expect(S().future).toHaveLength(0);
  });
});

describe("undo across the app (the review's findings)", () => {
  it("makes a chat reply one step, and the chat's Undo goes through the history", async () => {
    const { answer } = await import("./assistant");
    const from = S().past.length;
    answer("arena, dock on the left"); S().squash(from);
    expect(S().past).toHaveLength(1);
    S().back();
    expect(S().baseId).toBe("midnight-city");
    expect(S().draft.components.find((c) => c.type === "dock")!.frame.anchor).toBe("bottom-center");
  });

  it("brings back a switched-off clock's settings when the switch-on is undone", () => {
    S().edit((d) => { const c = d.components.find((x) => x.type === "clock")!; if (c.type === "clock") c.props.hour12 = true; });
    S().setClock(false); S().setClock(true); S().back();
    expect(S().parkedClock?.props.hour12).toBe(true);
    S().setClock(true);
    const c = S().draft.components.find((x) => x.type === "clock");
    expect(c?.type === "clock" && c.props.hour12).toBe(true);
  });

  it("keeps a drag one step even when the pointer rests mid-way", () => {
    vi.useFakeTimers();
    S().edit((d) => { d.designTokens.radius.md = 1; }, "gesture:drag-1");
    vi.advanceTimersByTime(3000);
    S().edit((d) => { d.designTokens.radius.md = 2; }, "gesture:drag-1");
    expect(S().past).toHaveLength(1);
  });
});

describe("the Studio page", () => {
  const open = async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/studio"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
  };
  const clock = () => S().draft.components.find((c) => c.type === "clock")!;

  it("edits a part, keeps the file valid, and undoes from the button and the keyboard", async () => {
    await open();
    fireEvent.click(screen.getByRole("radio", { name: /Clock/ }));
    fireEvent.change(screen.getByLabelText("Clock pinned to"), { target: { value: "bottom-center" } });
    expect(clock().frame).toMatchObject({ anchor: "bottom-center", x: 0, y: -120 });
    fireEvent.click(screen.getByRole("switch", { name: "Show the date" }));
    expect(checkTheme(S().draft)).toMatchObject({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }) /* the bar's; the change note has its own */);
    expect(clock().type === "clock" && clock().props.showDate).toBe(true);
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(clock().frame.anchor).toBe("top-right");
    fireEvent.keyDown(document.body, { key: "y", ctrlKey: true });
    expect(clock().frame.anchor).toBe("bottom-center");
  });

  it("unlinks a shared style when a part gets its own colour", async () => {
    await open();
    expect(dockStyle().accent).toBe("{color.accent}");
    fireEvent.change(screen.getByLabelText("Dock accent: follow the theme or own value"), { target: { value: "own" } });
    expect(dockStyle().accent).toBe(templateById("midnight-city").designTokens.color.accent);
    expect(checkTheme(S().draft)).toMatchObject({ ok: true });
  });

  it("moves the selected part with the arrow keys", async () => {
    await open();
    const canvas = screen.getByRole("group", { name: /Canvas/ });
    fireEvent.keyDown(canvas, { key: "ArrowLeft" }); // the dock is selected first
    expect(S().draft.components.find((c) => c.type === "dock")!.frame.anchor).toBe("center-left");
    fireEvent.click(screen.getByRole("radio", { name: /Clock/ }));
    const x = clock().frame.x;
    fireEvent.keyDown(canvas, { key: "ArrowLeft", shiftKey: true });
    expect(clock().frame.x).toBe(x - 10);
  });
});

describe("canvas maths", () => {
  const f = { anchor: "top-right" as const, x: -32, y: 32, width: 240, height: 96 };
  it("keeps a dragged clock on screen", () => {
    expect(clampXY(f, 500, -50)).toEqual({ x: 0, y: 0 });
    expect(clampXY(f, -5000, 5000)).toEqual({ x: -1040, y: 624 });
  });
  it("re-pins a clock to the third its middle is in, without moving it", () => {
    expect(reanchor({ ...f, x: -520, y: 312 })).toEqual({ ...f, anchor: "center", x: 0, y: 0 });
    expect(reanchor({ ...f, x: -1000, y: 600 })).toEqual({ ...f, anchor: "bottom-left", x: 40, y: -24 });
  });
});
