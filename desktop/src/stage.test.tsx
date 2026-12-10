import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import app from "./App.tsx?raw";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string, title: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: title });
}

describe("the stage: a bigger desktop on pages that show it", () => {
  // jsdom has no layout, so the sizes are checked in Chrome; this keeps the opt-in from being lost
  it.each([["/studio", "Studio"], ["/customize", "Quick edit"], ["/dock", "Dock"], ["/widgets", "Widgets"], ["/layouts", "Layouts"], ["/ai", "Cloudy Agent"]])("%s puts its preview on the stage", async (path, title) => {
    await open(path, title);
    const col = document.querySelector(".stage-col");
    expect(col?.querySelector("[class*=aspect-video]")).toBeTruthy(); // the column holds the desktop preview
  });

  it.each([["/settings", "Settings"], ["/guide", "How to use"], ["/themes", "Themes"], ["/devtools", "Developer tools"]])("%s keeps the narrower frame, for line lengths that read well", async (path, title) => {
    await open(path, title);
    expect(document.querySelector(".stage-col")).toBeNull();
  });

  it("the frame widens only for a page with a stage", () => { // the height limit is CSS, which tests read as empty: measured in Chrome
    expect(app).toMatch(/max-w-\[1680px\][\s\S]{0,200}max-w-\[1120px\] has-\[\.stage-col\]:max-w-none/);
  });
});
