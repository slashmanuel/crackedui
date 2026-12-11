import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme, settleVersion, type Theme } from "./schema/theme";
import { assign, useFiles, type Kept } from "./files";
import { useLibrary } from "./library";
import { DesktopLayer, freeCell, rowsFit } from "./desktop-draw";
import { importBundle, writeZip } from "./bundle";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
}
const draft = () => useDraft.getState().draft;
/** A PNG header the checks read: signature and IHDR with this width and height. */
function png(w: number, h: number, seed: number) {
  const b = new Uint8Array(64).fill(seed);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 0);
  const v = new DataView(b.buffer); v.setUint32(16, w); v.setUint32(20, h);
  return b;
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
const add = () => fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));

describe("Desktop page", () => {
  it("turning the grid on makes a format 3 theme; turning it off makes it format 1 again", async () => {
    await open("/desktop");
    fireEvent.click(screen.getByRole("switch", { name: "Show the desktop grid" }));
    expect(draft().desktop).toMatchObject({ corner: "top-left", iconSize: 48, label: "#ffffff" });
    expect(draft().schemaVersion).toBe(3);
    fireEvent.change(screen.getByLabelText("Icon size"), { target: { value: "64" } });
    fireEvent.change(screen.getByLabelText("Corner the shortcuts start from"), { target: { value: "bottom-right" } });
    expect(draft().desktop).toMatchObject({ iconSize: 64, corner: "bottom-right" });
    expect(checkTheme(draft()).ok).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: "Show the desktop grid" }));
    expect(draft().desktop).toBeUndefined();
    expect(draft().schemaVersion).toBe(1);
  });
});

