import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

// a window under 900 px wide, whose width can be changed by the test
let wide = false;
const listeners = new Set<(e: { matches: boolean }) => void>();
vi.hoisted(() => {
  window.matchMedia = ((q: string) => ({
    get matches() { return q === "(width < 900px)" ? !(globalThis as never as { __wide: boolean }).__wide : false; },
    media: q, addEventListener: (_: string, fn: never) => q === "(width < 900px)" && (globalThis as never as { __l: Set<unknown> }).__l.add(fn),
    removeEventListener: (_: string, fn: never) => (globalThis as never as { __l: Set<unknown> }).__l.delete(fn),
  })) as never;
});
Object.assign(globalThis, { __l: listeners, get __wide() { return wide; } });
afterEach(cleanup);

async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/settings"] })} />);
}

describe("the sidebar on a narrow window", () => {
  it("starts as icons under 900 px, opens when the window grows, and folds again when it shrinks", async () => {
    wide = false;
    await open();
    expect(await screen.findByRole("button", { name: "Menu, expand sidebar" })).toBeTruthy();
    expect(screen.queryByLabelText("Find a page")).toBeNull();
    expect(screen.getByRole("link", { name: "Studio" })).toBeTruthy(); // icons keep their names
    expect(screen.getByRole("button", { name: "Menu, expand sidebar" }).textContent).toBe("Menu"); // the one word you can see, at the start of its name

    wide = true; act(() => listeners.forEach((fn) => fn({ matches: false })));
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
    expect(screen.getByLabelText("Find a page")).toBeTruthy();

    wide = false; act(() => listeners.forEach((fn) => fn({ matches: true })));
    expect(screen.getByRole("button", { name: "Menu, expand sidebar" })).toBeTruthy();
    // a choice made by hand outlasts any resize
    fireEvent.click(screen.getByRole("button", { name: "Menu, expand sidebar" }));
    wide = true; act(() => listeners.forEach((fn) => fn({ matches: false })));
    wide = false; act(() => listeners.forEach((fn) => fn({ matches: true })));
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
  });
});

describe("the highlight under the open page", () => {
  it("slides to a page opened with the pointer and jumps to one opened from the keyboard", async () => {
    wide = true;
    await open();
    await screen.findByRole("heading", { level: 1, name: "Settings" });
    const pill = document.querySelector<HTMLElement>("[data-pill]")!;
    expect(pill.dataset.at).toBe("/settings");
    expect(pill.style.transition).toBe("none"); // already there when the app opens

    const studio = screen.getByRole("link", { name: "Studio" });
    fireEvent.pointerDown(studio); fireEvent.click(studio);
    await screen.findByRole("heading", { level: 1, name: "Studio" });
    expect(pill.dataset.at).toBe("/studio");
    expect(pill.style.transition).toMatch(/^transform 180ms/);

    const themes = screen.getByRole("link", { name: "Themes" });
    fireEvent.keyDown(themes, { key: "Enter" }); fireEvent.click(themes);
    await screen.findByRole("heading", { level: 1, name: "Themes" });
    expect(pill.dataset.at).toBe("/themes");
    expect(pill.style.transition).toBe("none");
  });

  it("keeps sliding when the size watcher reports in at the start, as browsers make it do", async () => {
    const was = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class { constructor(private f: () => void) {} observe() { this.f(); } disconnect() {} unobserve() {} } as never;
    try {
      wide = true;
      await open();
      await screen.findByRole("heading", { level: 1, name: "Settings" });
      const studio = screen.getByRole("link", { name: "Studio" });
      fireEvent.pointerDown(studio); fireEvent.pointerUp(studio); fireEvent.click(studio);
      await screen.findByRole("heading", { level: 1, name: "Studio" });
      expect(document.querySelector<HTMLElement>("[data-pill]")!.style.transition).toMatch(/^transform 180ms/);
    } finally { globalThis.ResizeObserver = was; }
  });
});

describe("the saved count", () => {
  it("shows on the Themes icon when the sidebar is folded, and is part of its name", async () => {
    const { useLibrary } = await import("./library");
    const { templateById } = await import("./theme-state");
    localStorage.clear();
    useLibrary.getState().save(templateById("arena"), "arena", "Mine");
    wide = false;
    await open();
    await screen.findByRole("button", { name: "Menu, expand sidebar" });
    expect(screen.getByRole("link", { name: "Themes, 1 saved" }).querySelector("[data-count]")?.textContent).toBe("1");
  });
});

describe("folding sections", () => {
  const nav = () => screen.getByRole("navigation", { name: "Pages" });
  const has = (name: string) => [...nav().querySelectorAll("a")].some((a) => a.textContent?.startsWith(name));
  const at = async (path: string) => {
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
    await screen.findByRole("heading", { level: 1 });
    const menu = screen.queryByRole("button", { name: "Menu, expand sidebar" });
    if (menu) fireEvent.click(menu); // this file's window starts narrow
  };

  it("starts with Community folded, showing its count, and opens it from its heading", async () => {
    localStorage.clear();
    await at("/settings");
    const head = screen.getByRole("button", { name: /^Community/ });
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(head.getAttribute("aria-label")).toBe("Community, 3 pages");
    expect(has("Marketplace")).toBe(false);
    expect(has("Dock")).toBe(true); // Parts starts open
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(has("Marketplace")).toBe(true);
    expect(JSON.parse(localStorage.getItem("nav-folded")!)).toEqual([]);
  });

  it("keeps the page you're on in view when its section is folded", async () => {
    localStorage.setItem("nav-folded", JSON.stringify(["Parts"]));
    await at("/dock");
    expect(has("Dock")).toBe(true);
    expect(has("Taskbar")).toBe(false);
  });

  it("shows every match while you search, folded or not", async () => {
    localStorage.setItem("nav-folded", JSON.stringify(["Parts", "Community"]));
    await at("/settings");
    fireEvent.change(screen.getByRole("textbox", { name: "Find a page" }), { target: { value: "a" } });
    expect(has("Marketplace")).toBe(true);
    expect(has("Taskbar")).toBe(true);
    expect(screen.queryByRole("button", { name: /^Community/ })).toBeNull();
  });

  it("names the count, hides an empty folded list, and moves through headings with the arrow keys", async () => {
    localStorage.clear();
    await at("/settings");
    const head = screen.getByRole("button", { name: "Community, 3 pages" });
    expect(document.getElementById(head.getAttribute("aria-controls")!)!.hidden).toBe(true);
    head.focus();
    const stops = [...nav().querySelectorAll<HTMLElement>("a, button[aria-controls]")], above = stops[stops.indexOf(head) - 1];
    expect(above.tagName).toBe("A");
    fireEvent.keyDown(head, { key: "ArrowUp" });
    expect(document.activeElement).toBe(above); // the link just above the heading, not the end of the list
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(head);
  });
});
