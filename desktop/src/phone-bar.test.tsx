import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

// a phone: every "(width < N)" query up to 640 px matches
const screenSize = vi.hoisted(() => {
  const size = { phone: true, heard: new Map<(e: { matches: boolean }) => void, string>(), is: (q: string) => (q.includes("640") ? size.phone : /width < 900px/.test(q)) }; // a phone to start with; a test can turn it past 640 px
  window.matchMedia = ((q: string) => ({ get matches() { return size.is(q); }, media: q,
    addEventListener: (_: string, f: (e: { matches: boolean }) => void) => size.heard.set(f, q), removeEventListener: (_: string, f: (e: { matches: boolean }) => void) => size.heard.delete(f) })) as never;
  const D = window.HTMLDialogElement?.prototype as (HTMLDialogElement & { showModal?: () => void }) | undefined; // jsdom may lack the modal part
  if (D && !D.showModal) Object.assign(D, { showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); }, close(this: HTMLDialogElement) { this.removeAttribute("open"); this.dispatchEvent(new Event("close")); } });
  return size;
});
const turn = (phone: boolean) => act(() => { screenSize.phone = phone; screenSize.heard.forEach((q, f) => f({ matches: screenSize.is(q) })); });
beforeEach(() => { screenSize.phone = true; localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });
afterEach(cleanup);

async function open(path: string, title: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: title });
}

describe("the phone's bottom bar", () => {
  it("takes the sidebar's place, with the page you're on marked", async () => {
    await open("/customize", "Quick edit");
    expect(document.querySelector("aside")?.closest("dialog")).toBeTruthy(); // the sidebar only lives in the drawer
    const bar = screen.getByRole("navigation", { name: "Main" });
    expect(within(bar).getAllByRole("link").map((a) => a.textContent)).toEqual(["Dashboard", "Quick edit", "Studio", "Themes"]);
    expect(within(bar).getByRole("link", { name: "Quick edit" }).getAttribute("aria-current")).toBe("page");
    expect(within(bar).getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")).toBe("false");
  });

  it("Menu opens the whole sidebar as a drawer; a page picked there closes it and its title takes focus", async () => {
    await open("/customize", "Quick edit");
    const menu = within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Menu" });
    fireEvent.click(menu);
    const drawer = document.querySelector<HTMLDialogElement>("dialog.phone-drawer")!;
    await waitFor(() => expect(drawer.open).toBe(true));
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(within(drawer).getByRole("link", { name: /Dock/ }));
    await screen.findByRole("heading", { level: 1, name: "Dock" });
    expect(drawer.open).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Dock" })));
  });

  it("the drawer's close button and Escape (the dialog closing) put the bar back as it was", async () => {
    await open("/customize", "Quick edit");
    const menu = within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Menu" }), drawer = document.querySelector<HTMLDialogElement>("dialog.phone-drawer")!;
    fireEvent.click(menu);
    await waitFor(() => expect(drawer.open).toBe(true));
    fireEvent.click(within(drawer).getByRole("button", { name: "Close menu" }));
    await waitFor(() => expect(drawer.open).toBe(false));
    fireEvent.click(menu);
    await waitFor(() => expect(drawer.open).toBe(true));
    act(() => { drawer.close(); }); // what Escape does to a modal dialog
    expect(menu.getAttribute("aria-expanded")).toBe("false");
  });

  it("the page you're on, picked in the drawer, closes it too; Ctrl+Z doesn't reach the theme behind it", async () => {
    await open("/customize", "Quick edit");
    const menu = within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Menu" }), drawer = document.querySelector<HTMLDialogElement>("dialog.phone-drawer")!;
    act(() => useDraft.getState().edit((d) => { d.metadata.name = "Changed"; }));
    fireEvent.click(menu);
    await waitFor(() => expect(drawer.open).toBe(true));
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(useDraft.getState().draft.metadata.name).toBe("Changed");
    fireEvent.click(within(drawer).getByRole("link", { name: /Quick edit/ }));
    await waitFor(() => expect(drawer.open).toBe(false));
  });

  it("turned wider than a phone with the drawer open, then back: the drawer stays shut", async () => {
    await open("/customize", "Quick edit");
    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Menu" }));
    await waitFor(() => expect(document.querySelector<HTMLDialogElement>("dialog.phone-drawer")?.open).toBe(true));
    turn(false);
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull(); // the sidebar is back
    turn(true);
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy());
    expect(document.querySelector<HTMLDialogElement>("dialog.phone-drawer")!.open).toBe(false);
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")).toBe("false");
  });
});
