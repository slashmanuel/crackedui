import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { TEMPLATES, type Theme } from "./schema/theme";
import { SCREEN } from "./frame";
import { dockRect } from "./dock-fit";
import { moveDock } from "./preview";
import { partOf } from "./shell-draw";
import { setEdgeShell } from "./edge-shell";
import { edgeInsets } from "./edge-draw";
import { cramped, LAYOUTS, suits, suitsHere, useLayout, workArea, zoneRects } from "./layouts";
import { screenOf, useScreenFit } from "./screen-fit";
import { templateById, useDraft } from "./theme-state";

const bare = (): Theme => ({ ...structuredClone(TEMPLATES[0]), components: [] });

describe("layout maths", () => {
  it("uses the whole screen when nothing sits on an edge", () => {
    expect(workArea(bare(), SCREEN)).toEqual({ x: 0, y: 0, w: SCREEN.w, h: SCREEN.h });
  });

  it.each(TEMPLATES.map((t) => [t.metadata.id, t] as const))("%s leaves a work area on the screen", (_, t) => {
    const a = workArea(t, SCREEN);
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.y).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(SCREEN.w);
    expect(a.y + a.h).toBeLessThanOrEqual(SCREEN.h);
    expect(a.w * a.h).toBeGreaterThan(SCREEN.w * SCREEN.h * 0.6);
  });

  it("leaves out the dock on whichever edge it sits, and a taskbar at the top", () => {
    const t = structuredClone(templateById("catppuccin-mocha")), bar = partOf(t, "taskbar")!;
    expect(bar.props.position).toBe("top");
    const bottom = workArea(t, SCREEN), d = dockRect(t, SCREEN);
    expect(bottom).toEqual({ x: 0, y: bar.props.height, w: SCREEN.w, h: d.y - bar.props.height });
    moveDock(t, "left");
    const l = dockRect(t, SCREEN);
    expect(workArea(t, SCREEN)).toEqual({ x: l.x + l.w, y: bar.props.height, w: SCREEN.w - l.x - l.w, h: SCREEN.h - bar.props.height });
    moveDock(t, "right");
    const r = dockRect(t, SCREEN);
    expect(workArea(t, SCREEN)).toEqual({ x: 0, y: bar.props.height, w: r.x, h: SCREEN.h - bar.props.height });
  });

  it("keeps windows inside the screen frame and clear of the side rail", () => {
    const t = setEdgeShell(structuredClone(templateById("catppuccin-mocha")), true), e = edgeInsets(t), a = workArea(t, SCREEN);
    expect(e.left + e.right).toBeGreaterThan(0); // the shell is really on
    expect(a.x).toBeGreaterThanOrEqual(e.left);
    expect(a.y).toBeGreaterThanOrEqual(e.top);
    expect(a.x + a.w).toBeLessThanOrEqual(SCREEN.w - e.right);
    expect(a.y + a.h).toBeLessThanOrEqual(SCREEN.h - e.bottom);
    for (const l of LAYOUTS) for (const z of zoneRects(l, a, 8)) expect(z.x).toBeGreaterThanOrEqual(e.left);
  });

  it("lets windows use the space of a dock or taskbar that hides", () => {
    const t = structuredClone(templateById("catppuccin-mocha"));
    partOf(t, "taskbar")!.props.autoHide = true;
    partOf(t, "dock")!.props.autoHide = true;
    expect(workArea(t, SCREEN)).toEqual({ x: 0, y: 0, w: SCREEN.w, h: SCREEN.h });
  });

  it.each(LAYOUTS.map((l) => [l.id, l] as const))("%s tiles its zones without overlap, inside the area", (_, l) => {
    const area = { x: 10, y: 20, w: 1000, h: 600 }, r = zoneRects(l, area, 16);
    for (const a of r) {
      expect(a.x).toBeGreaterThanOrEqual(area.x + 16 - 0.001);
      expect(a.y).toBeGreaterThanOrEqual(area.y + 16 - 0.001);
      expect(a.x + a.w).toBeLessThanOrEqual(area.x + area.w - 16 + 0.001);
      expect(a.y + a.h).toBeLessThanOrEqual(area.y + area.h - 16 + 0.001);
    }
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      expect(ox > 0.001 && oy > 0.001).toBe(false);
    }
  });

  it("fills the area exactly with no gap", () => {
    const area = { x: 0, y: 0, w: 1200, h: 600 }, r = zoneRects(LAYOUTS.find((l) => l.id === "grid")!, area, 0);
    expect(r.reduce((n, a) => n + a.w * a.h, 0)).toBeCloseTo(area.w * area.h);
  });

  it("says three columns are cramped on 16:9 at 150% but not on an ultrawide", () => {
    const three = LAYOUTS.find((l) => l.id === "three")!;
    expect(cramped(three, workArea(bare(), screenOf("16:9", 1.5)), 8).narrow).toBe(true);
    expect(cramped(three, workArea(bare(), screenOf("21:9", 1)), 8).narrow).toBe(false);
  });

  it("suggests wide layouts for ultrawide and stacked ones for taller screens", () => {
    expect(suits(screenOf("21:9", 1))).toContain("wide-centre");
    expect(suits(screenOf("3:2", 1))).toContain("stack");
    expect(suits(screenOf("16:9", 1))).toContain("side");
  });

  it("never calls a layout suited where its windows are cramped", () => {
    const s = screenOf("16:9", 1.5), area = workArea(bare(), s);
    expect(suits(s)).toContain("main-notes");
    expect(cramped(LAYOUTS.find((l) => l.id === "main-notes")!, area, 8).narrow).toBe(true);
    expect(suitsHere(s, area, 8)).toEqual(["side"]);
  });
});

