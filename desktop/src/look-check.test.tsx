import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { checkTheme, resolve, type Theme } from "./schema/theme";
import { clockRect, findings, mostlyReaches, rgb, standOut, swatchNames, takeAccent, wallAccents } from "./look-check";
import * as fit from "./dock-fit";
import { forgetLook, LookCheck } from "./look-check-card";
import { ratio } from "./dock-fit";
import { templateById, useDraft } from "./theme-state";
import { fromHsl } from "./moods";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const fixtures = import.meta.glob("../resources/theme-fixtures/valid/*.json", { eager: true, import: "default" }) as Record<string, Theme>;
const every = () => structuredClone(Object.entries(fixtures).find(([k]) => k.endsWith("/format-3-every-part.json"))![1]);
/** A tenth-size screen (128 × 72) painted by a function of the pixel. */
const screenOf = (paint: (x: number, y: number) => number[]) => {
  const data = new Uint8ClampedArray(128 * 72 * 4);
  for (let y = 0; y < 72; y++) for (let x = 0; x < 128; x++) data.set([...paint(x, y), 255], (y * 128 + x) * 4);
  return { width: 128, height: 72, data } as ImageData;
};
const plain = (c: number[]) => screenOf(() => c);
const fix = (t: Theme, id: string, s: ImageData) => { const f = findings(t, s).find((x) => x.id === id)!; const d = structuredClone(t); f.fix!.apply(d); return d; };

