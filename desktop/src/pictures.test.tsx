import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { checkTheme } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { assetOf, headerSize, setWallpaperTo, usePictures } from "./pictures";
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
});
