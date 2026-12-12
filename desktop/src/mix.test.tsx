import { describe, expect, it, vi } from "vitest";

// jsdom draws no pictures: the wallpaper reads as unreadable at once, so Use this mix isn't held for the check
vi.mock("./dock-fit", async (orig) => ({ ...(await orig<object>()), screenPixels: async () => null }));
import { checkTheme, TEMPLATES } from "./schema/theme";
import { FOLLOW, MOODS, mix, nameFits, PARTS, startPicks, surprise, tidy } from "./mix";

const ids = TEMPLATES.map((t) => t.metadata.id);

describe("mix and match", () => {
  it("any template for any part, with any wallpaper, makes a theme that passes the check", () => {
    for (const w of ids) for (const part of PARTS.slice(1)) for (const id of ids) {
      const r = checkTheme(mix({ ...startPicks(w), [part]: id }));
      expect(r.ok, `${w} + ${part} from ${id}: ${r.ok ? "" : r.problems.join("; ")}`).toBe(true);
    }
    let now = startPicks();
    for (let i = 0; i < 200; i++) { const next = surprise(now); expect(next).not.toEqual(now); expect(checkTheme(mix(next)).ok).toBe(true); now = next; }
  });

  it("takes each part from where you picked it, and colours follow the wallpaper until you pick some", () => {
    const by = (id: string) => TEMPLATES.find((t) => t.metadata.id === id)!;
    const t = mix({ wallpaper: "ink-paper", colours: FOLLOW, font: "arena", dock: "cloud-nine", clock: "lofi-room" });
    expect(t.displays[0].wallpaper.asset).toBe(by("ink-paper").displays[0].wallpaper.asset);
    expect(t.designTokens.color.accent).toBe(by("ink-paper").designTokens.color.accent);
    expect(t.designTokens.typography.ui).toBe("tech");
    expect(t.components.find((c) => c.type === "dock")).toEqual(by("cloud-nine").components.find((c) => c.type === "dock"));
    expect(t.components.find((c) => c.type === "clock")).toEqual(by("lofi-room").components.find((c) => c.type === "clock"));
    expect(mix({ wallpaper: "ink-paper", colours: "arena", font: "arena", dock: "arena", clock: "arena" }).designTokens.color.accent).toBe(by("arena").designTokens.color.accent);
    expect(t.metadata.description).toBe("Mixed from Ink & Paper, Arena, Cloud Nine, Lo-fi Room.");
  });
});

describe("moods and locks", () => {
  it("every mood is a mix that passes the check, and each is different", () => {
    for (const md of MOODS) { expect(checkTheme(mix(md.picks)).ok, md.name).toBe(true); expect(md.picks).toEqual(tidy(md.picks)); }
    expect(new Set(MOODS.map((md) => JSON.stringify(md.picks))).size).toBe(MOODS.length);
  });

  it("Surprise me keeps the locked parts and still changes something", () => {
    const now = MOODS[2].picks;
    for (let i = 0; i < 100; i++) {
      const next = surprise(now, ["wallpaper", "clock"]);
      expect([next.wallpaper, next.clock]).toEqual([now.wallpaper, now.clock]);
      expect(next).not.toEqual(now);
    }
    expect(surprise(now, [...PARTS])).toEqual(now); // all kept: nothing left to change, and no endless loop
    expect(surprise(now, PARTS.filter((k) => k !== "font"), () => 0)).toEqual(tidy({ ...now, font: TEMPLATES[0].metadata.id })); // a fixed draw still ends
  });

  it("a name is checked on its own: length and control characters such as tabs", () => {
    expect(nameFits("Rainy Sunday")).toBe(true);
    for (const bad of ["", "a".repeat(41), "Rainy\tSunday"]) expect(nameFits(bad), JSON.stringify(bad)).toBe(false);
  });
});

describe("the Mix and match page", async () => {
  const { render, screen, fireEvent, within } = await import("@testing-library/react");
  const { MemoryRouter, Routes, Route } = await import("react-router");
  const { MixPage } = await import("./mix-page");
  const { useDraft } = await import("./theme-state");

  it("each row changes the preview's theme, and Use this mix makes it the working theme", async () => {
    render(<MemoryRouter initialEntries={["/mix"]}><Routes><Route path="/mix" element={<MixPage />} /><Route path="/apply" element={<p>apply page</p>} /></Routes></MemoryRouter>);
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Wallpaper" })).getByRole("radio", { name: "Ink & Paper" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Dock" })).getByRole("radio", { name: "Arena" }));
    expect(screen.getByText(/^Mixed from Ink & Paper, .*Arena/)).toBeTruthy();
    for (const g of ["Wallpaper", "Colours", "Font", "Dock", "Clock"]) expect(within(screen.getByRole("radiogroup", { name: g })).getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Surprise me" }));
    for (const g of ["Wallpaper", "Colours", "Font", "Dock", "Clock"]) expect(within(screen.getByRole("radiogroup", { name: g })).getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked), g).toHaveLength(1);
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Dock" })).getByRole("radio", { name: "Arena" }));
    expect(await screen.findByText("This wallpaper can't be read here, so nothing was checked.")).toBeTruthy();
    const name = screen.getByRole("textbox", { name: "Name your mix" });
    fireEvent.change(name, { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Use this mix" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Use 1 to 40 characters, with no tabs or line breaks.")).toBeTruthy();
    fireEvent.change(name, { target: { value: "Rainy Sunday " } });
    fireEvent.click(screen.getByRole("button", { name: "Use this mix" }));
    expect(screen.getByText("apply page")).toBeTruthy();
    const d = useDraft.getState().draft;
    expect(d.components.find((c) => c.type === "dock")).toEqual(TEMPLATES.find((t) => t.metadata.id === "arena")!.components.find((c) => c.type === "dock"));
    expect(d.metadata.id).toMatch(/^my-mix-[a-z0-9]+$/);
    expect(d.metadata.name).toBe("Rainy Sunday");
    useDraft.getState().back();
    expect(useDraft.getState().draft.metadata.name).not.toBe("My mix"); // Undo brings back the theme before
  });
});
