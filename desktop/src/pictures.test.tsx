import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { checkTheme, settleVersion } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { assetOf, headerSize, setLockTo, setWallpaperTo, usePictures } from "./pictures";
import { useLibrary } from "./library";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
// jsdom draws nothing: give blob URLs a stand-in
URL.createObjectURL ||= (() => "blob:test") as never; URL.revokeObjectURL ||= (() => {}) as never;

// a PNG signature and IHDR header: enough for the checks, which read sizes from the header (jsdom can't decode)
const pngBytes = (seed: number, w = 1920, h = 1080) => {
  const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); b[32] = seed; return b;
};
const png = (seed: number, name = `photo-${seed}.png`, w?: number, h?: number) => new File([pngBytes(seed, w, h)], name, { type: "image/png" });
const P = () => usePictures.getState();
beforeEach(async () => {
  for (const p of P().items) await P().remove(p.sha256);
  localStorage.clear(); useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("your pictures", () => {
  it("a lock screen that shares the wallpaper's id \"wall\" keeps it when the wallpaper changes, by every path that changes it", async () => {
    const pic = (id: string) => structuredClone(templateById(id).assets[0]);
    const d = settleVersion(structuredClone(templateById("midnight-city")));
    setLockTo(d, pic("midnight-city")); settleVersion(d); // the page's switch: the lock starts as the wallpaper, so it takes its id
    expect(d.system?.lockScreen).toBe("wall");
    const ids = (t: typeof d) => t.assets.map((a) => a.id), lockSha = (t: typeof d) => t.assets.find((a) => a.id === t.system?.lockScreen)!.sha256;
    const { withPicture } = await import("./wall-schedule"); // the time-of-day wallpaper's copy
    for (const t of [withPicture(d, pic("lofi-room")), (setWallpaperTo(d, pic("lofi-room")), d)]) {
      expect(new Set(ids(t)).size).toBe(ids(t).length); // the new "wall" doesn't clash with the lock's
      expect(lockSha(t)).toBe(pic("midnight-city").sha256);
      expect(t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)!.sha256).toBe(pic("lofi-room").sha256);
      expect(checkTheme(t).ok).toBe(true);
    }
  });

  it("the wallpaper and the lock screen keep their own pictures through every swap, listed once when they're the same", () => {
    const pic = (id: string) => structuredClone(templateById(id).assets[0]); // every template calls its picture "wall"
    const d = settleVersion(structuredClone(templateById("midnight-city"))), shas = () => d.assets.filter((a) => a.kind === "image").map((a) => a.sha256).sort();
    const wallSha = () => d.assets.find((a) => a.id === d.displays[0].wallpaper.asset)!.sha256, lockSha = () => d.assets.find((a) => a.id === d.system?.lockScreen)!.sha256;
    setLockTo(d, pic("cloud-nine")); settleVersion(d);
    expect([wallSha(), lockSha()]).toEqual([pic("midnight-city").sha256, pic("cloud-nine").sha256]);
    expect(checkTheme(d).ok).toBe(true);
    setWallpaperTo(d, pic("lofi-room")); // same id "wall" as the others, a different picture
    expect([wallSha(), lockSha()]).toEqual([pic("lofi-room").sha256, pic("cloud-nine").sha256]);
    expect(shas()).toEqual([pic("lofi-room").sha256, pic("cloud-nine").sha256].sort());
    expect(checkTheme(d).ok).toBe(true);
    setWallpaperTo(d, pic("cloud-nine")); // both the same picture: listed once
    expect(shas()).toEqual([pic("cloud-nine").sha256]);
    expect(d.system?.lockScreen).toBe(d.displays[0].wallpaper.asset);
    setWallpaperTo(d, pic("midnight-city")); // and apart again, the lock screen keeps its own
    expect([wallSha(), lockSha()]).toEqual([pic("midnight-city").sha256, pic("cloud-nine").sha256]);
    expect(checkTheme(d).ok).toBe(true);
    setLockTo(d, null); settleVersion(d); // taken out: its picture goes, and so does the empty block
    expect(shas()).toEqual([pic("midnight-city").sha256]);
    expect(d.system).toBeUndefined();
    expect(checkTheme(d)).toMatchObject({ ok: true, theme: { schemaVersion: templateById("midnight-city").schemaVersion } });
  });

  it("keeps a real picture once, by its hash, and refuses anything else", async () => {
    const r = await P().add([png(1, "My Holiday!!.PNG"), png(1, "again.png"), new File(["hello"], "fake.png"), new File([], "empty.jpg")]);
    expect(r.added).toHaveLength(1);
    expect(r.lines).toEqual(["Added My Holiday!!.", "again.png is already in your pictures.", "fake.png isn't a JPEG, PNG or WebP picture.", "empty.jpg is empty."]);
    expect(P().items[0]).toMatchObject({ name: "My Holiday!!", type: "image/png", bytes: 33, width: 1920, height: 1080 });
    expect(P().items[0].sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("never puts your file name in the theme, and names the file by what it is", async () => {
    await P().add([png(7, "passport scan.jpg")]); // a PNG called .jpg
    const a = assetOf(P().items[0]);
    expect(a.file).toBe(`pic-${a.sha256.slice(0, 12)}.png`);
    expect(JSON.stringify(a)).not.toMatch(/passport/);
  });

  it("reads sizes from headers and refuses a huge picture before decoding it", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x04, 0x38, 0x07, 0x80, 3, 0, 0, 0, 0]);
    expect(headerSize(jpeg, "image/jpeg")).toEqual({ width: 1920, height: 1080 });
    const webp = new Uint8Array(30); webp.set([...new TextEncoder().encode("RIFF"), 0, 0, 0, 0, ...new TextEncoder().encode("WEBPVP8X")]);
    webp.set([0x7f, 0x07, 0, 0x37, 0x04, 0], 24);
    expect(headerSize(webp, "image/webp")).toEqual({ width: 1920, height: 1080 });
    const r = await P().add([png(8, "huge.png", 30000, 30000)]);
    expect(r.lines[0]).toMatch(/30000 × 30000 pixels/);
    expect(P().items).toHaveLength(0);
  });

  it("a picture used as wallpaper still passes the theme check, and an import that uses it isn't told it's missing", async () => {
    await P().add([png(2)]);
    const d = structuredClone(templateById("arena"));
    setWallpaperTo(d, assetOf(P().items[0]));
    expect(checkTheme(d)).toMatchObject({ ok: true });
    const r = useLibrary.getState().importBytes(new TextEncoder().encode(JSON.stringify(d)), "mine.json");
    expect(r.ok && r.say).not.toMatch(/doesn't have yet/);
  });
});

describe("the Files page", () => {
  it("adds, uses as wallpaper, deletes and undoes", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/assets"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Files" });
    fireEvent.change(screen.getByLabelText("Pictures to add"), { target: { files: [png(3, "Lake.png")] } });
    fireEvent.click(await screen.findByRole("button", { name: "Use Lake as wallpaper" }));
    const sha = P().items[0].sha256, wall = () => useDraft.getState().draft.assets[0].sha256;
    expect(wall()).toBe(sha);
    expect(screen.getByRole("button", { name: "Lake is the wallpaper now" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove Lake" }));
    expect(await screen.findByText(/the theme you're working on used it/)).toBeTruthy();
    expect(P().items).toHaveLength(0);
    expect(wall()).toBe(sha); // the theme still points at it, so Undo restores everything
    fireEvent.change(screen.getByLabelText("Pictures to add"), { target: { files: [png(4, "River.png")] } }); // adding doesn't lose the way back
    expect(await screen.findByText("Added River.")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Bring back Lake" }));
    await waitFor(() => expect(P().items.map((p) => p.sha256)).toContain(sha));
    expect(await screen.findByText("Lake is back.")).toBeTruthy();
  });

  it("deleting the lock screen's picture says so, and Windows look then says it's missing", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/assets"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Files" });
    fireEvent.change(screen.getByLabelText("Pictures to add"), { target: { files: [png(3, "Lake.png")] } });
    await screen.findByRole("button", { name: "Use Lake as wallpaper" });
    useDraft.getState().edit((d) => setLockTo(d, assetOf(P().items[0])));
    fireEvent.click(screen.getByRole("button", { name: "Remove Lake" }));
    expect(await screen.findByText(/The theme you're working on used it as its lock screen picture. Pick another on Windows look./)).toBeTruthy();
    r.unmount();
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/system"] })} />);
    expect(await screen.findByText(/lock screen picture, .+\.png, isn't on this computer/)).toBeTruthy();
  });
});
