import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

// the Rust side, faked, as in apply-here.test.tsx
const tauri = vi.hoisted(() => ({ app: false, calls: [] as string[], saved: false }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.app,
  invoke: vi.fn(async (cmd: string) => {
    tauri.calls.push(cmd);
    if (cmd === "has_old_look") return tauri.saved;
    if (cmd === "apply_look") { tauri.saved = true; return null; }
    if (cmd === "restore_look") { tauri.saved = false; return null; }
    if (cmd === "opened_theme") return null;
    if (cmd === "work_area") return { w: 1280, h: 672 };
    return null;
  }),
}));

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never;
beforeEach(() => {
  Object.assign(tauri, { app: false, calls: [], saved: false });
  localStorage.clear(); localStorage.setItem("crackedui.welcome", "done");
  useDraft.setState({ baseId: "midnight-city", draft: structuredClone(templateById("midnight-city")), undo: null, parkedClock: null, past: [], future: [] });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]))));
  vi.resetModules();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function at(path: string, heading: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: heading });
}
const switches = () => screen.queryAllByRole("button", { name: /^Switch back to / }).map((b) => b.getAttribute("aria-label"));
// newest first, as stored; broken entries are dropped one by one, never the whole list
const seed = (ids: string[], own = false) => localStorage.setItem("applied-themes", JSON.stringify({
  own, items: [null, ...ids.map((id, i) => ({ at: Date.UTC(2026, 11, 12, 10 - i), theme: templateById(id) })), { at: 1, theme: { not: "a theme" } }, { at: 2 }],
}));

describe("Desktops you loved", () => {
  it("shows up in the sidebar only after a theme is applied, and with one theme it offers your own look", async () => {
    await at("/apply", "Apply to my PC");
    expect(screen.queryByRole("link", { name: /Desktops you loved/ })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Apply to my PC" }));
    fireEvent.click(await screen.findByRole("link", { name: /Desktops you loved/ }));
    await screen.findByRole("heading", { level: 1, name: "Desktops you loved" });
    expect(screen.getByText("On your desktop now: Midnight City.")).toBeTruthy();
    expect(switches()).toEqual([]); // the theme on screen isn't offered
    expect(screen.getByText("Your own look")).toBeTruthy();
    expect(screen.getByText(/Windows keeps it in Settings, then Personalisation, then Themes/)).toBeTruthy(); // a web page can't put it back itself
  });

  it("in the app, lists the 3 themes before the one on screen, switches back, and puts your own look back", async () => {
    tauri.app = true; tauri.saved = true;
    seed(["arena", "cloud-nine", "midnight-city", "lofi-room", "ink-paper"]);
    await at("/past", "Desktops you loved");
    expect(await screen.findByRole("button", { name: "Switch back to your own look" })).toBeTruthy();
    expect(switches()).toEqual(["Switch back to Cloud Nine", "Switch back to Midnight City", "Switch back to Lo-fi Room", "Switch back to your own look"]);

    fireEvent.click(screen.getByRole("button", { name: "Switch back to Midnight City" }));
    expect(await screen.findByText(/^Applied Midnight City to Windows\./)).toBeTruthy();
    expect(tauri.calls).toContain("apply_look");
    expect(screen.getByText("On your desktop now: Midnight City.")).toBeTruthy();
    expect(switches()).toEqual(["Switch back to Arena", "Switch back to Cloud Nine", "Switch back to Lo-fi Room", "Switch back to your own look"]);

    fireEvent.click(screen.getByRole("button", { name: "Switch back to your own look" }));
    expect(await screen.findByText("Your old look is back.")).toBeTruthy();
    expect(screen.getByText("Your own look is on your desktop now.")).toBeTruthy();
    expect(switches()).toEqual(["Switch back to Midnight City", "Switch back to Arena", "Switch back to Cloud Nine"]); // every applied theme is a past one now
  });

  it("on the website, switching back downloads that theme's Windows file, and a failure says so and leaves the buttons working", async () => {
    seed(["cloud-nine", "midnight-city"]);
    await at("/past", "Desktops you loved");
    fireEvent.click(screen.getByRole("button", { name: "Switch back to Midnight City" }));
    expect(await screen.findByText(/^Downloading .+\. Open it from your downloads and Windows switches to this theme\.$/)).toBeTruthy();
    expect(screen.getByText("On your desktop now: Midnight City.")).toBeTruthy();
    expect(document.activeElement?.getAttribute("role")).toBe("status"); // the pressed row went away; focus lands on what happened

    const was = URL.createObjectURL; URL.createObjectURL = () => { throw new Error("blocked"); };
    try {
      fireEvent.click(screen.getByRole("button", { name: "Switch back to Cloud Nine" }));
      expect(await screen.findByText(/^That didn't work: Error: blocked\./)).toBeTruthy();
      expect((screen.getByRole("button", { name: "Switch back to Cloud Nine" }) as HTMLButtonElement).disabled).toBe(false);
    } finally { URL.createObjectURL = was; }
  });

  it("lists the very same theme once, but an edited one as its own entry", async () => {
    const { usePast, earlier } = await import("./past");
    const mc = templateById("midnight-city"), edited = structuredClone(mc); edited.metadata.name = "Midnight City, edited";
    for (const t of [mc, templateById("arena"), mc, edited]) usePast.getState().applied(t);
    expect(earlier(usePast.getState()).map((a) => a.theme.metadata.name)).toEqual(["Midnight City", "Arena"]);
    expect(usePast.getState().items).toHaveLength(3);
  });

  it("with nothing applied, says where themes come from", async () => {
    await at("/past", "Desktops you loved");
    expect(screen.getByText(/Nothing applied yet/)).toBeTruthy();
  });
});
