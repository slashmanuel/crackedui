import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { checkTheme } from "./schema/theme";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/widgets"] })} />);
  await screen.findByRole("heading", { level: 1 });
  return r;
}
const widgets = () => useDraft.getState().draft.components.filter((c) => c.type === "widget");
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${name}`) }));

describe("the Widgets page", () => {
  it("starts on the clock, and arrow keys move between kinds", async () => {
    await open();
    expect(screen.getByRole("tab", { name: /^Clock/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel", { name: /^Clock/ })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("tab", { name: /^Clock/ }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Weather" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Weather" }));
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(screen.getByRole("tab", { name: "From a link" }).getAttribute("aria-selected")).toBe("true");
  });

  it("picking a look adds the widget, in a theme that still checks out, and it shows on the preview", async () => {
    const { container } = await open();
    tab("Countdown");
    fireEvent.click(screen.getByRole("radio", { name: /^Bold/ }));
    expect(widgets()).toHaveLength(1);
    const w = widgets()[0];
    expect(w.type === "widget" && w.props).toMatchObject({ kind: "countdown", look: "bold", label: "Holiday" });
    expect(checkTheme(useDraft.getState().draft).ok).toBe(true);
    expect(container.querySelector('[data-part="widget"][data-widget="countdown"]')).toBeTruthy();
    // the look cards now change the look instead of adding a second one
    fireEvent.click(screen.getByRole("radio", { name: /^Small/ }));
    expect(widgets()).toHaveLength(1);
    expect(widgets()[0].type === "widget" && widgets()[0].props.look).toBe("small");
  });

  it("settings change the widget, and Remove takes it off", async () => {
    await open();
    tab("Note");
    fireEvent.click(screen.getByRole("radio", { name: /^Detailed/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Note text" }), { target: { value: "Drink water\nstretch" } });
    const w = widgets()[0];
    expect(w.type === "widget" && w.props.kind === "note" && w.props.text).toBe("Drink water stretch");
    fireEvent.click(within(screen.getByRole("radiogroup", { name: /Place the note widget/ })).getAllByRole("radio")[8]);
    expect(widgets()[0].frame).toMatchObject({ anchor: "bottom-right", x: -32, y: -32 });
    fireEvent.click(screen.getByRole("button", { name: "Remove from desktop" }));
    expect(widgets()).toHaveLength(0);
  });

  it("a countdown name can be typed with spaces, and an emptied name doesn't break the theme", async () => {
    await open();
    tab("Countdown");
    fireEvent.click(screen.getByRole("radio", { name: /^Small/ }));
    const box = screen.getByRole("textbox", { name: "Countdown name" }) as HTMLInputElement;
    for (const v of ["S", "Su", "Sum", "Sum ", "Sum t", "Sum trip"]) fireEvent.change(box, { target: { value: v } });
    expect(box.value).toBe("Sum trip");
    const w = widgets()[0];
    expect(w.type === "widget" && w.props.kind === "countdown" && w.props.label).toBe("Sum trip");
    fireEvent.change(box, { target: { value: "" } });
    fireEvent.blur(box);
    expect(box.value).toBe("Sum trip");
    expect(checkTheme(useDraft.getState().draft).ok).toBe(true);
  });

  it("two widgets of one kind in a shared theme are both on the page, and arrow keys change the look", async () => {
    await open();
    tab("Note");
    fireEvent.click(screen.getByRole("radio", { name: /^Small/ }));
    fireEvent.click(screen.getByRole("tab", { name: /^Calendar/ }));
    useDraft.getState().edit((d) => { const n = d.components.find((c) => c.type === "widget")!; d.components.push({ ...structuredClone(n), id: "note-two" }); });
    tab("Note");
    expect(screen.getByRole("heading", { name: "Note 2 of 2" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Remove from desktop" })).toHaveLength(2);
    const small = screen.getAllByRole("radio", { name: /^Small/ })[0];
    fireEvent.keyDown(small, { key: "ArrowDown" });
    expect(widgets()[0].type === "widget" && widgets()[0].props.look).toBe("detailed");
  });

  it("adds a shared widget from a link only after showing it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ format: "crackedui.widget", version: 1, name: "Big calendar", widget: { props: { kind: "calendar", look: "detailed", weekStart: "monday" }, style: { accent: "#ff5577" } } }))));
    await open();
    tab("From a link");
    fireEvent.change(screen.getByRole("textbox", { name: "Link to a widget file" }), { target: { value: "https://example.com/cal.json" } });
    fireEvent.click(screen.getByRole("button", { name: "Get widget" }));
    expect(await screen.findByText("Big calendar")).toBeTruthy();
    expect(widgets()).toHaveLength(0); // nothing added yet
    fireEvent.click(screen.getByRole("button", { name: "Add to desktop" }));
    expect(widgets()).toHaveLength(1);
    expect(widgets()[0].type === "widget" && widgets()[0].style.accent).toBe("#ff5577");
    expect(screen.getByRole("tab", { name: /^Calendar/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("says what's wrong with a bad link instead of adding anything", async () => {
    await open();
    tab("From a link");
    fireEvent.change(screen.getByRole("textbox", { name: "Link to a widget file" }), { target: { value: "http://example.com/w.json" } });
    fireEvent.click(screen.getByRole("button", { name: "Get widget" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/https:\/\//);
    expect(widgets()).toHaveLength(0);
  });
});