describe("look check", () => {
  it("judges text by what 80% of the picture behind it allows, and finds the nearest colour that stands out", () => {
    expect(mostlyReaches("#ffffff", Array(10).fill([255, 255, 255]))).toBeCloseTo(1);
    expect(mostlyReaches("#ffffff", [...Array(9).fill([0, 0, 0]), [255, 255, 255]])).toBeGreaterThan(20); // one bright pixel doesn't sink it
    expect(mostlyReaches("#ffffff", [...Array(3).fill([255, 255, 255]), ...Array(7).fill([0, 0, 0])])).toBeCloseTo(1); // a busy patch does
    const c = standOut("#7a7a7a", [128, 128, 128], 3)!;
    expect(ratio(rgb(c), [128, 128, 128])).toBeGreaterThanOrEqual(3);
    expect(standOut("#7a7a7a", [128, 128, 128], 30)).toBeNull();
  });

  it("finds the clock where the preview draws it, from any corner", () => {
    const t = every(), clock = t.components.find((c) => c.type === "clock")!;
    clock.frame = { anchor: "top-left", x: 32, y: 32, width: 240, height: 96 };
    expect(clockRect(t)).toEqual({ x: 32, y: 32, w: 240, h: 96 });
    clock.frame = { anchor: "bottom-right", x: -32, y: -48, width: 240, height: 96 };
    expect(clockRect(t)).toEqual({ x: 1280 - 32 - 240, y: 720 - 48 - 96, w: 240, h: 96 });
    clock.frame = { anchor: "center", x: 0, y: 0, width: 200, height: 100 };
    expect(clockRect(t)).toEqual({ x: 540, y: 310, w: 200, h: 100 });
  });

  it("a light clock on a light picture gets one fix that makes only the clock dark, and then passes", () => {
    const t = every(), s = plain([245, 245, 245]);
    const f = findings(t, s).find((x) => x.id === "clock")!;
    expect(f.ok).toBe(false);
    expect(f.say).toMatch(/hard to read.*it needs 3:1/);
    expect(f.fix!.label).toBe("Make the clock near-black");
    const d = fix(t, "clock", s);
    expect(d.designTokens.color.text).toBe(t.designTokens.color.text); // the shared text colour stays for everything else
    expect(findings(d, s).find((x) => x.id === "clock")!.ok).toBe(true);
    expect(checkTheme(d).ok).toBe(true);
  });

  it("dock icons that barely show get an accent that stands out, through the token so every part on it follows", () => {
    const t = every(), s = plain([10, 15, 25]);
    t.designTokens.color.accent = "#101828"; // nearly the dock's own colour
    const f = findings(t, s).find((x) => x.id === "dock")!;
    expect(f.ok).toBe(false);
    const d = fix(t, "dock", s);
    expect(d.designTokens.color.accent).not.toBe("#101828");
    expect(resolve(d, d.components.find((c) => c.type === "taskbar")!.style.accent)).toBe(d.designTokens.color.accent); // linked parts follow
    expect(findings(d, s).find((x) => x.id === "dock")!.ok).toBe(true);
    expect(checkTheme(d).ok).toBe(true);
  });

  it("taskbar and widget text that is hard to read is fixed on those parts alone", () => {
    const t = every(), s = plain([10, 15, 25]);
    const bar = t.components.find((c) => c.type === "taskbar")!, w = t.components.find((c) => c.type === "widget")!;
    (bar.style as Record<string, string>).text = "#1a2030";
    t.designTokens.color.text = "#1a2030"; // the widget's text links here, so its panel and text match
    const found = findings(t, s);
    expect(found.find((x) => x.id === "taskbar")!.ok).toBe(false);
    expect(found.find((x) => x.id === "widgets")!.say).toMatch(/one widget/);
    const d = fix(fix(t, "taskbar", s), "widgets", s);
    expect((d.components.find((c) => c.id === bar.id)!.style as Record<string, string>).text).toBe("#ffffff");
    expect((d.components.find((c) => c.id === w.id)!.style as Record<string, string>).text).toBe("#ffffff");
    expect(d.designTokens.color.text).toBe("#1a2030");
    expect(findings(d, s).filter((x) => !x.ok && x.id !== "clock")).toEqual([]);
  });

  it("more than two fonts gets one fix that uses the most common one (the clock's on a tie), through its token where there is one", () => {
    const t = every(); // clock: the ui token, launcher: system, widget: handwritten
    t.designTokens.typography.ui = "mono";
    const f = findings(t, null).find((x) => x.id === "fonts")!;
    expect(f.say).toBe("It uses 3 fonts: Cascadia Code, Segoe UI and Caveat. A theme looks calmer with one or two.");
    expect(f.fix!.label).toBe("Use Cascadia Code for all of them");
    const d = structuredClone(t); f.fix!.apply(d);
    expect(d.components.filter((c) => "font" in c.style).map((c) => (c.style as Record<string, string>).font)).toEqual(["{typography.ui}", "{typography.ui}", "{typography.ui}"]);
    expect(findings(d, null).find((x) => x.id === "fonts")!.say).toBe("One font, Cascadia Code, throughout.");
    expect(checkTheme(d).ok).toBe(true);
    // a clear majority wins over the clock: two widgets on Caveat, the launcher on Segoe UI, the clock on Cascadia Code
    const m = every();
    (m.components.find((c) => c.type === "clock")!.style as Record<string, string>).font = "mono";
    m.components.push({ ...structuredClone(m.components.find((c) => c.type === "widget")!), id: "weather-2" });
    expect(findings(m, null).find((x) => x.id === "fonts")!.fix!.label).toBe("Use Caveat for all of them");
  });

  it("without readable pixels it doesn't judge the clock or the dock", () => {
    expect(findings(every(), null).map((f) => f.id)).not.toContain("clock");
    expect(findings(every(), null).map((f) => f.id)).not.toContain("dock");
  });

  it("takes accents from the picture's own colours, each standing out on the dock; a picture with no colour gives none", () => {
    const t = every(), s = screenOf((x) => (x < 64 ? [200, 40, 40] : [40, 70, 210]));
    const got = wallAccents(t, s);
    expect(got).toHaveLength(2);
    const hues = got.map((h) => { const [r, , b] = rgb(h); return r > b ? "red" : "blue"; }).sort();
    expect(hues).toEqual(["blue", "red"]);
    for (const h of got) { const d = structuredClone(t); takeAccent(d, h); expect(findings(d, s).find((x) => x.id === "dock")!.ok).toBe(true); } // 3:1 as the dock check measures it
    expect(wallAccents(t, screenOf((x, y) => [(x + y) % 255, (x + y) % 255, (x + y) % 255]))).toEqual([]);
    const d = structuredClone(t); takeAccent(d, got[0]);
    expect(d.designTokens.color.accent).toBe(got[0]);
    expect(checkTheme(d).ok).toBe(true);
  });
});

describe("look check, edge cases", () => {
  it("a widget on a middle-grey panel gets no fix button that can't work, and says what to change instead", () => {
    const t = every(), w = t.components.find((c) => c.type === "widget")!;
    (w.style as Record<string, string>).background = "#777777";
    (w.style as Record<string, string>).text = "#888888";
    const f = findings(t, null).find((x) => x.id === "widgets")!;
    expect(f.ok).toBe(false);
    expect(f.fix).toBeUndefined();
    expect(f.say).toMatch(/change the panel colour on the Widgets page/);
  });

  it("a theme with no clock, dock, taskbar or widgets doesn't break it", () => {
    const t = every();
    t.components = t.components.filter((c) => c.type === "launcher");
    expect(() => findings(t, plain([20, 20, 20]))).not.toThrow();
    expect(findings(t, plain([20, 20, 20])).map((f) => f.id)).toEqual(["fonts"]);
    expect(() => wallAccents(t, screenOf((x) => (x < 64 ? [200, 40, 40] : [40, 70, 210])))).not.toThrow();
  });

  it("two swatches that would share a name also say their colour code", () => {
    expect(swatchNames(["#2e9e3e", "#3fbf4f", "#3060d0"])).toEqual(["Green, #2e9e3e", "Green, #3fbf4f", "Blue"]);
  });
});