describe("Desktop shortcuts page", () => {
  it("adds shortcuts you make switched on, down the first column, and refuses a folder that would run a script", async () => {
    await open("/shortcuts");
    type("Name", "Notes"); type("Where it goes", "C:\\Windows\\notepad.exe");
    fireEvent.change(screen.getByLabelText("Hotkey"), { target: { value: "ctrl+alt+shift+1" } });
    add();
    expect(await screen.findByText("Added Notes to the desktop.")).toBeTruthy();
    expect(draft().shortcuts).toEqual([expect.objectContaining({ label: "Notes", target: { kind: "app", value: "C:\\Windows\\notepad.exe" }, hotkey: "ctrl+alt+shift+1", col: 0, row: 0, enabled: true })]);
    expect(draft().desktop).toBeTruthy(); // the first shortcut turns the grid on, so it shows
    // a hotkey in use isn't offered again
    expect(within(screen.getByLabelText("Hotkey")).queryByRole("option", { name: "Ctrl+Alt+Shift+1" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Opens"), { target: { value: "folder" } });
    type("Name", "Run me"); type("Where it goes", "C:\\Users\\Public\\run.bat");
    add();
    expect(screen.getByText("Where it goes should be a folder, not a file Windows would run.")).toBeTruthy();
    expect(draft().shortcuts).toHaveLength(1);

    fireEvent.change(screen.getByLabelText("Opens"), { target: { value: "link" } });
    type("Where it goes", "https://example.com/course");
    add();
    expect(draft().shortcuts![1]).toMatchObject({ target: { kind: "link", value: "https://example.com/course" }, col: 0, row: 1 });
    expect(checkTheme(draft()).ok).toBe(true);
    expect(draft().schemaVersion).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: "Remove Notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Run me" }));
    expect(draft().shortcuts).toBeUndefined();
  });

  it("an icon over 256 px is refused; a small one is used, and leaves the theme with its shortcut", async () => {
    await open("/shortcuts");
    fireEvent.change(screen.getByLabelText("Icon files to add"), { target: { files: [new File([png(300, 300, 1)], "huge.png")] } });
    expect(await screen.findByText(/huge\.png is 300 × 300 pixels\. Icons can be up to 256 × 256\./)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Icon files to add"), { target: { files: [new File([png(64, 64, 2)], "Folder art.png")] } });
    await waitFor(() => expect((screen.getByLabelText("Icon") as HTMLSelectElement).selectedOptions[0].text).toBe("Folder art"));
    fireEvent.change(screen.getByLabelText("Opens"), { target: { value: "page" } });
    type("Name", "Themes");
    add();
    const icon = draft().assets.find((a) => a.kind === "icon")!;
    expect(icon.file).toMatch(/^ico-[0-9a-f]{12}\.png$/);
    expect(draft().shortcuts![0].icon).toBe(icon.id);
    fireEvent.click(screen.getByRole("button", { name: "Remove Themes" }));
    expect(draft().assets.some((a) => a.kind === "icon")).toBe(false);
  });
});

describe("other pages keep shortcut icons", () => {
  it("picking a cursor doesn't drop an icon a shortcut uses", () => {
    const t: Theme = structuredClone(templateById("midnight-city"));
    t.assets.push({ id: "icon-a", kind: "icon", file: "a.png", sha256: "e".repeat(64), bytes: 10 });
    t.shortcuts = [{ id: "s", label: "S", target: { kind: "page", value: "themes" }, icon: "icon-a", col: 0, row: 0, enabled: true }];
    const k: Kept = { sha256: "f".repeat(64), kind: "cursor", file: "cur-ffffffffffff.cur", name: "c", bytes: 10, type: "", animated: false, addedAt: 0 };
    assign(t, "cursor", "arrow", k);
    expect(t.assets.map((a) => a.id)).toContain("icon-a");
  });
});

describe("the grid", () => {
  it("fills a column before starting the next, and leaves room for a bottom taskbar", () => {
    const t: Theme = { ...structuredClone(templateById("midnight-city")), desktop: { corner: "top-left", iconSize: 96, spacingX: 0, spacingY: 64, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 } };
    const rows = rowsFit(t);
    expect(rows).toBe(3); // 720 px less margins fits three 126 px cells with 64 px between
    t.shortcuts = Array.from({ length: rows }, (_, i) => ({ id: `s${i}`, label: "x", target: { kind: "page" as const, value: "themes" }, col: 0, row: i, enabled: true }));
    expect(freeCell(t)).toEqual({ col: 1, row: 0 });
  });

  it("a shortcut whose row no longer fits is drawn in the next free place, not off the screen", () => {
    const t: Theme = { ...structuredClone(templateById("midnight-city")), desktop: { corner: "top-left", iconSize: 96, spacingX: 0, spacingY: 64, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 } };
    t.shortcuts = [0, 1, 2, 5].map((row) => ({ id: `s${row}`, label: "x", target: { kind: "page" as const, value: "themes" }, col: 0, row, enabled: true }));
    const { container } = render(<DesktopLayer t={t} />);
    const tiles = [...container.querySelectorAll<HTMLElement>("[data-part=shortcut]")];
    expect(tiles[3].style.top).toBe(tiles[0].style.top); // row 5 doesn't fit three rows: it starts the second column
    expect(tiles[3].style.left).not.toBe(tiles[0].style.left);
  });
});

describe("editing shortcuts", () => {
  const withCut = (desktop: boolean) => {
    const t: Theme = structuredClone(templateById("midnight-city"));
    t.assets.push({ id: "came-with-it", kind: "icon", file: "came-with-it.png", sha256: "e".repeat(64), bytes: 10 });
    t.shortcuts = [{ id: "s", label: "Old name", target: { kind: "page", value: "themes" }, icon: "came-with-it", col: 0, row: 0, enabled: true }];
    if (desktop) t.desktop = { corner: "top-left", iconSize: 48, spacingX: 24, spacingY: 16, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 };
    useDraft.setState({ draft: settleVersion(t) });
  };

  it("renaming a shortcut keeps an icon whose file isn't on this computer", async () => {
    useFiles.setState({ items: [] });
    withCut(true);
    await open("/shortcuts");
    fireEvent.click(screen.getByRole("button", { name: "Change Old name" }));
    expect((screen.getByLabelText("Icon") as HTMLSelectElement).selectedOptions[0].text).toBe("came-with-it.png (its file isn't on this computer)");
    fireEvent.change(screen.getByLabelText("Icon"), { target: { value: "" } }); // try a plain tile, then change your mind
    fireEvent.change(screen.getByLabelText("Icon"), { target: { value: "e".repeat(64) } });
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "New name" } }); // "Name" alone also matches the switch "Old name: turned on"
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Saved New name.")).toBeTruthy();
    expect(draft().shortcuts![0]).toMatchObject({ label: "New name", icon: "came-with-it" });
    expect(draft().assets.some((a) => a.id === "came-with-it")).toBe(true);
  });

  it("with the grid off, the page says the shortcuts don't show and can turn it back on", async () => {
    withCut(false);
    await open("/shortcuts");
    expect(screen.getByText("The desktop grid is off, so these shortcuts don't show.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Turn the grid on" }));
    expect(draft().desktop).toBeTruthy();
    expect(screen.queryByText("The desktop grid is off, so these shortcuts don't show.")).toBeNull();
  });
});

describe("sharing a theme with shortcuts", () => {
  it("a bundle brings its icon along and its app shortcut arrives switched off", async () => {
    useLibrary.setState({ items: [] });
    const bytes = png(48, 48, 9), sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const t: Theme = { ...structuredClone(templateById("midnight-city")), schemaVersion: 3, desktop: { corner: "top-left", iconSize: 48, spacingX: 24, spacingY: 16, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 } };
    t.metadata = { ...t.metadata, id: "with-cuts", name: "With cuts" };
    t.assets.push({ id: "app-icon", kind: "icon", file: "app-icon.png", sha256: sha, bytes: bytes.length });
    t.shortcuts = [{ id: "notes", label: "Notes", target: { kind: "app", value: "C:\\Windows\\notepad.exe" }, icon: "app-icon", col: 0, row: 0, enabled: true }];
    const zip = writeZip([{ name: "theme.json", data: new TextEncoder().encode(JSON.stringify(t)) }, { name: "app-icon.png", data: bytes }]);
    const said = await importBundle(zip, "cuts.crackedui");
    expect(said).toMatch(/^Imported With cuts\. Note: 1 desktop shortcut arrives switched off\. .*It brought its file along\.$/);
    expect(useFiles.getState().items.some((f) => f.sha256 === sha && f.kind === "icon")).toBe(true);
    expect(useLibrary.getState().items[0].theme.shortcuts![0].enabled).toBe(false);
  });
});
