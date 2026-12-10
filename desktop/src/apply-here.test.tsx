import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

// the Rust side, faked: which commands the pages call, and with what
const tauri = vi.hoisted(() => ({ app: false, calls: [] as [string, unknown][], opened: null as [string, number[]] | null, saved: false }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.app,
  invoke: vi.fn(async (cmd: string, args?: unknown) => {
    tauri.calls.push([cmd, args]);
    if (cmd === "opened_theme") return tauri.opened;
    if (cmd === "has_old_look") return tauri.saved;
    if (cmd === "apply_look") { tauri.saved = true; return null; }
    if (cmd === "restore_look") { tauri.saved = false; return null; }
    return null;
  }),
}));

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never;
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3];
beforeEach(() => {
  Object.assign(tauri, { app: false, calls: [], opened: null, saved: false });
  localStorage.clear(); localStorage.setItem("crackedui.welcome", "done");
  useDraft.setState({ baseId: "midnight-city", draft: structuredClone(templateById("midnight-city")), undo: null, parkedClock: null, past: [], future: [] });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(JPEG))));
  vi.resetModules(); // the opened file is read once per app start
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function at(path: string, heading: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: heading });
}
const sent = () => tauri.calls.filter(([c]) => c === "apply_look").map(([, a]) => (a as { look: unknown }).look);

describe("Apply to my laptop", () => {
  it("in the app, applies the wallpaper and light or dark at once, and nothing else from the theme", async () => {
    tauri.app = true;
    useDraft.getState().edit((d) => { d.system = { appearance: { windows: "dark", apps: "light" } }; });
    await at("/system", "Windows look");
    fireEvent.click(screen.getByRole("button", { name: "Apply to my laptop" }));
    expect(await screen.findByText("Applied Midnight City to Windows. Your old look is saved, so you can put it back.")).toBeTruthy();
    expect(sent()).toEqual([{ picture: JPEG, fit: "cover", windows: "dark", apps: "light" }]);
  });

  it("on the website, saves a theme file the app opens with the same rules", async () => {
    const files: Blob[] = [];
    URL.createObjectURL = ((b: Blob) => { files.push(b); return "blob:test"; }) as never;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await at("/system", "Windows look");
    fireEvent.click(screen.getByRole("button", { name: "Apply to my laptop" }));
    expect(await screen.findByText(/^Saved midnight-city\.crackedui\. Open it on a Windows PC that has the CrackedUI app/)).toBeTruthy();
    expect(tauri.calls).toEqual([]);
    const { readBundle } = await import("./bundle");
    const r = await readBundle(new Uint8Array(await files[0].arrayBuffer()));
    expect(r.ok && r.theme.metadata.id).toBe("midnight-city");
    click.mockRestore();
  });
});

describe("Apply to this PC, the page an opened theme file lands on", () => {
  it("shows what will change, applies only on the button, then offers the old look back", async () => {
    const { helperFile } = await import("./apply-here");
    const t = structuredClone(templateById("midnight-city")); t.system = { appearance: { windows: "light", apps: "light" } }; t.schemaVersion = 7;
    const f = await helperFile(t);
    if ("say" in f) throw new Error(f.say);
    tauri.app = true; tauri.opened = ["midnight-city.crackedui", Array.from(new Uint8Array(await f.blob.arrayBuffer()))];
    await at("/apply", "Apply to this PC");
    const card = (await screen.findByText("Apply Midnight City")).closest("section, div")!.parentElement!;
    expect(within(card).getByText("Light")).toBeTruthy();
    expect(sent()).toEqual([]); // opening the file changes nothing
    fireEvent.click(screen.getByRole("button", { name: "Apply to this PC" }));
    expect(await screen.findByText(/^Applied Midnight City to Windows/)).toBeTruthy();
    expect(sent()).toEqual([{ picture: JPEG, fit: "cover", windows: "light", apps: "light" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Put my old look back" }));
    expect(await screen.findByText("Your old look is back.")).toBeTruthy();
    expect(tauri.calls.map(([c]) => c)).toContain("restore_look");
  });

  it("refuses a file that isn't a CrackedUI theme, and changes nothing", async () => {
    tauri.app = true; tauri.opened = ["evil.crackedui", Array.from(new TextEncoder().encode("MZ not a theme"))];
    await at("/apply", "Apply to this PC");
    expect(await screen.findByText("evil.crackedui can't be applied")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply to this PC" })).toBeNull();
    expect(sent()).toEqual([]);
  });
});
