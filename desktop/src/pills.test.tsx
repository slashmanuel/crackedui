import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme, settleVersion, type Theme } from "./schema/theme";
import { Preview } from "./customize";
import { px } from "./frame";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

const draft = () => useDraft.getState().draft;
const bar = (t: Theme) => t.components.find((c) => c.type === "taskbar");
/** Midnight City with a taskbar at the top in the pills look, and quick settings with a language button. */
function withPills(look: "bar" | "pills" = "pills") {
  const t = structuredClone(templateById("midnight-city"));
  t.components.push({ id: "bar", type: "taskbar", display: "main", layer: "above-windows", frame: { anchor: "top-center", x: 0, y: 0, width: "auto", height: 48 },
    style: { background: "#101820", accent: "#5fe3cf", text: "#ffffff", radius: 0 }, props: { position: "top", height: 48, labels: false, centered: true, autoHide: false, ...(look === "pills" ? { look } : {}) } });
  t.components.push({ id: "qs", type: "tray", display: "main", layer: "above-windows", frame: { anchor: "top-right", x: -12, y: 60, width: 360, height: "auto" },
    style: { background: "#101820", accent: "#5fe3cf", radius: 12 }, props: { toggles: ["wifi", "volume", "language"], showMedia: false } });
  return settleVersion(t);
}

describe("the pills look for the taskbar", () => {
  it("is a theme format 3 choice; left out, a taskbar is still the plain bar older files had", () => {
    const t = withPills();
    expect(t.schemaVersion).toBe(3);
    expect(checkTheme(t).ok).toBe(true);
    const older = withPills("bar");
    (older.components.find((c) => c.type === "tray") as { props: { toggles: string[] } }).props.toggles = ["wifi", "volume"]; // the language button is format 3 too
    settleVersion(older);
    expect(older.schemaVersion).toBeLessThan(3);
    expect(checkTheme(older).ok).toBe(true);
    expect(checkTheme({ ...t, schemaVersion: 2 }).ok).toBe(false);
    expect(checkTheme({ ...t, components: t.components.map((c) => (c.type === "taskbar" ? { ...c, props: { ...c.props, look: "wavy" } } : c)) }).ok).toBe(false);
  });

  it("draws the date on the left, the apps in the middle, and each quick settings button as its own pill, with your language", () => {
    const { container } = render(<Preview t={withPills()} />);
    const strip = container.querySelector<HTMLElement>('[data-part="taskbar"][data-look="pills"]')!;
    const [left, middle, right] = [...strip.children] as HTMLElement[];
    expect(left.textContent).toMatch(/\d/); // the date and time
    expect(middle.querySelectorAll("span > span").length).toBeGreaterThanOrEqual(5); // the app slots
    expect(right.children).toHaveLength(5); // the other apps' icons, Wi-Fi, volume, language, and the pill that opens Quick settings
    expect(strip.getAttribute("aria-hidden")).toBe("true"); // the figure's caption says it in words instead
    expect(container.querySelector("figcaption")!.textContent).toMatch(/taskbar at the top as separate pills/);
    expect(right.textContent).toBe(navigator.language.slice(0, 2).toUpperCase());
  });

  it("moving the taskbar to the top moves a top clock below it in the theme itself; a bar theme's preview is drawn as before", async () => {
    const t = withPills("bar");
    (bar(t) as { props: { position: string } }).props.position = "bottom";
    const clockY = (x: Theme) => (x.components.find((c) => c.type === "clock") as { frame: { y: number } }).frame.y;
    const before = clockY(t);
    useDraft.setState({ draft: t });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    fireEvent.click(within(await screen.findByRole("radiogroup", { name: "Taskbar position" })).getByLabelText("Top"));
    expect(clockY(draft())).toBe(48 + 16);
    expect(before).toBeLessThan(48 + 16);
    cleanup();
    const drawn = render(<Preview t={draft()} />).container.querySelector<HTMLElement>('[data-part="clock"]')!.style.top;
    expect(drawn).toBe(px(48 + 16)); // drawn exactly where the file says
  });

  it("the Taskbar page switches between Bar and Pills, and hides the centring switch pills don't use", async () => {
    useDraft.setState({ draft: withPills("bar") });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/taskbar"] })} />);
    const look = await screen.findByRole("radiogroup", { name: "Taskbar look" });
    expect(screen.getByRole("switch", { name: "Centre the icons (taskbar)" })).toBeTruthy();
    fireEvent.click(within(look).getByLabelText("Pills"));
    expect((bar(draft()) as { props: { look?: string } }).props.look).toBe("pills");
    expect(draft().schemaVersion).toBe(3);
    expect(screen.queryByRole("switch", { name: "Centre the icons (taskbar)" })).toBeNull();
    fireEvent.click(within(look).getByLabelText("Bar"));
    expect("look" in (bar(draft()) as { props: object }).props).toBe(false); // back to exactly what older files hold
  });
});