describe("Layouts page", () => {
  beforeEach(() => {
    localStorage.clear();
    useLayout.setState({ id: "side", gap: 8 });
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    useDraft.setState({ baseId: "cloud-nine", draft: templateById("cloud-nine"), undo: null, parkedClock: null, past: [], future: [] });
  });
  afterEach(cleanup);

  const open = async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/layouts"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Layouts" });
  };

  it("draws the picked layout in the preview and keeps the choice", async () => {
    await open();
    expect(document.querySelectorAll('[data-layout="side"] .layout-window')).toHaveLength(2);
    fireEvent.click(screen.getByRole("radio", { name: /Grid of four/ }));
    expect(document.querySelectorAll('[data-layout="grid"] .layout-window')).toHaveLength(4);
    expect(JSON.parse(localStorage.getItem("window-layout")!)).toEqual({ id: "grid", gap: 8 });
    fireEvent.click(screen.getByRole("radio", { name: "Roomy" }));
    expect(useLayout.getState().gap).toBe(16);
  });

  it("warns when a layout's windows get too narrow on the picked screen", async () => {
    await open();
    expect(screen.getByRole("radio", { name: /Three columns.*narrowest window is \d+ px wide/ })).toBeTruthy();
  });

  it("never shows Suits this screen next to a warning, and names a warning on the radio", async () => {
    for (const shape of ["16:9", "21:9", "3:2", "16:10"] as const) {
      useScreenFit.setState({ shape, scale: 1.5 });
      await open();
      for (const card of document.querySelectorAll("[data-about]")) {
        const label = card.closest("label")!;
        expect(/Suits this screen/.test(label.textContent!) && /On this screen/.test(label.textContent!), `${shape} ${card.getAttribute("data-about")}`).toBe(false);
      }
      cleanup();
    }
  });

  it("says both when a layout is too narrow and too short", async () => {
    // a 1366 × 768 laptop at 150%: 911 × 512 to the theme
    vi.stubGlobal("screen", { width: 911, height: 512 });
    vi.stubGlobal("devicePixelRatio", 1.5);
    useScreenFit.setState({ shape: "yours", scale: 1.5 });
    useLayout.setState({ id: "side", gap: 16 });
    await open();
    vi.unstubAllGlobals();
    const grid = screen.getByRole("radio", { name: /Grid of four/ });
    expect(grid.closest("label")!.textContent).toMatch(/narrowest window is \d+ px wide.*and its shortest window is \d+ px tall\./);
  });

  it("keeps the sample windows out of the accessibility tree and lets them block grabs", async () => {
    await open();
    const layer = document.querySelector("[data-layout]")!;
    expect(layer.getAttribute("aria-hidden")).toBe("true");
    expect(layer.className).toContain("pointer-events-none");
    for (const w of layer.querySelectorAll(".layout-window")) expect(w.className).toContain("pointer-events-auto");
  });
});

// last: these reload the module, so later renders would use a different store
describe("saved choice", () => {
  beforeEach(() => localStorage.clear());
  it.each([["an unknown layout", { id: "nope", gap: 8 }], ["an unknown gap", { id: "grid", gap: 3 }], ["junk", "{"]] as const)("starts fresh from %s", async (_, v) => {
    localStorage.setItem("window-layout", typeof v === "string" ? v : JSON.stringify(v));
    vi.resetModules();
    const fresh = await import("./layouts");
    expect(fresh.useLayout.getState()).toMatchObject({ id: "side", gap: 8 });
  });

});
