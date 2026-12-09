import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  let n = 0;
  Object.assign(URL, { createObjectURL: () => `blob:test/${++n}`, revokeObjectURL: () => {} }); // jsdom has neither
});
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { writeZip } from "./bundle";
import { review } from "./import-review";
import { templateById, useDraft } from "./theme-state";
import { setWallpaperTo, usePictures } from "./pictures";
import { assign, useFiles, type Kept } from "./files";
import { useLibrary } from "./library";
import { settleVersion, type Theme } from "./schema/theme";

const hex = async (b: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
const enc = (s: string) => new TextEncoder().encode(s);
function png(size = 64, seed = 7) {
  const b = new Uint8Array(size).fill(seed);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0); b.set(enc("IHDR"), 12);
  new DataView(b.buffer).setUint32(16, 1920); new DataView(b.buffer).setUint32(20, 1080);
  return b;
}
const cur = () => new Uint8Array([0, 0, 2, 0, 1, 0, 32, 32, 0, 0, 1, 0, 1, 0, 9, 9, 9, 9]);
const wav = () => { const b = new Uint8Array(48).fill(1); b.set(enc("RIFF"), 0); b.set(enc("WAVE"), 8); return b; };

/** Study OS with a picture, a cursor and a sound of its own, and the bytes of each, as theme-sharing's tests build it. */
async function withFiles(pic: Uint8Array<ArrayBuffer> = png(), author?: string) {
  const t: Theme = structuredClone(templateById("study-os"));
  if (author) t.metadata.author = author; else delete t.metadata.author;
  const files: Record<string, Uint8Array<ArrayBuffer>> = {};
  const p = await hex(pic), pname = `pic-${p.slice(0, 12)}.png`;
  setWallpaperTo(t, { id: `pic-${p.slice(0, 12)}`, kind: "image", file: pname, sha256: p, bytes: pic.length }); files[pname] = pic;
  for (const [kind, bytes, ext, group, slot] of [["cursor", cur(), "cur", "cursor", "arrow"], ["sound", wav(), "wav", "sounds", "click"]] as const) {
    const sha = await hex(bytes), file = `${kind === "cursor" ? "cur" : "snd"}-${sha.slice(0, 12)}.${ext}`;
    assign(t, group, slot, { sha256: sha, kind, file, name: file, bytes: bytes.length, type: "", animated: false, addedAt: 0 } as Kept); files[file] = bytes;
  }
  return { t, files };
}
const zip = (t: Theme, files: Record<string, Uint8Array<ArrayBuffer>>) =>
  writeZip([{ name: "theme.json", data: enc(JSON.stringify(settleVersion(structuredClone(t)))) }, ...Object.entries(files).map(([name, data]) => ({ name, data }))]);
const fileOf = (b: Uint8Array<ArrayBuffer>, name: string) => new File([b], name);

