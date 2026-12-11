import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
const ME = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
  localStorage.clear(); localStorage.setItem("crackedui.welcome", "done");
  vi.stubEnv("VITE_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", vi.fn(async (u: RequestInfo | URL) => (String(u).includes("/rest/v1/") ? json([]) : json({}))));
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function at(path: string, heading: string) {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  await screen.findByRole("heading", { level: 1, name: heading });
}
const ready = async (me: { premium: boolean; name: string | null } | null) =>
  (await import("./community")).useCommunity.setState({ ready: true, me: me && { id: ME, email: "sam@example.com", ...me } });

describe("Marketplace and Profile", () => {
  it("without a server, both pages say so and offer nothing that can't work", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    await at("/market", "Marketplace");
    expect(screen.getByText("The community isn't reachable from this copy")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Publish/ })).toBeNull();
    cleanup();
    await at("/profile", "Profile");
    expect(screen.getByText("The community isn't reachable from this copy")).toBeTruthy();
  });

  it("anyone can browse; signed out, publishing points to the Profile", async () => {
    await ready(null);
    await at("/market", "Marketplace");
    expect(await screen.findByText("No themes yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: "sign in on your Profile" }).getAttribute("href")).toBe("/profile");
  });

  it("signs in with an emailed code: email first, then the 6 digits", async () => {
    await ready(null);
    await at("/profile", "Profile");
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), { target: { value: "sam@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(await screen.findByText("A 6-digit code is on its way to sam@example.com.")).toBeTruthy();
    const code = screen.getByRole("textbox", { name: "6-digit code" }) as HTMLInputElement;
    fireEvent.change(code, { target: { value: "12a3-456" } });
    expect(code.value).toBe("123456"); // only digits, at most six
  });

  it("signed in, shows your name, your email to you alone, and whether you have premium", async () => {
    await ready({ premium: false, name: "Sam" });
    await at("/profile", "Profile");
    expect((screen.getByRole("textbox", { name: "Your name on the Marketplace" }) as HTMLInputElement).value).toBe("Sam");
    expect(screen.getByText("(only you see this)")).toBeTruthy();
    expect(screen.getByText("No. The AI in Describe it needs premium.")).toBeTruthy();
  });

  it("a profile link that isn't a real id shows no one, without asking the server", async () => {
    await ready(null);
    await at("/profile?id=../../etc", "Profile");
    expect(screen.getByText("No one has this profile")).toBeTruthy();
  });
});

describe("Describe it and premium", () => {
  it("keeps the phrase helper free and says where the account stands for the AI", async () => {
    await ready(null);
    await at("/ai", "Describe it");
    expect(screen.getByRole("textbox", { name: "Describe your desktop" })).toBeTruthy(); // free for everyone
    expect(screen.getByText("Sign in on your Profile to see whether your account has premium.")).toBeTruthy();
    cleanup();
    await ready({ premium: true, name: "Sam" });
    await at("/ai", "Describe it");
    expect(screen.getByText("Your account has premium, so the AI will be yours when it's built.")).toBeTruthy();
  });

  it("deleting the account waits until the email is typed out", async () => {
    await ready({ premium: false, name: "Sam" });
    await at("/profile", "Profile");
    const del = screen.getByRole("button", { name: "Delete my account" }) as HTMLButtonElement, box = screen.getByRole("textbox", { name: "Type your email to confirm" });
    expect(del.disabled).toBe(true);
    fireEvent.change(box, { target: { value: "sam@example" } });
    expect(del.disabled).toBe(true);
    fireEvent.change(box, { target: { value: " SAM@example.com " } });
    expect(del.disabled).toBe(false);
  });
});
