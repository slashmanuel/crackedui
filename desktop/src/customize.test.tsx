import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { act } from "react";
import { checkTheme } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";

beforeAll(() => {
  window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
});

// the theme store is shared by every page, so each test starts from a clean Midnight City
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null }); });
afterEach(cleanup);
const open = async (path: string) => {
  const { routes } = await import("./App");
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return router;
};

// whatever the controls do, the file Quick edit writes must pass the same check an imported file does
const themeFile = () => JSON.parse(screen.getByLabelText("Theme file JSON").textContent!);

describe("Quick edit", () => {
  it("the shared toolbar: Undo puts the hex box back, and Save's answer is on screen", async () => {
    useDraft.setState({ past: [], future: [] });
    await open("/customize");
    fireEvent.change(screen.getByLabelText("Accent colour as hex"), { target: { value: "#ff8800" } });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect((screen.getByLabelText("Accent colour as hex") as HTMLInputElement).value).toBe(templateById("midnight-city").designTokens.color.accent);
    fireEvent.click(screen.getByRole("button", { name: "Save to library" }));
    fireEvent.change(screen.getByLabelText("Name for this theme"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const said = await screen.findByText(/name/i, { selector: "[role=status] span" });
    expect(said.closest("[role=status]")!.className).not.toContain("sr-only");
  });

  it("keeps the theme file valid through every control", async () => {
    await open("/customize");

    fireEvent.click(screen.getByRole("radio", { name: "Left" }));
    fireEvent.change(screen.getByLabelText("Dock icon size"), { target: { value: "80" } });
    fireEvent.change(screen.getByLabelText("Accent colour as hex"), { target: { value: "#ff8800" } });
    fireEvent.click(screen.getByRole("radio", { name: "12-hour" }));
    fireEvent.change(screen.getByLabelText("Clock position"), { target: { value: "center" } });
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Wallpaper" })).getByRole("radio", { name: "Ink & Paper" }));
    let t = themeFile();
    expect(checkTheme(t)).toMatchObject({ ok: true });
    const dock = t.components.find((c: { type: string }) => c.type === "dock");
    expect(dock.frame).toEqual({ anchor: "center-left", x: 12, y: 0, width: 104, height: "auto" });
    expect(t.designTokens.color.accent).toBe("#ff8800");
    expect(t.assets[0].file).toBe("ink-paper.jpg");

    // switching the clock off and on brings back its settings, not the template's
    fireEvent.click(screen.getByRole("switch", { name: "Show the clock" }));
    expect(checkTheme(themeFile())).toMatchObject({ ok: true });
    expect(themeFile().components.some((c: { type: string }) => c.type === "clock")).toBe(false);
    fireEvent.click(screen.getByRole("switch", { name: "Show the clock" }));
    t = themeFile();
    const clock = t.components.find((c: { type: string }) => c.type === "clock");
    expect(clock.frame.anchor).toBe("center");
    expect(clock.props.hour12).toBe(true);
    expect(checkTheme(t)).toMatchObject({ ok: true });
  });

  it("keeps edits when you leave the page and come back, and saves them", async () => {
    const router = await open("/customize");
    fireEvent.click(screen.getByRole("radio", { name: "Right" }));
    await act(() => router.navigate("/dashboard"));
    expect(await screen.findByText("Your copy of Midnight City, with your changes.")).toBeTruthy();
    expect(screen.getByText(/On the right/)).toBeTruthy();
    await act(() => router.navigate("/customize"));
    expect((screen.getByRole("radio", { name: "Right" }) as HTMLInputElement).checked).toBe(true);
    const saved = JSON.parse(localStorage.getItem("draft-theme")!);
    expect(saved.baseId).toBe("midnight-city");
    expect(checkTheme(saved.draft)).toMatchObject({ ok: true });
  });
});

describe("the preview", () => {
  it("draws empty dock slots as soft tiles, never dashed, and sizes the date from the clock", async () => {
    const { Preview } = await import("./customize");
    const t = templateById("midnight-city"), clock = t.components.find((c) => c.type === "clock")!;
    const { container, rerender } = render(<Preview t={t} />);
    const slots = [...container.querySelectorAll<HTMLElement>('[data-part="dock"] > span:not([aria-hidden])')];
    expect(slots.length).toBe(5);
    for (const s of slots) { expect(s.getAttribute("style")).not.toMatch(/dashed/); expect(s.getAttribute("style")).toMatch(/box-shadow/); }
    const style = () => container.querySelector("[data-date]")!.getAttribute("style")! + container.querySelector("[data-date] > div")!.getAttribute("style")!;
    const h = clock.frame.height as number, at = (n: number) => Math.round(19200 / (n * 0.46));
    expect(style()).toContain(`99900cqw - ${at(h) * 999}px`); // jsdom folds (100cqw - N px) * 999; // hides in a preview too small for a 15 px time
    expect(style()).toMatch(/max\(9px, /);
    rerender(<Preview t={{ ...t, components: t.components.map((c) => c === clock ? { ...c, frame: { ...c.frame, height: h * 2 } } : c) } as typeof t} />);
    expect(style()).toContain(`99900cqw - ${at(h * 2) * 999}px`); // a bigger clock keeps its date in smaller previews
  });
});

describe("Dashboard templates", () => {
  it("switches template and can undo the switch, edits included", async () => {
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ff8800"; });
    await open("/dashboard");
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Start from a template" })).getByRole("radio", { name: "Arena" }));
    expect(useDraft.getState().baseId).toBe("arena");
    expect(screen.getByRole("heading", { level: 2, name: "Arena" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(useDraft.getState().baseId).toBe("midnight-city");
    expect(useDraft.getState().draft.designTokens.color.accent).toBe("#ff8800");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("starts fresh when the saved theme fails the check", async () => {
    localStorage.setItem("draft-theme", JSON.stringify({ baseId: "arena", draft: { format: "nope" } }));
    const { loadDraft } = await import("./theme-state");
    expect(loadDraft().baseId).toBe("midnight-city");
  });
});

describe("saving from Quick edit", () => {
  it("names the theme and puts it in the library without leaving the page", async () => {
    useLibrary.setState({ items: [] });
    await open("/customize");
    act(() => useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ff7a59"; }));
    fireEvent.click(screen.getByRole("button", { name: "Save to library" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name for this theme" }), { target: { value: "Night work" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(useLibrary.getState().items).toHaveLength(1);
    expect(useLibrary.getState().items[0].theme.designTokens.color.accent).toBe("#ff7a59");
    expect(await screen.findByText(/Saved .*Night work.* to your library/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Saved" })).toBeTruthy();
  });
});

describe("starting again in Quick edit", () => {
  it("has one reset button that names the theme being edited, and a reset can be taken back", async () => {
    await open("/customize");
    act(() => { useDraft.getState().pick("ink-paper"); }); // a template kept from the Dashboard
    expect(screen.queryByRole("button", { name: /^Back to/ })).toBeNull(); // no button naming the theme you left
    const reset = screen.getByRole("button", { name: "Reset to Ink & Paper" }) as HTMLButtonElement;
    expect(reset.disabled).toBe(true); // nothing to reset yet
    act(() => { useDraft.getState().edit((d) => { d.designTokens.color.accent = "#3f5a7a"; }); });
    fireEvent.click(screen.getByRole("button", { name: "Reset to Ink & Paper" }));
    expect(useDraft.getState().draft.designTokens.color.accent).not.toBe("#3f5a7a");
    expect(screen.queryByRole("button", { name: /^Reset to/ })).toBeNull(); // the same spot now offers the way back
    fireEvent.click(screen.getByRole("button", { name: "Undo reset" }));
    expect(useDraft.getState().draft.designTokens.color.accent).toBe("#3f5a7a");
    expect(screen.getByRole("button", { name: "Reset to Ink & Paper" })).toBeTruthy();
  });
});
