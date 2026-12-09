import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Theme } from "./schema/theme";
import { diagnostics } from "./diagnostics";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import everyPart from "../resources/theme-fixtures/valid/format-2-every-part.json";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => {
  localStorage.setItem("crackedui.welcome", "done");
  useLibrary.setState({ items: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

const bs = String.fromCharCode(92);
/** A theme full of things that could identify someone. */
function personal(): Theme {
  const t = structuredClone(everyPart) as unknown as Theme;
  t.metadata = { ...t.metadata, id: "marta-rossi-desk", name: "Marta Rossi desk", author: "Marta Rossi", description: "For my flat in Mestre" };
  t.assets[0].file = "marta-holiday-2026.jpg";
  t.assets[1].file = "marta-arrow.cur";
  for (const c of t.components) if (c.type === "dock" || c.type === "start") c.props.pinned = [{ name: "Payroll", path: `C:${bs}Users${bs}marta${bs}payroll.exe` }];
  return t;
}
const SECRETS = ["Marta", "marta", "Rossi", "Mestre", "holiday", ".jpg", ".cur", ".ani", ".wav", "Payroll", "payroll", `${bs}Users`, `C:${bs}`, "midnight-city.jpg"];

describe("copy diagnostics", () => {
  it("says what a bug report needs and nothing that names a person, a file or a folder", () => {
    const t = personal();
    const text = diagnostics({ version: "0.1.0", sys: { os: "Windows 11", arch: "x86_64", webview: "131.0", app: "0.1.0" }, mode: "dark", draft: t, baseId: "midnight-city",
      library: [{ id: t.metadata.id, baseId: "midnight-city", savedAt: 1, theme: t, versions: [{ savedAt: 0, theme: t }] }], screen: { w: 1280, h: 800, scale: 1.25 } });
    for (const s of SECRETS) expect(text).not.toContain(s);
    expect(text).toContain("CrackedUI 0.1.0");
    expect(text).toContain("Running in: Windows 11 x86_64, WebView 131.0");
    expect(text).toContain("Theme: a saved theme, started from Midnight City");
    expect(text).toContain("Theme check: passes");
    expect(text).toContain("Pinned apps: 2");
    expect(text).toContain("Library: 1 theme, 1 earlier versions");
  });

  it("a broken theme gives a count of problems, never the messages, which can quote values", () => {
    const t = personal(); t.designTokens.color.accent = "marta-not-a-colour";
    const text = diagnostics({ version: "0.1.0", sys: null, mode: "light", draft: t, baseId: "midnight-city", library: [] });
    expect(text).toMatch(/Theme check: \d+ problems?/);
    for (const s of SECRETS) expect(text).not.toContain(s);
    expect(text).toContain("Running in: browser preview");
  });

  it("Settings shows exactly what gets copied, then copies it", async () => {
    const written: string[] = [];
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (s: string) => { written.push(s); return Promise.resolve(); } }, configurable: true });
    useDraft.setState({ draft: personal() });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "See what gets copied" }));
    const shown = screen.getByLabelText("Diagnostics text").textContent!;
    fireEvent.click(screen.getByRole("button", { name: "Copy diagnostics" }));
    await waitFor(() => expect(screen.getByText("Copied. Paste it into your bug report.")).toBeTruthy());
    expect(written).toEqual([shown]);
    for (const s of SECRETS) expect(shown).not.toContain(s);
  });

  it("with no clipboard at all, it shows the text to copy by hand", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Copy diagnostics" }));
    await waitFor(() => expect(screen.getByText("Couldn't copy. Select the text below and copy it.")).toBeTruthy());
    expect(screen.getByLabelText("Diagnostics text").textContent).toContain("CrackedUI");
  });
});
