import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  let n = 0;
  Object.assign(URL, { createObjectURL: () => `blob:test/${++n}`, revokeObjectURL: () => {} }); // jsdom has neither
});
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { writeZip } from "./bundle";
import { Slider } from "./scrub";
import { templateById, useDraft } from "./theme-state";
import { setWallpaperTo } from "./pictures";
import { useLibrary } from "./library";
import { settleVersion, type Theme } from "./schema/theme";

const enc = (s: string) => new TextEncoder().encode(s) as Uint8Array<ArrayBuffer>;
const hex = async (b: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
function png() { // a header a picture check accepts: PNG signature and a 1920×1080 IHDR
  const b = new Uint8Array(64).fill(5);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0); b.set(enc("IHDR"), 12);
  new DataView(b.buffer).setUint32(16, 1920); new DataView(b.buffer).setUint32(20, 1080);
  return b;
}
async function bundle() { // Study OS carrying a picture of its own, so "What it carries" lists a file name
  const t: Theme = structuredClone(templateById("study-os")), pic = png(), sha = await hex(pic), file = `pic-${sha.slice(0, 12)}.png`;
  setWallpaperTo(t, { id: `pic-${sha.slice(0, 12)}`, kind: "image", file, sha256: sha, bytes: pic.length });
  return new File([writeZip([{ name: "theme.json", data: enc(JSON.stringify(settleVersion(t))) }, { name: file, data: pic }])], "study.crackedui");
}

beforeEach(() => {
  localStorage.clear();
  useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("pass 8: the review sheet and the slider keep the 12 px floor and one title size", () => {
  it("the sheet's carried file names are 12 px, and a kept and a refused file get the same title size", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/themes"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Themes" });
    fireEvent.change(screen.getByLabelText("Theme file to import"), { target: { files: [await bundle(), new File([enc("{\"a\":1 x}")], "broken.json")] } });
    await screen.findByRole("button", { name: "Keep" });

    const carries = document.querySelector("section[aria-labelledby='rv-carries']")!;
    const name = [...carries.querySelectorAll("span")].find((s) => /^pic-.*\.png$/.test(s.textContent ?? ""))!;
    expect(name.className).toContain("text-[12px]");
    expect(screen.getByRole("dialog").querySelector("section [class*='text-[11px]'], section [class*='text-[10px]']")).toBeNull();
    const okTitle = document.getElementById("rv-h")!.className.match(/text-\[\d+px\]/)![0];

    fireEvent.click(screen.getByRole("button", { name: "Don't keep" }));
    await screen.findByRole("button", { name: "Close" });
    expect(document.getElementById("rv-h")!.textContent).toMatch(/broken\.json wasn't kept/);
    expect(document.getElementById("rv-h")!.className).toContain(okTitle);
    expect(okTitle).toBe("text-[22px]");
  });

  it("the slider's value bubble is 12 px", () => {
    render(<Slider label="Icon size" value={40} min={16} max={80} step={1} onChange={() => {}} />);
    fireEvent.keyDown(screen.getByRole("slider", { name: "Icon size" }), { key: "ArrowRight" });
    const bubble = document.querySelector("[data-bubble]")!;
    expect(bubble.textContent).toBe("40");
    expect(bubble.className).toContain("text-[12px]");
    expect(bubble.className).not.toMatch(/text-\[(10|11)px\]/);
  });
});
