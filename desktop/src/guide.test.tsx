import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HOW, SAMPLE_CHAT } from "./guide";
import { templateById, useDraft } from "./theme-state";
import { MODULES } from "./modules";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

async function open() {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/guide"] })} />);
  await screen.findByRole("heading", { level: 1, name: "How to use" });
  return routes;
}

describe("How to use", () => {
  it("has a line for every page that is built, and none for pages that don't exist", async () => {
    const routes = await open();
    const built = routes[0].children!.map((c) => c.path).filter((p): p is string => !!p && p !== ":id" && p !== "guide");
    expect(built.filter((p) => !HOW[p])).toEqual([]); // a new page needs its line in HOW (src/guide.tsx)
    // and only built pages have one: the guide shows a page without a line as "Coming soon", with no link
    expect(Object.keys(HOW).filter((id) => !built.includes(id))).toEqual([]);
  });

  it("walks through a first theme in four steps that link to their pages, and marks pages that aren't built", async () => {
    await open();
    const steps = within(screen.getByRole("heading", { name: "Your first theme" }).closest("section")!).getAllByRole("listitem");
    expect(steps.map((s) => s.querySelector("h3")!.textContent)).toEqual(["Pick a starting point", "Make it yours", "Save it", "Share it"]);
    expect(within(steps[1]).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/customize", "/studio", "/ai"]);
    const community = screen.getByRole("heading", { name: "Community" }).closest("section")!;
    expect(within(community).getAllByText("Coming soon")).toHaveLength(1); // Plugins; Marketplace and Profile are built
    expect(within(community).getAllByRole("link", { name: "Marketplace" }).length).toBeGreaterThan(0);
    const parts = screen.getByRole("heading", { name: "Parts" }).closest("section")!;
    expect(within(parts).getByRole("link", { name: "Desktop shortcuts" }).getAttribute("href")).toBe("/shortcuts");
  });

  it("opens the search and the shortcut list from its buttons", async () => {
    await open();
    const heard: string[] = [];
    const on = (e: Event) => heard.push(e.type);
    addEventListener("open-palette", on); addEventListener("open-shortcuts", on);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(screen.getByRole("button", { name: "All shortcuts" }));
    removeEventListener("open-palette", on); removeEventListener("open-shortcuts", on);
    expect(heard).toEqual(["open-palette", "open-shortcuts"]);
  });

  it("its sample chat is what the cloud really answers, word for word", async () => {
    const { answer } = await import("./assistant");
    for (const [you, cloud] of SAMPLE_CHAT) {
      useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), past: [], future: [] });
      expect(answer(you).say).toBe(cloud);
    }
  });

  it("each step has a small picture, hidden from screen readers since the words say it all", async () => {
    await open();
    const steps = within(screen.getByRole("heading", { name: "Your first theme" }).closest("section")!).getAllByRole("listitem");
    steps.forEach((s) => { const art = s.querySelector("[data-step-art]")!; expect(art.getAttribute("aria-hidden")).toBe("true"); expect(art.querySelector("img, svg")).not.toBeNull(); });
  });

  it("Open the chat opens the cloud's chat, ready to type in", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Open the chat" }));
    const box = await screen.findByRole("textbox", { name: "Message Cloudy Agent" });
    await vi.waitFor(() => expect(document.activeElement).toBe(box));
    const said = screen.getByRole("dialog", { name: "Cloudy Agent" }).textContent;
    fireEvent.click(screen.getByRole("button", { name: "Open the chat" })); // already open: it stays open, as it was
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(screen.getByRole("textbox", { name: "Message Cloudy Agent" })).toBe(box);
    expect(screen.getByRole("dialog", { name: "Cloudy Agent" }).textContent).toBe(said);
  });

  it("says what needs an account, and marks where you are once accounts are open", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    await open();
    let card = screen.getByRole("heading", { name: "What needs an account" }).closest("section")!;
    expect(within(card).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["No account", "Free account", "Cloudy Premium"]);
    expect(card.textContent).toContain("Accounts, the Marketplace and Profile open when the CrackedUI server is switched on");
    expect(within(card).queryByText("You")).toBeNull(); // no server: no one is anywhere yet
    expect(within(card).getByText(/it isn't open yet/)).toBeTruthy(); // Premium never sounds open
    cleanup();
    vi.stubEnv("VITE_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    (await import("./community")).useCommunity.setState({ ready: true, me: { id: "u1", email: "sam@example.com", name: "Sam", premium: false } });
    await open();
    card = screen.getByRole("heading", { name: "What needs an account" }).closest("section")!;
    const { useCommunity } = await import("./community");
    const marked = () => within(screen.getByRole("heading", { name: "What needs an account" }).closest("section")!).getByText(/^You/).closest("li")!.querySelector("h3")!.textContent;
    expect(marked()).toBe("Free account");
    expect(within(card).getByText(/^You/).textContent).toBe("You, where your account is now");
    act(() => useCommunity.setState({ me: null }));
    expect(marked()).toBe("No account");
    act(() => useCommunity.setState({ me: { id: "u1", email: "sam@example.com", name: "Sam", premium: true } }));
    expect(marked()).toBe("Cloudy Premium");
    act(() => useCommunity.setState({ me: null }));
  });

  it("comes first in the sidebar", () => {
    expect(MODULES[0]).toMatchObject({ id: "guide", name: "How to use", section: "Home" });
  });
});