describe("look check card", () => {
  beforeEach(() => { forgetLook(); localStorage.clear(); useDraft.setState({ baseId: "cloud-nine", draft: templateById("cloud-nine"), undo: null, parkedClock: null, past: [], future: [] }); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("lists problems first with their fix, and one press is one undo step that clears the problem", async () => {
    vi.spyOn(fit, "screenPixels").mockResolvedValue(plain([250, 240, 250]));
    const d = structuredClone(templateById("cloud-nine")); d.designTokens.color.accent = "#ff6fb5"; // Cloud Nine's old pale pink: dock icons at 2.4:1, a problem to fix
    useDraft.setState({ draft: d });
    render(<LookCheck />);
    const card = await screen.findByRole("region", { name: "Look check" });
    await within(card).findByText(/could look better/);
    expect(card.querySelector("details")).toBeNull(); // something to fix: the whole card shows
    const rows = card.querySelectorAll("li");
    expect(rows[0].dataset.ok).toBe("false");
    const fixIt = within(rows[0]).getByRole("button");
    const steps = useDraft.getState().past.length;
    await act(async () => { fireEvent.click(fixIt); await new Promise((r) => requestAnimationFrame(r)); });
    expect(useDraft.getState().past.length).toBe(steps + 1);
    expect(await within(card).findByText(/Nothing to fix/)).toBeTruthy();
    expect(within(card).getByRole("status").textContent).toMatch(/^Made the dock icons stand out\. Nothing to fix/); // said, not silent
    expect(document.activeElement).toBe(within(card).getByRole("heading", { name: "Look check" })); // focus stays in the card
    const folded = card.querySelector("details")!; // nothing to fix: one line, the checks a press away
    expect(folded.open).toBe(false);
    expect(folded.querySelector("summary")!.textContent).toMatch(/^Show the \d+ checks/);
    expect(folded.querySelectorAll("li[data-ok=true]").length).toBe(card.querySelectorAll("li").length);
  });

  it("coming back to the Dashboard reuses the last read of the wallpaper, so it opens with its answer and no second read", async () => {
    const read = vi.spyOn(fit, "screenPixels").mockResolvedValue(plain([250, 240, 250]));
    const first = render(<LookCheck />);
    await within(await screen.findByRole("region", { name: "Look check" })).findByText(/Nothing to fix|could look better/);
    first.unmount();
    render(<LookCheck />);
    expect(within(screen.getByRole("region", { name: "Look check" })).queryByText(/Checking/)).toBeNull(); // the answer is there on the first draw
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("Cloud Nine's own dock passes the edit bar's check: its pink reaches 3:1 on the dock as drawn (9 Dec 2026, was 2.4:1)", () => {
    const t = templateById("cloud-nine"), c = t.designTokens.color;
    const under = [212, 160, 183]; // its wallpaper under the dock, measured in Chrome with under() on 9 Dec 2026
    const dock = rgb(c.surface).map((v, i) => v * 0.8 + under[i] * 0.2); // as useDockContrast draws it: the surface at 80%
    expect(ratio(rgb(c.accent), dock)).toBeGreaterThanOrEqual(3);
    expect(findings(t, plain([250, 240, 250])).find((f) => f.id === "dock")!.ok).toBe(true);
  });

  it("offers the wallpaper's own colours as accents, names them for screen readers, and marks the one in use", async () => {
    vi.spyOn(fit, "screenPixels").mockResolvedValue(screenOf((x) => (x < 64 ? [200, 40, 40] : [40, 70, 210])));
    render(<LookCheck />);
    const group = await screen.findByRole("group", { name: /Accents taken from your wallpaper/ });
    const [first] = within(group).getAllByRole("button");
    expect(first.getAttribute("aria-label")).toMatch(/red|blue|pink|violet|indigo/i);
    expect(first.getAttribute("aria-pressed")).toBe("false");
    await act(async () => { fireEvent.click(first); });
    expect(within(group).getAllByRole("button")[0].getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the shape of the line that's coming during the first read, hidden from screen readers, which hear the status", async () => {
    let done!: (v: ImageData) => void;
    vi.spyOn(fit, "screenPixels").mockReturnValue(new Promise((r) => { done = r; }));
    render(<LookCheck />);
    const card = await screen.findByRole("region", { name: "Look check" });
    const bone = card.querySelector("[data-skeleton]")!;
    expect(bone.getAttribute("aria-hidden")).toBe("true");
    expect(within(card).getByRole("status").textContent).toMatch(/Reading the wallpaper/);
    await act(async () => { done(plain([250, 240, 250])); });
    expect(card.querySelector("[data-skeleton]")).toBeNull();
  });

  it("stays one line while a new wallpaper is read, and an opened list stays open", async () => {
    vi.spyOn(fit, "screenPixels").mockResolvedValueOnce(plain([20, 22, 40])).mockReturnValue(new Promise(() => {})); // the second read never ends
    useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city") });
    render(<LookCheck />);
    const card = await screen.findByRole("region", { name: "Look check" });
    await within(card).findByText(/Nothing to fix/);
    const fold = card.querySelector("details")!;
    fold.open = true;
    await act(async () => { useDraft.getState().edit((d) => { d.displays[0].wallpaper.fit = "contain"; }); });
    expect(within(card).getByRole("status").textContent).toMatch(/Reading the wallpaper/);
    expect(card.querySelector("details")).toBe(fold); // the same element, still open, no full card in between
    expect(fold.open).toBe(true);
    expect(card.querySelector("ul")).toBeNull(); // no empty list under the line while reading
    expect(card.querySelector("[data-skeleton]")).toBeNull(); // the loading bar only shows before the first result
  });

  it("says so when the wallpaper can't be read, instead of judging the clock and the dock", async () => {
    vi.spyOn(fit, "screenPixels").mockResolvedValue(null);
    render(<LookCheck />);
    expect(await screen.findByText(/pixels can't be read, so only panel text and fonts were checked/)).toBeTruthy();
    expect(document.querySelector('[data-look="clock"]')).toBeNull();
  });
});

describe("look check, accent colours", () => {
  const mocha = () => templateById("catppuccin-mocha"); // a palette of many colours, each widget on its own one: a choice, not a clash
  const own = (from: Theme, type: string, hex: string) => { const t = structuredClone(from), c = t.components.find((x) => x.type === type)!; (c.style as Record<string, string>).accent = hex; return t; }; // a copy: templates are shared
  const accents = (t: Theme) => findings(t, null).find((f) => f.id === "accents");

  it("leaves every template alone, Catppuccin's many colours included", () => {
    for (const id of ["arena", "catppuccin-mocha", "cloud-nine", "ink-paper", "lofi-room", "midnight-city", "study-os"]) expect(accents(templateById(id))).toBeUndefined();
  });

  it("names a part whose own accent is from outside the palette, and links it back to the theme's accent", () => {
    const t = own(templateById("midnight-city"), "dock", "#e5484d"); // a cyan theme, a red dock
    const f = accents(t)!;
    expect(f.say).toBe("The red accent on the dock matches none of the theme's colours, so it can look out of place.");
    expect(f.fix!.label).toBe("Use the theme's accent on the dock");
    const d = structuredClone(t); f.fix!.apply(d);
    expect(d.components.find((x) => x.type === "dock")!.style.accent).toBe("{color.accent}");
    expect(accents(d)).toBeUndefined();
  });

  it("names several parts at once, and only those", () => {
    const t = own(own(mocha(), "launcher", "#d4c400"), "start", "#20c0b0"); // yellow and teal: Catppuccin has neither
    const f = accents(t)!;
    expect(f.say).toBe("The launcher and the start panel have accents that match none of the theme's colours (yellow and teal), so they can look out of place.");
    const d = structuredClone(t); f.fix!.apply(d);
    expect(resolve(d, (d.components.find((x) => x.id === "weather")!.style as Record<string, string>).accent)).toBe("#fab387"); // peach kept
    expect(accents(d)).toBeUndefined();
  });

  it("names quick settings without a stray 's, and points to Studio when there's no accent to link to", () => {
    const t = own(mocha(), "tray", "#d4c400");
    expect(accents(t)!.say).toBe("The yellow accent on the quick settings matches none of the theme's colours, so it can look out of place.");
    delete (t.designTokens.color as Record<string, string>).accent;
    for (const c of t.components) if ((c.style as Record<string, string>).accent === "{color.accent}") (c.style as Record<string, string>).accent = "#cba6f7";
    expect(accents(t)!.say).toMatch(/ Pick its colour in Studio\.$/);
    expect(accents(t)!.fix).toBeUndefined();
  });

  it("counts a colour a few degrees off a palette colour as that colour, even across a name boundary", () => {
    const t = templateById("midnight-city"), [h, sat, l] = [197, 1, 0.68]; // its accent, #5cd2ff
    const near = (deg: number) => { const c = structuredClone(t); (c.components.find((x) => x.type === "dock")!.style as Record<string, string>).accent = fromHsl([h + deg, sat, l]); return c; };
    expect(accents(near(18))).toBeUndefined(); // 215 degrees: past the cyan/blue name line, still beside the accent
    expect(accents(near(60))).toBeDefined();
  });

  it("lets an own colour pass when the palette has its family, and never counts greys", () => {
    expect(accents(own(templateById("midnight-city"), "dock", "#2bb5e8"))).toBeUndefined(); // another cyan
    expect(accents(own(templateById("midnight-city"), "dock", "#8a8a8a"))).toBeUndefined();
  });
});
