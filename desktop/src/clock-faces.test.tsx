import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { checkTheme, TEMPLATES, type ClockComponent, type Theme } from "./schema/theme";
import { clockOf, Preview } from "./preview";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const withClock = (id: string, props: Partial<ClockComponent["props"]>): Theme => {
  const t = structuredClone(templateById(id));
  Object.assign(clockOf(t)!.props, props);
  return t;
};
const at = (h: number, m: number) => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 9, h, m, 0)); };
const clockEl = () => document.querySelector<HTMLElement>('[data-part="clock"]')!;
const deg = (hand: string) => Number(/rotate\(([\d.]+)/.exec(clockEl().querySelector(`[data-hand=${hand}]`)!.getAttribute("transform")!)![1]);

describe("clock faces in the preview", () => {
  it("digital (and no face at all) is the one-line time it always was", () => {
    at(15, 30);
    render(<Preview t={withClock("midnight-city", { hour12: false })} />);
    expect(clockEl().textContent).toContain("15:30");
    expect(clockEl().querySelector("[data-face]")).toBeNull();
    expect(clockEl().getAttribute("aria-hidden")).toBe("true");
  });

  it("stacked puts the hours over the minutes", () => {
    at(15, 30);
    render(<Preview t={withClock("midnight-city", { hour12: false, face: "stacked" })} />);
    const lines = clockEl().querySelectorAll('[data-face="stacked"] > div');
    expect([...lines].map((l) => l.textContent)).toEqual(["15", "30"]);
  });

  it("analog turns the hands to the time: the hour hand moves with the minutes, there are no numerals", () => {
    at(10, 10);
    render(<Preview t={withClock("midnight-city", { face: "analog" })} />);
    expect(deg("minute")).toBe(60);
    expect(deg("hour")).toBe(305); // (10 + 10/60) × 30
    expect(clockEl().querySelector("svg text")).toBeNull();
    expect(clockEl().querySelector("[data-hand=second]")).toBeNull();
  });

  it("ring fills with the minutes of the hour and shows the time inside", () => {
    at(15, 45);
    render(<Preview t={withClock("midnight-city", { hour12: false, face: "ring" })} />);
    expect(clockEl().querySelector("[data-arc]")!.getAttribute("stroke-dasharray")).toBe("75 100");
    expect(clockEl().querySelector('[data-face="ring"]')!.textContent).toBe("15:45");
  });

  it("a 12-hour clock shows 12-hour numbers and AM or PM on stacked and ring", () => {
    at(15, 30);
    const { unmount } = render(<Preview t={withClock("midnight-city", { hour12: true, face: "stacked" })} />);
    expect(clockEl().querySelector('[data-face="stacked"]')!.textContent).toMatch(/^03\s?30\s?PM$/i);
    unmount();
    render(<Preview t={withClock("midnight-city", { hour12: true, face: "ring" })} />);
    expect(clockEl().querySelector('[data-face="ring"]')!.textContent).toMatch(/^03:30\s?PM$/i);
  });

  it("keeps the date line under every face when the date is on, and drops it when off", () => {
    at(9, 5);
    for (const face of ["digital", "stacked", "analog", "ring"] as const) {
      const { unmount } = render(<Preview t={withClock("midnight-city", { showDate: true, face })} />);
      expect(clockEl().querySelector("[data-date]"), face).not.toBeNull();
      unmount();
      const off = render(<Preview t={withClock("midnight-city", { showDate: false, face })} />);
      expect(clockEl().querySelector("[data-date]"), face).toBeNull();
      off.unmount();
    }
  });

  it("every template's clock draws every face with its own colour and size", () => {
    at(8, 20);
    for (const tpl of TEMPLATES.filter((x) => clockOf(x))) {
      for (const face of ["stacked", "analog", "ring"] as const) {
        const t = withClock(tpl.metadata.id, { face });
        const { unmount } = render(<Preview t={t} />);
        expect(clockEl().querySelector(`[data-face=${face}]`), `${tpl.metadata.id} ${face}`).not.toBeNull();
        expect(clockEl().style.color).not.toBe("");
        unmount();
      }
    }
  });
});

describe("the Clock face control", () => {
  const open = async (path: string) => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
    await screen.findByRole("heading", { level: 1 });
  };
  const saved = () => useDraft.getState().draft;

  it("picking a face writes it and sets format 6; picking digital deletes it and the file goes back to its older format", async () => {
    const before = saved().schemaVersion;
    expect(before).toBeLessThan(6);
    await open("/customize");
    const pick = screen.getByLabelText("Clock face");
    fireEvent.change(pick, { target: { value: "ring" } });
    expect(clockOf(saved())!.props.face).toBe("ring");
    expect(saved().schemaVersion).toBe(6);
    expect(checkTheme(JSON.parse(JSON.stringify(saved())))).toMatchObject({ ok: true });
    fireEvent.change(pick, { target: { value: "digital" } });
    expect("face" in clockOf(saved())!.props).toBe(false);
    expect(saved().schemaVersion).toBe(before);
    expect(checkTheme(JSON.parse(JSON.stringify(saved())))).toMatchObject({ ok: true });
  });

  it("is off while the clock is off", async () => {
    await open("/customize");
    fireEvent.click(screen.getByRole("switch", { name: "Show the clock" }));
    expect((screen.getByLabelText("Clock face") as HTMLSelectElement).disabled).toBe(true);
  });

  it("is in the Studio's clock inspector too", async () => {
    await open("/studio");
    fireEvent.pointerDown(clockEl(), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(clockEl(), { pointerId: 1 });
    fireEvent.change(await screen.findByLabelText("Clock face"), { target: { value: "analog" } });
    expect(clockOf(saved())!.props.face).toBe("analog");
  });
});
