import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme, TEMPLATES } from "./schema/theme";
import { setWallpaperTo } from "./pictures";
import { sniff } from "./files";
import { useLibrary } from "./library";
import everyPart from "../resources/theme-fixtures/valid/format-2-every-part.json?raw";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 }); // pages load on first open
  return r;
}
const draft = () => useDraft.getState().draft;
const riff = (tag: string, extra = 0) => new Uint8Array([...("RIFF" + "\0\0\0\0" + tag)].map((c) => c.charCodeAt(0)).concat(Array(16).fill(extra)));
const cur = (seed: number) => new Uint8Array([0, 0, 2, 0, 1, 0, 32, 32, seed, 0, 1, 0, 1, 0]);
const drop = (label: string, files: File[]) => fireEvent.change(screen.getByLabelText(label), { target: { files } });

describe("cursor and sound files", () => {
  it("are told apart by their first bytes, not their names", () => {
    expect(sniff(cur(1))).toMatchObject({ kind: "cursor", ext: "cur", animated: false });
    expect(sniff(riff("ACON"))).toMatchObject({ kind: "cursor", ext: "ani", animated: true });
    expect(sniff(riff("WAVE"))).toMatchObject({ kind: "sound", ext: "wav" });
    expect(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))).toMatchObject({ kind: "icon", ext: "png" }); // a shortcut icon, never a cursor
    expect(sniff(new Uint8Array([0, 0, 1, 0, 1, 0, 32, 32]))).toMatchObject({ kind: "icon", ext: "ico" });
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
  });

  it("draws every pointer shape in its square while it keeps the default", async () => {
    await open("/cursor");
    const squares = [...document.querySelectorAll("#slots ~ ul > li > span[aria-hidden]")];
    expect(squares).toHaveLength(13);
    for (const sq of squares) expect(sq.querySelector("svg")).toBeTruthy();

    // an animated cursor can't be drawn in the square until it's applied, so the drawing stays instead of a blank square
    drop("Cursor files to add", [new File([riff("ACON")], "Spinner.ani")]);
    expect(await screen.findByText("Added Spinner.")).toBeTruthy();
    const role = screen.getByRole("combobox", { name: "Busy cursor" }) as HTMLSelectElement;
    fireEvent.change(role, { target: { value: [...role.options].find((o) => o.text === "Spinner")!.value } });
    const busy = role.closest("li")!.querySelector("span[aria-hidden]")!;
    await waitFor(() => expect(busy.getAttribute("title")).toBe("Animated: shown once applied"));
    expect(busy.querySelector("img")).toBeNull();
    expect(busy.querySelector("svg")).toBeTruthy();
  });

  it("a cursor given to a pointer shape makes a valid format 2 theme; back to the default makes it format 1 again", async () => {
    await open("/cursor");
    await screen.findByRole("heading", { level: 1, name: "Cursor" });
    drop("Cursor files to add", [new File([cur(7)], "Neon arrow.cur"), new File([riff("WAVE", 1)], "beep.cur")]);
    expect(await screen.findByText("Added Neon arrow.")).toBeTruthy();
    expect(screen.getByText("beep.cur isn't a .cur or .ani cursor.")).toBeTruthy();

    const role = screen.getByRole("combobox", { name: "Normal select cursor" }) as HTMLSelectElement;
    fireEvent.change(role, { target: { value: [...role.options].find((o) => o.text === "Neon arrow")!.value } });
    const t = draft();
    expect(t.schemaVersion).toBe(2);
    expect(t.cursor?.arrow).toMatch(/^cur-[0-9a-f]{12}$/);
    expect(t.assets.find((a) => a.id === t.cursor!.arrow)).toMatchObject({ kind: "cursor", file: `${t.cursor!.arrow}.cur` });
    expect(checkTheme(t)).toMatchObject({ ok: true });

    fireEvent.change(role, { target: { value: "" } });
    expect(draft().cursor).toBeUndefined();
    expect(draft().assets.every((a) => a.kind === "image")).toBe(true);
    expect(draft().schemaVersion).toBe(1);
  });

  it("a sound stays in the theme when the wallpaper changes, and deleting the file can be undone", async () => {
    await open("/sounds");
    drop("Sound files to add", [new File([riff("WAVE", 2)], "Soft tick.wav")]);
    await screen.findByText("Added Soft tick.");
    const ev = screen.getByRole("combobox", { name: "Click sound" }) as HTMLSelectElement;
    fireEvent.change(ev, { target: { value: [...ev.options].find((o) => o.text === "Soft tick")!.value } });
    useDraft.getState().edit((d) => setWallpaperTo(d, TEMPLATES[1].assets[0]));
    expect(draft().assets.some((a) => a.kind === "sound" && a.id === draft().sounds?.click)).toBe(true);
    expect(checkTheme(draft())).toMatchObject({ ok: true });

    fireEvent.click(screen.getByRole("button", { name: "Delete Soft tick" }));
    expect(await screen.findByText(/Deleted Soft tick\. The theme still names it/)).toBeTruthy();
    expect((screen.getByRole("combobox", { name: "Click sound" }) as HTMLSelectElement).value).toBe("missing");
    fireEvent.click(screen.getByRole("button", { name: "Bring back Soft tick" }));
    await waitFor(() => expect(screen.getByText("Soft tick is back.")).toBeTruthy());
    expect((screen.getByRole("combobox", { name: "Click sound" }) as HTMLSelectElement).selectedOptions[0].text).toBe("Soft tick");
  });

  it("refuses a sound that's too big", async () => {
    await open("/sounds");
    drop("Sound files to add", [new File([new Uint8Array(2_000_001)], "long.wav")]);
    expect(await screen.findByText("long.wav is too big (2 MB). Sounds can be up to 2 MB.")).toBeTruthy();
  });

  it("importing a format 2 theme names its missing cursor and sound files as such, not as pictures", () => {
    useLibrary.setState({ items: [] });
    const r = useLibrary.getState().importBytes(new TextEncoder().encode(everyPart), "format-two.crackedui.json");
    expect(r).toMatchObject({ ok: true });
    expect(r.say).toContain("its files arrow.cur, busy.ani, tick.wav aren't on this computer");
    expect(r.say).not.toMatch(/arrow\.cur[^)]*background colour/);
    expect(useLibrary.getState().items[0].theme).toMatchObject({ schemaVersion: 2, cursor: { arrow: "arrow" } });
  });

  it("an imported theme never brings start-panel pins, and its cursor is found by its hash whatever it's called", async () => {
    useLibrary.setState({ items: [] });
    const t = JSON.parse(everyPart);
    t.components.find((c: { type: string }) => c.type === "start").props.pinned = [{ name: "Tool", path: "C:\\Tools\\tool.exe" }];
    const r = useLibrary.getState().importBytes(new TextEncoder().encode(JSON.stringify(t)), "pins.crackedui.json");
    expect(r.say).toContain("1 pinned app was left out");
    expect(useLibrary.getState().items[0].theme.components.find((c) => c.type === "start")).toMatchObject({ props: { pinned: [] } });

    await open("/cursor");
    drop("Cursor files to add", [new File([cur(42)], "Mine.cur")]);
    await screen.findByText("Added Mine.");
    const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", cur(42)))].map((x) => x.toString(16).padStart(2, "0")).join("");
    act(() => useDraft.getState().edit((d) => { d.assets.push({ id: "my-arrow", kind: "cursor", file: "arrow.cur", sha256: sha, bytes: 14 }); d.cursor = { arrow: "my-arrow" }; }));
    expect((screen.getByRole("combobox", { name: "Normal select cursor" }) as HTMLSelectElement).selectedOptions[0].text).toBe("Mine");
    const busy = screen.getByRole("combobox", { name: "Busy cursor" }) as HTMLSelectElement;
    fireEvent.change(busy, { target: { value: [...busy.options].find((o) => o.text === "Mine")!.value } });
    expect(draft().cursor).toMatchObject({ arrow: "my-arrow", busy: "my-arrow" }); // the same file, not a second copy
    expect(checkTheme(draft())).toMatchObject({ ok: true });
  });
});
