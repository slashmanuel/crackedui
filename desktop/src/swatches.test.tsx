import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { markOn, SUITS } from "./swatches";
import { TEMPLATES } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useLibrary.setState({ items: [] }); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);
const open = async (path: string) => {
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1 });
};

describe("colours that suit the wallpaper", () => {
  it("every template has five, each with a name", () => {
    for (const t of TEMPLATES) {
      expect(SUITS[t.metadata.id]).toHaveLength(5);
      for (const [hex, name] of SUITS[t.metadata.id]) { expect(hex).toMatch(/^#[0-9a-f]{6}$/); expect(name).not.toMatch(/#/); }
    }
  });

  it("one click sets the accent, the swatch says it's chosen and keeps focus", async () => {
    await open("/customize");
    const group = await screen.findByRole("group", { name: "Colours from this wallpaper" }, { timeout: 5000 }); // under load the page's parts can arrive after its title
    const violet = within(group).getByRole("button", { name: "Neon violet" });
    violet.focus(); fireEvent.click(violet);
    expect(useDraft.getState().draft.designTokens.color.accent).toBe("#e05cff");
    await vi.waitFor(() => { // the swatch and the hex field follow the store on the next render
      expect(violet.getAttribute("aria-pressed")).toBe("true");
      expect((screen.getByLabelText("Accent colour as hex") as HTMLInputElement).value).toBe("#e05cff");
    });
    expect(document.activeElement).toBe(violet);
    // chosen is shown by a check mark too, not by the ring alone, and only on the chosen one
    expect(violet.querySelector("svg")).not.toBeNull();
    expect(within(group).getAllByRole("button").filter((b) => b.querySelector("svg"))).toHaveLength(1);
    for (const b of within(group).getAllByRole("button")) { expect(b.className).toContain("border-control"); expect(b.hasAttribute("data-swatch")).toBe(true); } // an edge that shows on the panel, and the hook the high-contrast rule needs
  });

  it("puts a black or white check on a swatch, whichever stands out more", () => {
    expect(markOn("#ffe14a")).toBe("#000000");
    expect(markOn("#2b2b2b")).toBe("#ffffff");
  });
});

describe("saving", () => {
  it("counts saved themes in the sidebar, and won't save the same design twice under another name", async () => {
    await open("/customize");
    fireEvent.click(screen.getByRole("button", { name: "Save to library" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(useLibrary.getState().items).toHaveLength(1);
    expect(document.querySelector("aside a[href$=\"/themes\"]")?.textContent).toBe("Themes, 1 saved");

    act(() => useDraft.getState().pick("arena")); act(() => useDraft.getState().pick("midnight-city")); // back on the plain template, same design as the saved one
    fireEvent.click(screen.getByRole("button", { name: "Save to library" }));
    expect(screen.queryByRole("textbox", { name: "Name for this theme" })).toBeNull();
    expect(screen.getByText("Already in your library as My Midnight City.")).toBeTruthy();
    expect(useLibrary.getState().items).toHaveLength(1);
  });

  it("sends a picture of the preview into Themes, and Save waits until it lands", async () => {
    const flights: { frames: Keyframe[]; opts: KeyframeAnimationOptions; anim: { onfinish: null | (() => void) } }[] = [];
    Element.prototype.animate = vi.fn(function (frames: Keyframe[], opts: KeyframeAnimationOptions) { const anim = { onfinish: null, cancel() {} }; flights.push({ frames, opts, anim }); return anim; }) as never;
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ left: 300, top: 100, right: 800, bottom: 380, width: 500, height: 280, x: 300, y: 100, toJSON() {} });
    try {
      useLibrary.getState().save(templateById("arena"), "arena", "Other"); // something saved already, so this save is a version
      useDraft.setState({ draft: useLibrary.getState().items[0].theme, baseId: "arena" });
      act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; }));
      await open("/customize");
      const save = screen.getByRole("button", { name: "Save" });
      fireEvent.pointerDown(save); fireEvent.click(save);
      const flight = flights.find((f) => f.opts.duration === 520)!;
      expect(flight.opts.easing).toBe("cubic-bezier(0.32, 0.72, 0, 1)");
      act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#654321"; })); // a change while it flies
      const versions = useLibrary.getState().items[0].versions.length, again = screen.getByRole("button", { name: "Save" });
      expect(again.getAttribute("aria-disabled")).toBe("true");
      fireEvent.click(again);
      expect(useLibrary.getState().items[0].versions.length).toBe(versions); // no second save mid-flight
      act(() => flight.anim.onfinish!());
      expect(document.body.querySelector('div[aria-hidden="true"][style*="position: fixed"]')).toBeNull(); // the picture is gone
    } finally { rect.mockRestore(); delete (Element.prototype as { animate?: unknown }).animate; }
  });

  it("grows the count only when the picture lands", async () => {
    const flights: { opts: KeyframeAnimationOptions; frames: Keyframe[]; anim: { onfinish: null | (() => void) } }[] = [];
    Element.prototype.animate = vi.fn(function (frames: Keyframe[], opts: KeyframeAnimationOptions) { const anim = { onfinish: null, cancel() {} }; flights.push({ frames, opts, anim }); return anim; }) as never;
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ left: 300, top: 100, right: 800, bottom: 380, width: 500, height: 280, x: 300, y: 100, toJSON() {} });
    try {
      act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#123456"; }));
      await open("/customize");
      const start = screen.getByRole("button", { name: "Save to library" });
      fireEvent.pointerDown(start); fireEvent.pointerUp(start); fireEvent.click(start);
      const save = screen.getByRole("button", { name: "Save" });
      fireEvent.pointerDown(save); fireEvent.pointerUp(save); fireEvent.click(save);
      expect(useLibrary.getState().items).toHaveLength(1);
      expect(document.querySelector("aside [data-count]")).toBeNull(); // saved, but the picture is still on its way
      act(() => flights.find((f) => f.opts.duration === 520)!.anim.onfinish!());
      expect(document.querySelector("aside [data-count]")?.textContent).toBe(", 1 saved");
      expect(flights.some((f) => JSON.stringify(f.frames).includes("scale(1.18)"))).toBe(true); // and it pulses as it grows
    } finally { rect.mockRestore(); delete (Element.prototype as { animate?: unknown }).animate; }
  });
});
