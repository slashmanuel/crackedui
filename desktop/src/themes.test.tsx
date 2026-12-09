import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { checkTheme } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import noComponents from "../resources/theme-fixtures/valid/no-components.json?raw";
import { cleanName, freeId, loadLibrary, useLibrary } from "./library";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.clear();
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
  useLibrary.setState({ items: [] });
});
afterEach(cleanup);
const L = () => useLibrary.getState();
const bytes = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));

describe("theme library", () => {
  it("saves a new theme under a free id, then saves versions of it", () => {
    const r = L().save(templateById("midnight-city"), "midnight-city", "  Study Night ");
    expect(r).toMatchObject({ ok: true, id: "study-night" });
    const saved = L().items[0].theme;
    expect(saved.metadata).toMatchObject({ id: "study-night", name: "Study Night", version: "1.0.0" });
    const edited = structuredClone(saved); edited.designTokens.color.accent = "#ff0000";
    expect(L().save(edited, "midnight-city")).toMatchObject({ ok: true, say: "Saved Study Night, version 1.0.1." });
    expect(L().items).toHaveLength(1);
    expect(L().items[0].versions[0].theme.designTokens.color.accent).toBe(saved.designTokens.color.accent);
    expect(L().save(L().items[0].theme, "midnight-city").say).toBe("Already saved.");
    expect(checkTheme(L().items[0].theme)).toMatchObject({ ok: true });
  });

  it("never takes a template's id or a used one", () => {
    expect(freeId("Midnight City", [])).toBe("midnight-city-2");
    expect(freeId("Study", ["study"])).toBe("study-2");
    expect(freeId("!!!", [])).toBe("theme");
    expect(freeId("Café Notte 2026", [])).toBe("cafe-notte-2026"); // accents dropped, digits kept
    expect(cleanName(" a\u0007b ")).toBe("ab");
  });

  it("reads its storage back through the same checks, dropping anything broken", () => {
    L().save(templateById("arena"), "arena", "Keep me");
    const raw = JSON.parse(localStorage.getItem("theme-library")!);
    raw.push({ id: "bad", baseId: "arena", savedAt: 1, theme: { format: "nope" }, versions: [] });
    localStorage.setItem("theme-library", JSON.stringify(raw));
    expect(loadLibrary().map((s) => s.id)).toEqual(["keep-me"]);
  });

  it("imports a file like a stranger's: checked, pins left out, ids kept apart", () => {
    const t = structuredClone(templateById("arena"));
    const dock = t.components.find((c) => c.type === "dock")!;
    if (dock.type === "dock") dock.props.pinned = [{ name: "Notepad", path: String.raw`C:\Windows\notepad.exe` }];
    const r = L().importBytes(bytes(t), "arena.crackedui.json");
    expect(r).toMatchObject({ ok: true, say: expect.stringMatching(/1 pinned app was left out/) });
    expect(L().items[0].id).toBe("arena-2"); // the template keeps its own id
    const d = L().items[0].theme.components.find((c) => c.type === "dock")!;
    expect(d.type === "dock" && d.props.pinned).toEqual([]);
    expect(L().importBytes(bytes({ format: "nope" }), "x.json")).toMatchObject({ ok: false });
    expect(L().importBytes(new TextEncoder().encode("{"), "broken.json").say).toBe("broken.json wasn't added. Its text isn't laid out the way a theme is. It may be cut off or damaged. Nothing in it was run.");
    expect(L().items).toHaveLength(1);
  });

  it("deletes with a way back to the same place", () => {
    L().save(templateById("arena"), "arena", "One"); L().save(templateById("arena"), "arena", "Two");
    const r = L().remove("one")!;
    expect(L().items.map((s) => s.id)).toEqual(["two"]);
    L().putBack(r);
    expect(L().items.map((s) => s.id)).toEqual(["two", "one"]);
  });
});

describe("the Themes page", () => {
  it("saves the working theme, opens another, and deletes with Undo", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Themes" });
    // empty: one panel that shows the real working theme as not saved yet, with Save as the main action
    expect(screen.getByRole("heading", { level: 2, name: "Start your library" })).toBeTruthy();
    expect(screen.getByText("Not saved yet")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Open / })).toBeNull(); // no cards, made-up or otherwise
    expect(screen.getByRole("button", { name: /Save to library/ }).className).toContain("btn-primary");

    fireEvent.click(screen.getByRole("button", { name: /Save to library/ }));
    fireEvent.change(screen.getByLabelText("Name for this theme"), { target: { value: "Night shift" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(useDraft.getState().draft.metadata.id).toBe("night-shift"); // the draft is now that saved theme
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2, name: "Your library" })); // the panel that had focus is gone
    expect(screen.getByText("Working on it")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Saved/ }).getAttribute("aria-disabled")).toBe("true");

    act(() => { useDraft.getState().pick("arena"); });
    fireEvent.click(screen.getByRole("button", { name: "Open Night shift" }));
    expect(useDraft.getState().draft.metadata.id).toBe("night-shift");
    act(() => { useDraft.getState().back(); });
    expect(useDraft.getState().baseId).toBe("arena"); // opening was one undo step

    fireEvent.click(screen.getByRole("button", { name: "Remove Night shift" }));
    expect(screen.getByRole("heading", { level: 2, name: "Start your library" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("heading", { level: 3, name: "Night shift" })).toBeTruthy();
  });
});

