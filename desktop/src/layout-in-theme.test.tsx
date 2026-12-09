import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { checkTheme, settleVersion } from "./schema/theme";
import { inside } from "./inside";
import { useLayout } from "./layouts";
import { useScreenFit } from "./screen-fit";
import { templateById, useDraft } from "./theme-state";
import { SETTINGS } from "./settings-index";

const base = () => structuredClone(templateById("cloud-nine"));
const layoutOf = () => useDraft.getState().draft.layout;

describe("a window layout in the theme", () => {
  beforeEach(() => {
    localStorage.clear();
    useLayout.setState({ id: "side", gap: 8 });
    useScreenFit.setState({ shape: "16:9", scale: 1.5 });
    useDraft.setState({ baseId: "cloud-nine", draft: base(), undo: null, parkedClock: null, past: [], future: [] });
  });
  afterEach(cleanup);

  const open = async () => {
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/layouts"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Layouts" });
    return screen.getByRole("switch", { name: "Save this layout with the theme" }) as HTMLInputElement;
  };

  it("is off by default, and the theme has no layout", async () => {
    const sw = await open();
    expect(sw.checked).toBe(false);
    expect(layoutOf()).toBeUndefined();
    expect(useDraft.getState().draft.schemaVersion).toBeLessThan(6);
  });

  it("writes the picked layout and gap into the theme when on, and settles at version 6", async () => {
    const sw = await open();
    fireEvent.click(sw);
    expect(layoutOf()).toEqual({ id: "side", gap: 8 });
    expect(useDraft.getState().draft.schemaVersion).toBe(6);
    expect(checkTheme(useDraft.getState().draft).ok).toBe(true);
  });

  it("saves the pick that is showing, not a default", async () => {
    useLayout.setState({ id: "stack", gap: 16 });
    fireEvent.click(await open());
    expect(layoutOf()).toEqual({ id: "stack", gap: 16 });
  });

  it("follows the pick and the gap while on", async () => {
    fireEvent.click(await open());
    fireEvent.click(screen.getByRole("radio", { name: /Grid of four/ }));
    expect(layoutOf()).toEqual({ id: "grid", gap: 8 });
    fireEvent.click(screen.getByRole("radio", { name: "Roomy" }));
    expect(layoutOf()).toEqual({ id: "grid", gap: 16 });
  });

  it("leaves the theme alone when a pick is made while off", async () => {
    await open();
    fireEvent.click(screen.getByRole("radio", { name: /Grid of four/ }));
    expect(layoutOf()).toBeUndefined();
    expect(useLayout.getState().id).toBe("grid");
  });

  it("removes it when turned off, and the version falls back", async () => {
    const sw = await open();
    fireEvent.click(sw);
    fireEvent.click(sw);
    expect("layout" in useDraft.getState().draft).toBe(false);
    expect(useDraft.getState().draft.schemaVersion).toBeLessThan(6);
  });

  it("undoes in one step", async () => {
    fireEvent.click(await open());
    act(() => useDraft.getState().back());
    expect(layoutOf()).toBeUndefined();
    expect(useDraft.getState().draft.schemaVersion).toBeLessThan(6);
  });

  it("gives 6 only when it is on (settleVersion)", () => {
    const t = base();
    expect(settleVersion(t).schemaVersion).toBeLessThan(6);
    t.layout = { id: "grid", gap: 0 };
    expect(settleVersion(t).schemaVersion).toBe(6);
    delete t.layout;
    expect(settleVersion(t).schemaVersion).toBeLessThan(6);
  });

  it("shows a theme's own layout and gap as the pick, without touching the local choice", async () => {
    useLayout.setState({ id: "stack", gap: 0 });
    const t = base(); t.layout = { id: "three", gap: 16 }; settleVersion(t);
    useDraft.getState().open("cloud-nine", t);
    const sw = await open();
    expect((screen.getByRole("radio", { name: /Three columns/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "Roomy" }) as HTMLInputElement).checked).toBe(true);
    expect(document.querySelector('[data-layout="three"]')).toBeTruthy();
    expect(sw.checked).toBe(true);
    expect(useLayout.getState()).toMatchObject({ id: "stack", gap: 0 });
  });

  it("keeps the local pick for a theme without a layout", async () => {
    useLayout.setState({ id: "stack", gap: 0 });
    const sw = await open();
    expect((screen.getByRole("radio", { name: /Main and a stack/ }) as HTMLInputElement).checked).toBe(true);
    expect(sw.checked).toBe(false);
  });

  it("brings the local pick back on a theme without a layout", async () => {
    useLayout.setState({ id: "stack", gap: 0 });
    const t = base(); t.layout = { id: "three", gap: 16 }; settleVersion(t);
    useDraft.getState().open("cloud-nine", t);
    await open();
    act(() => useDraft.getState().pick("midnight-city"));
    expect(document.querySelector('[data-layout="stack"]')).toBeTruthy();
  });

  it("names the window layout in the theme summary", () => {
    const t = base();
    expect(inside(t).parts).not.toContain("Window layout");
    t.layout = { id: "focus", gap: 8 };
    expect(inside(t).parts).toContain("Window layout");
  });

  it("can be found with Ctrl+K", () => {
    expect(SETTINGS.find((x) => x.row === "Save this layout with the theme")).toMatchObject({ page: "layouts" });
  });
});
