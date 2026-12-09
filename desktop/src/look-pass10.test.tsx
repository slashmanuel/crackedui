import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { usePictures } from "./pictures";
import { useLibrary } from "./library";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never; URL.revokeObjectURL ||= (() => {}) as never; // jsdom draws nothing
beforeEach(async () => { for (const p of usePictures.getState().items) await usePictures.getState().remove(p.sha256); useLibrary.setState({ items: [] }); localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string, h1: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: h1 });
}
const page = () => document.querySelector("main")!; // the page itself; the sidebar is the builder's
/** Every px text size written on the page that's under the 12 px floor, whatever the number. */
const under12 = () => [...page().querySelectorAll<HTMLElement>("[class*='text-[']")].flatMap((e) => [...e.className.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => +m[1]).filter((n) => n < 12).map((n) => `${n}px ${e.textContent?.slice(0, 30)}`));
const tall = (e: Element) => expect(e.className, e.textContent!).toMatch(/(^|\s)py-1(\s|$)/); // a 24 px target: 12 to 14 px text plus 4 px above and below
const sameRow = (e: Element) => expect(e.className, e.textContent!).toMatch(/(^|\s)-my-1(\s|$)/); // and the line it sits in keeps its height
const png = (name: string) => { const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, 1920); new DataView(b.buffer).setUint32(20, 1080); b[32] = 9; return new File([b], name, { type: "image/png" }); };

describe("pass 10: Dashboard, How to use, Files and Community", () => {
  it("How to use: nothing under 12 px, the cards line up with the title, and every page link is a 24 px target", async () => {
    await open("/guide", "How to use");
    expect(under12()).toEqual([]);
    const body = page().querySelector("header + div")!;
    expect(body.className).toMatch(/(^|\s)px-8(\s|$)/); // the header is px-8 at every width
    expect(body.className).not.toMatch(/(^|\s)px-4(\s|$)/);
    const steps = screen.getByRole("heading", { name: "Your first theme" }).closest("section")!;
    const sections = ["Home", "Create", "Parts"].map((s) => screen.getByRole("heading", { name: s, level: 2 }).closest("section")!);
    const links = [steps, ...sections].flatMap((c) => within(c as HTMLElement).queryAllByRole("link"));
    expect(links.length).toBeGreaterThan(8);
    for (const a of links) tall(a);
    for (const s of sections) for (const a of within(s as HTMLElement).queryAllByRole("link")) sameRow(a);
  });

  it("the Undo after a delete is a 24 px target on Files, Themes and Settings", async () => {
    await open("/assets", "Files");
    fireEvent.change(screen.getByLabelText("Pictures to add"), { target: { files: [png("Lake.png")] } });
    fireEvent.click(await screen.findByRole("button", { name: "Remove Lake" }));
    const back = await screen.findByRole("button", { name: "Bring back Lake" });
    tall(back); sameRow(back);
    cleanup();

    useLibrary.getState().save(structuredClone(templateById("arena")), "arena");
    await open("/themes", "Themes");
    fireEvent.click(screen.getByRole("button", { name: "Remove Arena" }));
    const undo = await screen.findByRole("button", { name: "Undo" });
    tall(undo); sameRow(undo);
    cleanup();

    await open("/settings", "Settings");
    fireEvent.click(screen.getByRole("button", { name: /Start over/ }));
    const again = await screen.findByRole("button", { name: "Undo" });
    tall(again); sameRow(again);
  });

  it("the Community pages' badge and the Files page's \"Wallpaper now\" keep the 12 px floor", async () => {
    await open("/market", "Marketplace");
    expect(screen.getByText("In the app").className).toContain("text-[12px]");
    expect(under12()).toEqual([]);
    cleanup();
    await open("/assets", "Files");
    expect((await screen.findByText("Wallpaper now")).className).toContain("text-[12px]");
    expect(under12()).toEqual([]);
  });

  it("the Dashboard stays clear of the floor", async () => {
    await open("/dashboard", "Dashboard");
    expect(under12()).toEqual([]);
  });
});