beforeEach(() => {
  localStorage.clear();
  useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("checking a theme file before it's kept", () => {
  it("says what a bundle carries and what was checked, and keeps nothing", async () => {
    const { t, files } = await withFiles(png(70, 3), "Ada");
    const pics = usePictures.getState().items.length, kept = useFiles.getState().items.length;
    const r = await review(fileOf(zip(t, files), "study.crackedui"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme.metadata.author).toBe("Ada");
    expect(r.carried.map((c) => c.what).sort()).toEqual(["CUR cursor", "PNG picture", "WAV sound"]);
    expect(r.checks).toContain("Every file inside matches the fingerprint the theme lists for it.");
    expect(useLibrary.getState().items).toHaveLength(0);
    expect([usePictures.getState().items.length, useFiles.getState().items.length]).toEqual([pics, kept]);
  });

  it("refuses a bundle with a swapped picture, naming the picture", async () => {
    const { t, files } = await withFiles(png(72, 4));
    const name = Object.keys(files).find((n) => n.startsWith("pic-"))!;
    const swapped = files[name].slice(); swapped[40] ^= 0xff; // same size, a valid zip, a different picture
    const r = await review(fileOf(zip(t, { ...files, [name]: swapped }), "study.crackedui"));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.problem).toBe(`It has ${name} inside, which was changed after the theme was made, so nothing was added.`);
  });

  it("refuses a file that matches its fingerprint but isn't the kind the theme says", async () => {
    const fake = wav() as Uint8Array<ArrayBuffer>; // a sound, listed as the wallpaper picture with its own true fingerprint
    const { t, files } = await withFiles(fake);
    const name = Object.keys(files).find((n) => n.startsWith("pic-"))!;
    const r = await review(fileOf(zip(t, files), "odd.crackedui"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toBe(`${name} inside it is listed as a picture, but doesn't start like one, so nothing was kept.`);
  });

  it("refuses a picture too big to open, from its header, before anything decodes it", async () => {
    const bomb = png(80, 5); new DataView(bomb.buffer).setUint32(16, 60000); new DataView(bomb.buffer).setUint32(20, 60000);
    const { t, files } = await withFiles(bomb);
    const name = Object.keys(files).find((n) => n.startsWith("pic-"))!;
    const r = await review(fileOf(zip(t, files), "huge.crackedui"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toBe(`${name} inside it is 60000 × 60000 pixels. Pictures can be up to 16384 on a side, so nothing was kept.`);
  });

  it("says so when the library is full, before reading the file", async () => {
    const one = useLibrary.getState().items[0];
    useLibrary.setState({ items: Array.from({ length: 50 }, (_, i) => ({ ...(one ?? {}), id: `s${i}` }) as never) });
    const r = await review(fileOf(enc("{}") as Uint8Array<ArrayBuffer>, "any.crackedui.json"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/^Your library holds 50 themes\./);
  });

  it("reads a plain theme file as settings only", async () => {
    const r = await review(fileOf(enc(JSON.stringify(templateById("arena"))) as Uint8Array<ArrayBuffer>, "arena.crackedui.json"));
    expect(r.ok && r.carried).toEqual([]);
    expect(r.ok && r.checks).toContain("A plain theme file: it carries no files of its own.");
  });
});

describe("the review sheet on the Themes page", () => {
  const open = async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Themes" });
  };
  const drop = (...f: File[]) => fireEvent.change(screen.getByLabelText("Theme file to import"), { target: { files: f } });

  it("shows the theme first and keeps it only on Keep", async () => {
    const { t, files } = await withFiles(png(74, 6));
    await open();
    const button = screen.getAllByRole("button", { name: /Import a theme file/ })[0];
    button.focus();
    drop(fileOf(zip(t, files), "study.crackedui"));
    await screen.findByRole("button", { name: "Keep" });
    const sheet = screen.getByRole("dialog");
    expect(sheet.textContent).toMatch(/Study OS/);
    expect(sheet.textContent).toMatch(/Author not given/);
    expect(sheet.textContent).toMatch(/PNG picture/);
    expect(sheet.getAttribute("aria-modal")).toBe("true");
    expect(useLibrary.getState().items).toHaveLength(0); // nothing yet
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(useLibrary.getState().items).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getAllByRole("status").map((x) => x.textContent).join(" ")).toMatch(/Saved Study OS|Study OS/);
  });

  it("Escape is Don't keep, and focus goes back where it was", async () => {
    await open();
    const button = screen.getAllByRole("button", { name: /Import a theme file/ })[0];
    button.focus();
    drop(fileOf(enc(JSON.stringify(templateById("arena"))) as Uint8Array<ArrayBuffer>, "arena.crackedui.json"));
    await screen.findByRole("button", { name: "Keep" });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useLibrary.getState().items).toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(screen.getAllByRole("status").map((x) => x.textContent).join(" ")).toMatch(/Didn't keep Arena/);
  });

  it("while a file is still being checked, focus is on the sheet and Escape leaves it; another drop then is ignored", async () => {
    const stuck = { name: "slow.crackedui", size: 10, slice: () => ({ arrayBuffer: () => new Promise(() => {}) }) } as unknown as File; // a file that never finishes reading
    await open();
    drop(stuck);
    const sheet = await screen.findByRole("dialog");
    await waitFor(() => expect(document.activeElement).toBe(sheet));
    expect(sheet.textContent).toMatch(/Checking slow\.crackedui/);
    drop(fileOf(enc(JSON.stringify(templateById("arena"))) as Uint8Array<ArrayBuffer>, "arena.crackedui.json")); // ignored: the sheet is open
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(sheet.textContent).not.toMatch(/File 1 of/);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("status").map((x) => x.textContent).join(" ")).toMatch(/Didn't keep slow\.crackedui/);
  });

  it("a refused file has no Keep, and several files are looked at one after another", async () => {
    const { t, files } = await withFiles(png(76, 8));
    const name = Object.keys(files).find((n) => n.startsWith("snd-"))!;
    const swapped = files[name].slice(); swapped[30] ^= 1;
    await open();
    drop(fileOf(zip(t, { ...files, [name]: swapped }), "bad.crackedui"), fileOf(enc(JSON.stringify(templateById("arena"))) as Uint8Array<ArrayBuffer>, "arena.crackedui.json"));
    await screen.findByRole("button", { name: "Next file" });
    const sheet = screen.getByRole("dialog");
    expect(sheet.textContent).toMatch(/File 1 of 2/);
    expect(sheet.textContent).toContain(name);
    expect(screen.queryByRole("button", { name: "Keep" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next file" }));
    expect(screen.getByRole("dialog").textContent).toMatch(/File 2 of 2/);
    const keep = await screen.findByRole("button", { name: "Keep" }); // the second file is checked only once it's shown
    await act(async () => { fireEvent.click(keep); });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(useLibrary.getState().items.map((s) => s.theme.metadata.name)).toEqual(["Arena"]);
  });
});
