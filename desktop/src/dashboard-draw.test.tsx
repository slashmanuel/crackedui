import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DashboardLayer, motionOf } from "./dashboard-draw";
import type { Theme } from "./schema/theme";
import f4 from "../resources/theme-fixtures/valid/format-4-every-part.json";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const t = f4 as Theme, now = new Date(2026, 11, 8, 9, 5);

describe("the dashboard in a preview", () => {
  it("opens from the edge handle, switches tabs and closes on Esc", () => {
    render(<DashboardLayer t={t} now={now} />);
    expect(screen.getByRole("dialog", { hidden: true }).getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Open the dashboard\. Theme shortcut: Win \+ Shift \+ D/ }));
    expect(screen.getByRole("dialog").getAttribute("aria-hidden")).toBe("false");
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Overview");
    expect(document.activeElement).toBe(screen.getByRole("tab", { selected: true }));
    expect(screen.getByRole("tabpanel").textContent).toContain("December 2026");
    fireEvent.keyDown(screen.getByRole("tab", { selected: true }), { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Media", selected: true }));
    fireEvent.click(screen.getByRole("tab", { name: "Performance" }));
    expect(screen.getByRole("tabpanel", { name: "Performance" }).textContent).toContain("Memory");
    expect(screen.getByRole("dialog").textContent).toContain("Example layout");
    fireEvent.keyDown(window, { key: "Escape" }); // Esc outside the panel belongs to whatever else is open
    expect(screen.getByRole("dialog").getAttribute("aria-hidden")).toBe("false");
    fireEvent.keyDown(screen.getByRole("tab", { selected: true }), { key: "Escape" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Open the dashboard/ }));
  });

  it("on a small preview the handle is only drawn, never a button", () => {
    render(<DashboardLayer t={t} now={now} interactive={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws nothing without a dashboard part", () => {
    const { container } = render(<DashboardLayer t={{ ...t, components: t.components.filter((c) => c.type !== "dashboard") }} now={now} />);
    expect(container.innerHTML).toBe("");
  });

  it("moves as the theme says, and reduced motion always gives a short fade", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q }));
    expect(motionOf({ ...t, motion: { panels: "spring", speed: "quick" } })).toMatchObject({ move: true, ms: 220 });
    expect(motionOf({ ...t, motion: { panels: "still", speed: "calm" } })).toMatchObject({ move: false, ms: 0 });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q }));
    expect(motionOf({ ...t, motion: { panels: "spring", speed: "calm" } })).toEqual({ move: false, ms: 150, ease: "ease" });
  });
});