describe("the review's findings", () => {

  it("imports a valid theme with no dock, adds one, and the page still renders", async () => {
    const r = L().importBytes(new TextEncoder().encode(noComponents), "no-components.json");
    expect(r).toMatchObject({ ok: true, say: expect.stringMatching(/had no dock/) });
    expect(checkTheme(L().items[0].theme)).toMatchObject({ ok: true });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: `Open ${L().items[0].theme.metadata.name}` }));
    expect(useDraft.getState().draft.components.some((c) => c.type === "dock")).toBe(true);
  });

  it("keeps ids and names inside the file rules, whatever the name", () => {
    const long = "a".repeat(33) + " word";
    expect(freeId(long, [])).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(L().save(templateById("arena"), "arena", long)).toMatchObject({ ok: true });
    expect(L().duplicate(L().items[0].id)).toMatchObject({ ok: true });
    expect(cleanName("x".repeat(38) + "\u{1F600}\u{1F600}")).toHaveLength(40); // whole emoji only
    expect(cleanName("ok\uD800")).toBe("ok");
    L().items.forEach((s) => expect(checkTheme(s.theme)).toMatchObject({ ok: true }));
  });

  it("counts a huge version number up instead of breaking it", () => {
    const t = structuredClone(templateById("arena")); t.metadata.version = "1.0.1000000000000000000000";
    L().importBytes(bytes(t), "big.json");
    const id = L().items[0].id;
    const d = structuredClone(L().items[0].theme); d.designTokens.color.accent = "#123456";
    expect(L().save(d, "arena")).toMatchObject({ ok: true });
    expect(L().items.find((s) => s.id === id)!.theme.metadata.version).toBe("1.0.1000000000000000000001");
  });

  it("never gives an import the id of the theme being worked on", () => {
    useDraft.setState({ draft: { ...templateById("arena"), metadata: { ...templateById("arena").metadata, id: "night-shift" } } });
    const t = structuredClone(templateById("arena")); t.metadata.id = "night-shift";
    L().importBytes(bytes(t), "n.json");
    expect(L().items[0].id).toBe("arena-2");
  });

  it("renames once, Escape cancels, and undo keeps the new name", async () => {
    L().save(templateById("midnight-city"), "midnight-city", "Alpha");
    useDraft.setState({ draft: L().items[0].theme });
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#abcdef"; });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Rename Alpha" }));
    fireEvent.change(screen.getByLabelText("New name for Alpha"), { target: { value: "Nope" } });
    fireEvent.keyDown(screen.getByLabelText("New name for Alpha"), { key: "Escape" });
    expect(L().items[0].theme.metadata.name).toBe("Alpha");
    fireEvent.click(screen.getByRole("button", { name: "Rename Alpha" }));
    fireEvent.change(screen.getByLabelText("New name for Alpha"), { target: { value: "Beta" } });
    fireEvent.keyDown(screen.getByLabelText("New name for Alpha"), { key: "Enter" });
    expect(L().items[0].theme.metadata.name).toBe("Beta");
    act(() => { useDraft.getState().back(); });
    expect(useDraft.getState().draft.metadata.name).toBe("Beta");
  });
});

describe("made for a Mac too", () => {
  it("marks the working theme for a Mac as format 5, says so on its card, and undoes in one step", async () => {
    L().save(templateById("midnight-city"), "midnight-city", "Mine");
    useDraft.setState({ draft: structuredClone(L().items[0].theme) });
    const { ThemesPage } = await import("./themes");
    const { MemoryRouter } = await import("react-router");
    render(<MemoryRouter><ThemesPage /></MemoryRouter>);
    expect(screen.getByText(/Made for Windows\./)).toBeTruthy(); // the saved card
    const box = screen.getByRole("checkbox", { name: "Made for a Mac too" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    const d = useDraft.getState().draft;
    expect(d.compatibility.platforms).toEqual(["windows", "macos"]);
    expect(d.schemaVersion).toBe(5);
    expect(checkTheme(d).ok).toBe(true);
    expect(box.checked).toBe(true);
    act(() => { L().save(useDraft.getState().draft, "midnight-city"); });
    expect(screen.getByText(/Made for Windows and Mac\./)).toBeTruthy();
    fireEvent.click(box);
    expect(useDraft.getState().draft.compatibility.platforms).toEqual(["windows"]);
    expect(useDraft.getState().draft.schemaVersion).toBeLessThan(5); // back to the version it needs
    act(() => { useDraft.getState().back(); });
    expect(useDraft.getState().draft.compatibility.platforms).toEqual(["windows", "macos"]);
  });
});
