import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

// the Rust side, faked: which commands the pages call, and with what
const tauri = vi.hoisted(() => ({ app: false, calls: [] as [string, unknown, unknown][], opened: null as [string, number[]] | null, refuse: "", saved: false, fail: {} as Record<string, string>, onOpened: null as null | (() => void) }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async (_: string, cb: () => void) => { tauri.onOpened = cb; return () => {}; }) }));
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.app,
  invoke: vi.fn(async (cmd: string, args?: unknown, opts?: unknown) => {
    tauri.calls.push([cmd, args, opts]);
    if (tauri.fail[cmd]) throw tauri.fail[cmd];
    if (cmd === "opened_theme") { if (tauri.refuse) throw tauri.refuse; return tauri.opened?.[0] ?? null; }
    if (cmd === "opened_theme_bytes") return new Uint8Array(tauri.opened![1]).buffer;
    if (cmd === "has_old_look") return tauri.saved;
    if (cmd === "apply_look") { tauri.saved = true; return null; }
    if (cmd === "restore_look") { tauri.saved = false; return null; }
    if (cmd === "work_area") return { w: 1280, h: 672 };
    return null;
  }),
}));

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never;
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3];
beforeEach(() => {
  Object.assign(tauri, { app: false, calls: [], opened: null, refuse: "", saved: false, fail: {}, onOpened: null });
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
// the picture travels as raw bytes, the choices as headers
const sent = () => tauri.calls.filter(([c]) => c === "apply_look").map(([, a, o]) => ({ picture: Array.from(a as Uint8Array), ...(o as { headers: object }).headers }));

describe("Apply to my PC, applying", () => {
  it("in the app, applies the wallpaper, light or dark, the accent and the lock screen at once, and nothing else", async () => {
    tauri.app = true;
    useDraft.getState().edit((d) => { d.system = { appearance: { windows: "dark", apps: "light" }, accent: "#0A7CFF", lockScreen: d.displays[0].wallpaper.asset }; });
    await at("/apply", "Apply to my PC");
    fireEvent.click(await screen.findByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText("Applied Midnight City to Windows. Your old look is saved, so you can put it back. If the accent hasn't changed everywhere, sign out and back in.")).toBeTruthy();
    expect(sent()).toEqual([{ picture: JPEG, "x-fit": "cover", "x-windows": "dark", "x-apps": "light", "x-accent": "#0a7cff" }]);
    expect(tauri.calls.filter(([c]) => c === "apply_lock").map(([, a]) => Array.from(a as Uint8Array))).toEqual([JPEG]);
  });

  it("in the app, a lock screen Windows refuses says what did change, and still offers the old look back", async () => {
    tauri.app = true; tauri.fail = { apply_lock: "Windows said no" };
    useDraft.getState().edit((d) => { d.system = { lockScreen: d.displays[0].wallpaper.asset }; });
    await at("/apply", "Apply to my PC");
    fireEvent.click(await screen.findByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText("Applied the wallpaper, light or dark and accent of Midnight City. The lock screen didn't change: Windows said no. Your old look is saved, so you can put it back.")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Put my old look back" })).toBeTruthy();
    expect(tauri.calls.map(([c]) => c)).toContain("show_dock"); // the new dock still goes up, so the last theme's can't stay
  });

  it("the Windows look page leads to it, under the same name", async () => {
    await at("/system", "Windows look");
    const row = document.querySelector<HTMLElement>('[data-row="Apply to my PC"]')!;
    expect(within(row).getByRole("link", { name: "Apply to my PC" }).getAttribute("href")).toMatch(/apply$/);
    expect(screen.queryByRole("button", { name: "Apply to my laptop" })).toBeNull();
  });
});

describe("the accent", () => {
  it("sends a linked accent as the colour it links to, and nothing when the link is broken", async () => {
    const { accentOf } = await import("./apply-here");
    const t = structuredClone(templateById("midnight-city"));
    t.system = { accent: "{color.accent}" };
    expect(accentOf(t)).toBe(String(t.designTokens.color.accent).toLowerCase());
    expect(accentOf(t)).toMatch(/^#[0-9a-f]{6}$/);
    t.system = { accent: "{color.gone}" };
    expect(accentOf(t)).toBeNull();
    t.system = {};
    expect(accentOf(t)).toBeNull();
  });
});

describe("Apply to my PC, its own page", () => {
  it("every page header leads to it, and on the website it saves the Windows theme file and ticks off the first step", async () => {
    const files: Blob[] = [];
    URL.createObjectURL = ((b: Blob) => { files.push(b); return "blob:test"; }) as never;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    useDraft.getState().edit((d) => { d.system = { accent: "#0A7CFF", lockScreen: d.displays[0].wallpaper.asset }; });
    await at("/widgets", "Widgets");
    expect(within(screen.getByRole("heading", { level: 1 }).closest("header")!).getByRole("link", { name: "Apply to my PC" }).getAttribute("href")).toMatch(/apply$/);
    cleanup();
    await at("/apply", "Apply to my PC");
    expect(within(screen.getByRole("heading", { level: 1 }).closest("header")!).queryByRole("link", { name: "Apply to my PC" })).toBeNull(); // not on its own page
    expect(screen.getByText("#0a7cff")).toBeTruthy();
    expect(screen.getByText("Needs the CrackedUI app, so it stays as it is")).toBeTruthy(); // a Windows theme file has no lock screen
    const steps = within(screen.getByRole("list", { name: "How it reaches Windows" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["1Download the theme file", "2Open it from your downloads", "3Windows switches to your theme"]);
    fireEvent.click(screen.getByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText("Downloading midnight-city.deskthemepack. Open it from your downloads and Windows switches to this theme.")).toBeTruthy();
    expect(steps[0].textContent).toBe("Download the theme file (done)");
    (await import("./theme-state")).useDraft.getState().edit((d) => { d.metadata.name = "Changed"; }); // the store the page reads, after resetModules
    await waitFor(() => expect(within(screen.getByRole("list", { name: "How it reaches Windows" })).getAllByRole("listitem")[0].textContent).toBe("1Download the theme file")); // a changed theme hasn't been downloaded yet
    expect(new TextDecoder().decode(new Uint8Array(await files[0].arrayBuffer()).slice(0, 4))).toBe("MSCF");
    expect(tauri.calls).toEqual([]);
    click.mockRestore();
  });
});

describe("Apply on a Mac", () => {
  it("picks the Mac accent nearest the theme's, or Graphite for a grey", async () => {
    const { macAccent } = await import("./apply-here");
    expect(macAccent("#cba6f7")).toBe("Purple"); // Catppuccin's lavender
    expect(macAccent("#0a7cff")).toBe("Blue");
    expect(macAccent("#5fe3cf")).toBe("Blue"); // teal sits nearer the Mac's blue than its green
    expect(macAccent("#3cb043")).toBe("Green");
    expect(macAccent("#ff8a00")).toBe("Orange");
    expect(macAccent("#777777")).toBe("Graphite");
    expect(macAccent("#f5f5ff")).toBe("Graphite"); // a tinted white still reads as grey
  });

  it("shows what changes, downloads the wallpaper, and says where to set light or dark and the accent", async () => {
    (await import("./computer")).useComputer.getState().set("mac");
    (await import("./theme-state")).useDraft.getState().edit((d) => { d.system = { appearance: { windows: "dark", apps: "dark" }, accent: "#cba6f7" }; d.schemaVersion = 7; });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await at("/apply", "Apply to my Mac");
    expect(screen.getByText("Purple, the nearest of the Mac's eight")).toBeTruthy();
    expect(screen.getByText("Open Appearance and choose Dark and pick the Purple accent")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apply to my Mac" }));
    await waitFor(() => expect(screen.getAllByRole("status").map((x) => x.textContent).join("|")).toMatch(/Downloading midnight-city-wallpaper\.jpg/));
    expect(click).toHaveBeenCalledOnce();
    expect(tauri.calls).toEqual([]); // nothing native on a Mac yet
    expect(screen.getByText(/set it to Fill Screen$/)).toBeTruthy();
    expect(document.title).toBe("Apply to my Mac · CrackedUI");
    click.mockRestore();
    (await import("./computer")).useComputer.getState().set("windows");
  });

  it("says when the pictures are still loading, and when the wallpaper isn't here, instead of downloading", async () => {
    (await import("./computer")).useComputer.getState().set("mac");
    const pics = (await import("./pictures")).usePictures, was = pics.getState();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await at("/apply", "Apply to my Mac");
    const status = () => screen.getAllByRole("status").map((x) => x.textContent).join("|");
    pics.setState({ ready: false });
    fireEvent.click(screen.getByRole("button", { name: "Apply to my Mac" }));
    await waitFor(() => expect(status()).toMatch(/still loading/));
    pics.setState({ ready: true, urls: {} });
    (await import("./theme-state")).useDraft.getState().edit((d) => { d.assets.find((x) => x.id === d.displays[0].wallpaper.asset)!.sha256 = "0".repeat(64); }); // a picture of their own that isn't here
    await waitFor(() => expect(status()).not.toMatch(/still loading/)); // a changed theme starts over
    fireEvent.click(screen.getByRole("button", { name: "Apply to my Mac" }));
    await waitFor(() => expect(status()).toMatch(/isn't on this computer/));
    expect(click).not.toHaveBeenCalled();
    pics.setState(was); click.mockRestore();
    (await import("./computer")).useComputer.getState().set("windows");
  });

  it("names the page for a Mac in every header, and keeps the Windows apply inside the app", async () => {
    (await import("./computer")).useComputer.getState().set("mac");
    await at("/dashboard", "Dashboard");
    expect(screen.getAllByRole("link", { name: "Apply to my Mac" }).length).toBeGreaterThanOrEqual(2); // sidebar and header
    cleanup();
    tauri.app = true;
    await at("/apply", "Apply to my PC"); // the app runs on Windows, so picking Mac only changes the preview
    expect(screen.queryByRole("button", { name: "Apply to my Mac" })).toBeNull();
    (await import("./computer")).useComputer.getState().set("windows");
  });
});

describe("Apply to my PC, the dock", () => {
  const pin = { name: "Notes", path: "C:\\Windows\\notepad.exe" };
  const dockCalls = () => tauri.calls.filter(([c]) => c === "show_dock").map(([, a]) => a as { list: string[]; place: { x: number; y: number; w: number; h: number } });

  it("in the app, puts your dock on screen with your pinned apps, and the old look takes it away", async () => {
    tauri.app = true;
    (await import("./theme-state")).useDraft.getState().edit((d) => { const k = d.components.find((c) => c.type === "dock"); if (k?.type === "dock") k.props.pinned = [pin]; });
    await at("/apply", "Apply to my PC");
    expect(await screen.findByText(/^On top of your windows, opens 1 app/)).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText(/^Applied Midnight City to Windows/)).toBeTruthy();
    const [shown] = dockCalls();
    expect(shown.list).toEqual([pin.path]);
    expect(shown.place.w).toBeGreaterThan(0);
    expect(shown.place.y + shown.place.h).toBeLessThanOrEqual(672); // inside the work area
    expect(JSON.parse(localStorage.getItem("crackedui.dock")!).metadata.name).toBe("Midnight City");
    fireEvent.click(await screen.findByRole("button", { name: "Put my old look back" }));
    expect(await screen.findByText("Your old look is back.")).toBeTruthy();
    expect(tauri.calls.map(([c]) => c)).toContain("hide_dock");
    expect(localStorage.getItem("crackedui.dock")).toBeNull();
  });

  it("a dock Windows won't show says so, and the rest of the apply still counts", async () => {
    tauri.app = true; tauri.fail = { show_dock: "no screen found" };
    await at("/apply", "Apply to my PC");
    fireEvent.click(await screen.findByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText("Applied Midnight City to Windows. Your old look is saved, so you can put it back. The dock didn't show: no screen found.")).toBeTruthy();
  });

  it("a theme file someone else made brings its dock but none of its apps", async () => {
    const { helperFile } = await import("./apply-here");
    const t = structuredClone(templateById("midnight-city"));
    const k = t.components.find((c) => c.type === "dock"); if (k?.type === "dock") k.props.pinned = [pin];
    const f = await helperFile(t);
    if ("say" in f) throw new Error(f.say);
    tauri.app = true; tauri.opened = ["midnight-city.crackedui", Array.from(new Uint8Array(await f.blob.arrayBuffer()))];
    await at("/apply", "Apply to my PC");
    expect(await screen.findByText(/^On top of your windows, without the file's pinned apps/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText(/^Applied Midnight City to Windows/)).toBeTruthy();
    expect(dockCalls().map((c) => c.list)).toEqual([[]]);
    expect(JSON.stringify(localStorage.getItem("crackedui.dock"))).not.toContain("notepad");
  });

  it("in the app, the launcher row says which key it takes from other apps", async () => {
    tauri.app = true;
    const every = (await import("../resources/theme-fixtures/valid/format-7-every-part.json")).default;
    const { ThemeSchema } = await import("./schema/theme");
    (await import("./theme-state")).useDraft.getState().edit((d) => { Object.assign(d, ThemeSchema.parse(structuredClone(every))); });
    await at("/apply", "Apply to my PC");
    expect(await screen.findByText("Alt + Space finds the apps in your Start menu. While CrackedUI is open, it stops opening a window's menu")).toBeTruthy();
  });

  it("on the website, the dock needs the app", async () => {
    await at("/apply", "Apply to my PC");
    expect(screen.getAllByText("Needs the CrackedUI app")).toHaveLength(4); // the dock, island, clock and widgets, launcher
  });
});

describe("Apply to my PC, where an opened theme file lands", () => {
  it("shows what will change, applies only on the button, then offers the old look back", async () => {
    const { helperFile } = await import("./apply-here");
    const t = structuredClone(templateById("midnight-city")); t.system = { appearance: { windows: "light", apps: "light" } }; t.schemaVersion = 7;
    const f = await helperFile(t);
    if ("say" in f) throw new Error(f.say);
    tauri.app = true; tauri.opened = ["midnight-city.crackedui", Array.from(new Uint8Array(await f.blob.arrayBuffer()))];
    await at("/apply", "Apply to my PC");
    const card = (await screen.findByRole("heading", { name: "Midnight City" })).closest("section")!;
    expect(within(card).getByText(/From midnight-city.crackedui, the file you opened/)).toBeTruthy();
    expect(within(card).getByText("Light")).toBeTruthy();
    expect(sent()).toEqual([]); // opening the file changes nothing
    fireEvent.click(screen.getByRole("button", { name: "Apply to my PC" }));
    expect(await screen.findByText(/^Applied Midnight City to Windows/)).toBeTruthy();
    expect(sent()).toEqual([{ picture: JPEG, "x-fit": "cover", "x-windows": "light", "x-apps": "light", "x-accent": "" }]);
    expect(tauri.calls.map(([c]) => c)).not.toContain("apply_lock"); // a theme that leaves the lock screen alone
    fireEvent.click(await screen.findByRole("button", { name: "Put my old look back" }));
    expect(await screen.findByText("Your old look is back.")).toBeTruthy();
    expect(tauri.calls.map(([c]) => c)).toContain("restore_look");
  });

  it("an opened file can be set aside, so the header button applies the theme you're editing", async () => {
    const { helperFile } = await import("./apply-here");
    const f = await helperFile(structuredClone(templateById("cloud-nine")));
    if ("say" in f) throw new Error(f.say);
    tauri.app = true; tauri.opened = ["cloud-nine.crackedui", Array.from(new Uint8Array(await f.blob.arrayBuffer()))];
    await at("/apply", "Apply to my PC");
    expect(await screen.findByRole("heading", { name: "Cloud Nine" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apply the theme I'm editing instead" }));
    expect(await screen.findByRole("heading", { name: "Midnight City" })).toBeTruthy();
    cleanup();
    await at("/apply", "Apply to my PC");
    expect(await screen.findByRole("heading", { name: "Midnight City" })).toBeTruthy(); // stays set aside on the way back
  });

  it("refuses a file that isn't a CrackedUI theme, and changes nothing", async () => {
    tauri.app = true; tauri.opened = ["evil.crackedui", Array.from(new TextEncoder().encode("MZ not a theme"))];
    await at("/apply", "Apply to my PC");
    expect(await screen.findByText("evil.crackedui can't be applied")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply to my PC" })).toBeNull();
    expect(sent()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Apply the theme I'm editing" }));
    expect(await screen.findByRole("heading", { name: "Midnight City" })).toBeTruthy();
  });

  it("says why when the app refuses to read the file, instead of showing nothing", async () => {
    tauri.app = true; tauri.refuse = "the theme file is too big to be a CrackedUI theme";
    await at("/apply", "Apply to my PC");
    expect(await screen.findByText("The theme file can't be applied")).toBeTruthy();
    expect(screen.getByText(/couldn't be opened: the theme file is too big to be a CrackedUI theme/)).toBeTruthy();
  });

  it("a second theme file opened while the app runs comes to this page and replaces the first", async () => {
    const { helperFile, goIfOpened } = await import("./apply-here");
    const file = async (id: string) => { const f = await helperFile(structuredClone(templateById(id))); if ("say" in f) throw new Error(f.say); return Array.from(new Uint8Array(await f.blob.arrayBuffer())); };
    tauri.app = true; tauri.opened = ["midnight-city.crackedui", await file("midnight-city")];
    await goIfOpened();
    expect(location.hash).toBe("#/apply");
    await at("/apply", "Apply to my PC");
    expect(await screen.findByRole("heading", { name: "Midnight City" })).toBeTruthy();
    tauri.opened = ["cloud-nine.crackedui", await file("cloud-nine")];
    tauri.onOpened!();
    expect(await screen.findByRole("heading", { name: "Cloud Nine" })).toBeTruthy();
  });
});

describe("Apply to my PC, matching Windows to the theme", () => {
  it("offers the theme's own accent and light or dark when the theme leaves Windows' alone, and links the accent", async () => {
    await at("/apply", "Apply to my PC");
    const live = (await import("./theme-state")).useDraft; // the page's own copy: modules are reset before each test
    fireEvent.click(await screen.findByRole("button", { name: "Use my theme's accent" }));
    expect(live.getState().draft.system?.accent).toBe("{color.accent}"); // a later accent change carries over
    fireEvent.click(screen.getByRole("button", { name: "Use dark, like my theme" })); // Midnight City is a dark theme
    expect(live.getState().draft.system?.appearance).toEqual({ windows: "dark", apps: "dark" });
    expect(screen.queryByRole("button", { name: /like my theme|my theme's accent/ })).toBeNull(); // set now, so the offers go
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Apply to my PC" }))); // focus moves on, not lost
    const { checkTheme } = await import("./schema/theme");
    expect(checkTheme(live.getState().draft).ok).toBe(true);
  });

  it("offers the same on the Mac page, where Quick edit's accent was read the same way", async () => {
    localStorage.setItem("crackedui.computer", "mac");
    await at("/apply", "Apply to my Mac");
    const live = (await import("./theme-state")).useDraft;
    fireEvent.click(await screen.findByRole("button", { name: "Use my theme's accent" }));
    fireEvent.click(screen.getByRole("button", { name: "Use dark, like my theme" }));
    expect(live.getState().draft.system).toMatchObject({ accent: "{color.accent}", appearance: { windows: "dark", apps: "dark" } });
    expect(screen.getByText("What changes on your Mac:").nextElementSibling?.textContent).toContain("Dark");
  });
});
