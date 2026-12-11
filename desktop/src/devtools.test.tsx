import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), past: [], future: [] }); useLibrary.setState({ items: [] }); });
afterEach(cleanup);

describe("Developer tools", () => {
  it("checks pasted files like an import, names the field, and changes nothing", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/devtools"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Developer tools" });
    expect(screen.getByLabelText("Theme file JSON, read only").textContent).toContain('"midnight-city"');

    const box = screen.getByLabelText("Theme file to check");
    fireEvent.change(box, { target: { value: JSON.stringify(templateById("arena")) } });
    expect(screen.getByText(/It will import without problems/)).toBeTruthy();

    const bad = structuredClone(templateById("arena")) as unknown as { components: { props: { iconSize: number } }[] };
    bad.components[0].props.iconSize = 500;
    fireEvent.change(box, { target: { value: JSON.stringify(bad) } });
    expect(screen.getByText(/components\.\d\.props\.iconSize/)).toBeTruthy();
    fireEvent.change(box, { target: { value: "{" } });
    expect(screen.getByText(/not valid JSON/)).toBeTruthy();

    expect(useLibrary.getState().items).toHaveLength(0);
    expect(useDraft.getState().past).toHaveLength(0);
  });
});

describe("Typography", () => {
  it("puts the font where the clock reads it, by click and by arrow key", async () => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/typography"] })} />);
    await screen.findByRole("heading", { level: 1, name: "Typography" });
    const ui = () => useDraft.getState().draft.designTokens.typography.ui;
    fireEvent.click(screen.getByRole("radio", { name: /Serif/ }));
    expect(ui()).toBe("serif");
    fireEvent.keyDown(screen.getByRole("radiogroup", { name: "Font" }), { key: "ArrowRight" });
    expect(ui()).toBe("mono");
    expect(useDraft.getState().past).toHaveLength(2); // each pick can be undone
  });
});
