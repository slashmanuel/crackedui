import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { checkTheme, TEMPLATES, THEME_KEYS, type Theme } from "./schema/theme";
import { inside, READS, SKIPS } from "./inside";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { useTrial } from "./trial";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const fx = (name: string) => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith(`/${name}.json`))![1]);
const shipped = [...TEMPLATES, ...Object.values(fixtures)];

beforeEach(() => {
  localStorage.setItem("crackedui.welcome", "done");
  useTrial.setState({ open: null });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("what's inside a theme", () => {
  it("accounts for every field a theme can have, so a new one can't slip past the summary", () => {
    expect([...READS, ...SKIPS].sort()).toEqual([...THEME_KEYS].sort());
  });

  it("matches every shipped template and fixture: its parts, its files and its pinned apps", () => {
    for (const t of shipped) {
      const s = inside(t);
      expect(s.parts[0]).toBe("Wallpaper");
      expect(s.parts.length + s.leavesAlone.length).toBe(15 + s.parts.filter((p) => ["Side rail", "Dashboard", "Screen frame", "Motion", "Island", "Window layout"].includes(p)).length);
      expect(s.files.reduce((n, f) => n + parseInt(f), 0)).toBe(t.assets.length);
      expect(s.pins).toBe(t.components.reduce((n, c) => n + ("pinned" in c.props ? c.props.pinned.length : 0), 0));
    }
    expect(inside(TEMPLATES[0])).toMatchObject({ parts: ["Wallpaper", "Dock", "Clock"], pins: 0, webSearch: false });
    expect(inside(fx("format-2-every-part"))).toMatchObject({ leavesAlone: ["Desktop", "Desktop shortcuts", "Widgets", "Notification panel", "Windows look"], files: ["1 picture (.jpg)", "2 cursors (.ani, .cur)", "1 sound (.wav)"] });
    expect(inside(fx("format-3-every-part"))).toMatchObject({ leavesAlone: ["Notification panel", "Windows look"], files: ["1 picture (.jpg)", "2 cursors (.ani, .cur)", "1 sound (.wav)", "1 icon (.png)"], opens: 2, links: 1 });
    expect(inside(fx("format-4-every-part"))).toMatchObject({ leavesAlone: ["Notification panel", "Windows look"] }); // formats 6 and 7 added these after the files
    expect(inside(fx("format-4-every-part")).parts).toEqual(expect.arrayContaining(["Side rail", "Dashboard", "Screen frame", "Motion"]));
    expect(inside(fx("no-components")).parts).toEqual(["Wallpaper"]);
    expect(inside(fx("with-pinned")).pins).toBe(2);
  });

  it("its promises hold: the app refuses code, web links and extra fields, and an import leaves pinned apps out", () => {
    const linked = fx("format-2-every-part"); linked.assets[1].file = "https://example.com/arrow.cur";
    expect(checkTheme(linked).ok).toBe(false);
    const scripted = { ...fx("literal-styles"), script: "alert(1)" };
    expect(checkTheme(scripted).ok).toBe(false);
    const css = fx("literal-styles"); (css.components[0].style as Record<string, unknown>).background = "url(https://example.com/x.png)";
    expect(checkTheme(css).ok).toBe(false);

    useLibrary.setState({ items: [] });
    const r = useLibrary.getState().importBytes(new TextEncoder().encode(JSON.stringify(fx("with-pinned"))), "pins.crackedui.json");
    expect(r.ok).toBe(true);
    expect(inside(useLibrary.getState().items[0].theme).pins).toBe(0);
  });

  it("names Windows' own look when a theme sets it, and counts its lock screen picture as used", () => {
    const t = structuredClone(TEMPLATES[0]), pic = { ...t.assets[0], id: "lock", sha256: "b".repeat(64) };
    t.assets.push(pic);
    expect(inside(t)).toMatchObject({ unused: 1 });
    t.system = { lockScreen: "lock", appearance: { windows: "dark", apps: "dark" } };
    expect(inside(t)).toMatchObject({ parts: ["Wallpaper", "Dock", "Clock", "Windows look"], files: ["2 pictures (.jpg)"], unused: 0 });
    expect(inside(t).leavesAlone).not.toContain("Windows look");
  });

  it("counts only the files a theme uses, so Files never contradicts Leaves alone", () => {
    const t = fx("format-2-every-part"); delete t.sounds;
    expect(checkTheme(t).ok).toBe(true); // listing a file you don't use is allowed
    expect(inside(t)).toMatchObject({ files: ["1 picture (.jpg)", "2 cursors (.ani, .cur)"], unused: 1 });
    expect(inside(t).leavesAlone).toContain("Sounds");
  });

  it("says when a launcher can search the web", () => {
    const t = fx("format-2-every-part");
    const l = t.components.find((c) => c.type === "launcher")!; if (l.type === "launcher") l.props.webSearch = true;
    expect(inside(t).webSearch).toBe(true);
  });
});

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

describe("previewing templates with the keyboard", () => {
  it("arrow keys change only the preview; Enter tries the template for 15 seconds", async () => {
    await open("/dashboard");
    const group = await screen.findByRole("radiogroup", { name: "Start from a template" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.filter((r) => (r as HTMLInputElement).checked)).toHaveLength(0); // a first visit: the app starts on Midnight City, but nothing is picked yet
    const now = radios.find((r) => (r as HTMLInputElement).value === "midnight-city")!, i = radios.indexOf(now), next = TEMPLATES[(i + 1) % TEMPLATES.length];
    now.focus();
    fireEvent.keyDown(now, { key: "ArrowRight" });
    expect(document.activeElement).toBe(radios[(i + 1) % radios.length]);
    expect(useDraft.getState().baseId).toBe("midnight-city"); // nothing switched
    expect(screen.getByRole("heading", { level: 2, name: next.metadata.name })).toBeTruthy();
    expect(screen.getByText("A preview. You're still on Midnight City.")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "What's inside" })).getByText("Wallpaper, Dock, Clock")).toBeTruthy();

    const hero = () => document.getElementById("theme-h")!.closest("section")!;
    expect(within(hero()).queryByRole("link", { name: "Quick edit" })).toBeNull(); // nothing that would act on a theme you aren't looking at
    expect(screen.getByText(/^Previewing at the top of the page/)).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(screen.getByRole("heading", { level: 2, name: TEMPLATES[TEMPLATES.length - 1].metadata.name })).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(screen.getByRole("heading", { level: 2, name: TEMPLATES[0].metadata.name })).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.getByRole("heading", { level: 2, name: "Midnight City" })).toBeTruthy();
    expect(within(hero()).getByRole("link", { name: "Quick edit" })).toBeTruthy();
    radios[(i + 1) % radios.length].focus();

    fireEvent.keyDown(document.activeElement!, { key: "Enter" }); // focus stayed on the next template
    expect(screen.getByRole("dialog", { name: `Trying ${next.metadata.name}` })).toBeTruthy();
    expect(useDraft.getState().baseId).toBe(next.metadata.id);

    // going back returns focus to the template, but doesn't leave the rejected one on show
    useTrial.setState((s) => (s.open?.mode === "trial" ? { open: { ...s.open, startedAt: s.open.startedAt - 1000 } } : {}));
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(document.activeElement).toBe(radios[(i + 1) % radios.length]);
    expect(screen.getByRole("heading", { level: 2, name: "Midnight City" })).toBeTruthy();
  });

  it("a saved theme shows what's inside it in the library", async () => {
    useLibrary.setState({ items: [] });
    useLibrary.getState().importBytes(new TextEncoder().encode(JSON.stringify(fx("format-3-every-part"))), "every.crackedui.json");
    // shortcuts that open something arrive switched off; one to a page of the app stays on
    expect(useLibrary.getState().items[0].theme.shortcuts!.map((c) => c.enabled)).toEqual([false, false, false, true]);
    const name = useLibrary.getState().items[0].theme.metadata.name;
    await open("/themes");
    const btn = await screen.findByRole("button", { name: `What's inside ${name}` });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(btn);
    const box = screen.getByRole("region", { name: "What's inside" });
    expect(within(box).getByText(/2 cursors \(\.ani, \.cur\)/)).toBeTruthy();
    expect(within(box).getByText(/No pinned apps\. Importing a theme file always leaves pinned apps out/)).toBeTruthy();
    expect(inside(useLibrary.getState().items[0].theme).leavesAlone).toEqual(["Notification panel", "Windows look"]); // a format 3 file has neither format 6's panel nor format 7's Windows look
    expect(within(box).getByText(/^3 desktop shortcuts: 2 to programs or folders on this computer and 1 to web pages\. Importing a theme file brings them in switched off\./)).toBeTruthy();
  });
});
