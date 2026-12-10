import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { templateById } from "./theme-state";
import type { Theme } from "./schema/theme";

const URL_ = "https://abcdefghijklmnopqrst.supabase.co", ME = "11111111-1111-4111-8111-111111111111";
type Call = { method: string; url: string; body: unknown };
let calls: Call[] = [], reply: (c: Call) => Response | undefined = () => undefined;
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
  calls = []; reply = () => undefined;
  vi.stubEnv("VITE_SUPABASE_URL", URL_);
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  // a stand-in for CrackedUI's server: it records each request, and answers what the test asks or a plain empty yes
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input), method = init?.method ?? "GET";
    let body: unknown = init?.body;
    if (typeof body === "string") try { body = JSON.parse(body); } catch { /* not json */ }
    const c = { method, url, body }; calls.push(c);
    return reply(c) ?? (url.includes("/rest/v1/") && method === "GET" ? json([]) : json({}));
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("connecting", () => {
  it("knows its server only from a real Supabase address and key", async () => {
    expect((await import("./community")).connected()).toBe(true);
    vi.stubEnv("VITE_SUPABASE_URL", "https://evil.example.com");
    expect((await import("./community")).connected()).toBe(false);
    vi.stubEnv("VITE_SUPABASE_URL", ""); vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    const c = await import("./community");
    c.startCommunity();
    expect(c.connected()).toBe(false);
    expect(c.useCommunity.getState().ready).toBe(true); // with no server the app goes on as before
  });
});

describe("signing in with a code", () => {
  it("refuses something that isn't an email before asking the server", async () => {
    const c = await import("./community");
    expect(await c.sendCode("not-an-email")).toEqual({ ok: false, say: "That doesn't look like an email address." });
    expect(calls).toEqual([]);
  });

  it("asks the server to email a code, and says so", async () => {
    const c = await import("./community");
    expect(await c.sendCode("  sam@example.com ")).toEqual({ ok: true, say: "A 6-digit code is on its way to sam@example.com." });
    const otp = calls.find((x) => x.url.startsWith(`${URL_}/auth/v1/otp`))!;
    expect(otp.method).toBe("POST");
    expect(otp.body).toMatchObject({ email: "sam@example.com", create_user: true });
  });

  it("says when too many codes were asked for", async () => {
    reply = (x) => (x.url.includes("/auth/v1/otp") ? json({ code: 429, error_code: "over_email_send_rate_limit", msg: "slow down" }, 429) : undefined);
    expect((await (await import("./community")).sendCode("sam@example.com")).say).toMatch(/Too many codes/);
  });

  it("checks the code is 6 digits before sending it", async () => {
    const c = await import("./community");
    expect(await c.checkCode("sam@example.com", "12ab")).toBe("The code is 6 digits.");
    expect(calls).toEqual([]);
  });
});

/** Signed in as ME with a name, as the store would be after load(). */
async function signedIn(name: string | null = "Sam") {
  const c = await import("./community");
  c.useCommunity.setState({ me: { id: ME, email: "sam@example.com", name, premium: false }, ready: true });
  return c;
}

describe("publishing", () => {
  const theme = () => { const t: Theme = structuredClone(templateById("study-os")); const d = t.components.find((x) => x.type === "dock")!; if (d.type === "dock") d.props.pinned = [{ name: "Paint", path: "C:\\Program Files\\Paint\\paint.exe" }]; return t; };

  it("asks for a name first, so people know who made it", async () => {
    const c = await signedIn(null);
    expect(await c.publish(theme(), "")).toBe("Pick a name on your Profile first, so people know who made it.");
    expect(calls).toEqual([]);
  });

  it("uploads into your own folder, then lists it under your name, without its pinned apps", async () => {
    const c = await signedIn();
    expect(await c.publish(theme(), "  Calm blues  ")).toBe("Published Study OS. Its pinned app was left out, as with every published theme.");
    const upload = calls.find((x) => x.url.includes("/storage/v1/object/themes/"))!;
    expect(upload.url).toMatch(new RegExp(`/storage/v1/object/themes/${ME}/[0-9a-f-]{36}\\.crackedui$`));
    const row = calls.find((x) => x.url.startsWith(`${URL_}/rest/v1/themes`) && x.method === "POST")!.body as Record<string, unknown>;
    expect(row).toMatchObject({ owner: ME, name: "Study OS", about: "Calm blues" });
    expect(row.file).toBe(upload.url.split("/themes/")[1]);
    const { readBundle } = await import("./bundle"), sent = (upload.body instanceof FormData ? [...upload.body.values()].find((v) => v instanceof Blob) : upload.body) as Blob;
    const read = await readBundle(new Uint8Array(await sent.arrayBuffer()));
    expect(read.ok && read.theme.components.flatMap((x) => (x.type === "dock" ? x.props.pinned : []))).toEqual([]);
  });

  it("takes the upload back when the listing fails, so nothing is half published", async () => {
    reply = (x) => (x.url.startsWith(`${URL_}/rest/v1/themes`) && x.method === "POST" ? json({ message: "publish limit: 10 themes an hour" }, 400) : undefined);
    const c = await signedIn();
    expect(await c.publish(theme(), "")).toBe("You've published 10 themes in the last hour. Try again later.");
    const removed = calls.find((x) => x.method === "DELETE" && x.url.includes("/storage/v1/object/themes"))!;
    expect(JSON.stringify(removed.body)).toContain(`${ME}/`);
  });
});

describe("browsing and installing", () => {
  it("lists the newest themes with who made them", async () => {
    const row = { id: "t1", name: "Night", about: "", file: `${ME}/x.crackedui`, picture: null, bytes: 10, published_at: "2026-12-10T10:00:00Z", owner: ME, profiles: { name: "Sam" } };
    reply = (x) => (x.url.includes("/rest/v1/themes") ? json([row]) : undefined);
    expect(await (await import("./community")).listThemes()).toEqual([row]);
    const q = new URL(calls[0].url);
    expect(q.searchParams.get("order")).toBe("published_at.desc");
    expect(q.searchParams.get("select")).toContain("profiles(name)");
  });

  it("says so when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    expect(await (await import("./community")).listThemes()).toMatch(/didn't answer|couldn't be loaded/);
  });

  it("refuses a download bigger than the Marketplace allows, before reading it", async () => {
    reply = (x) => (x.url.includes("/object/public/") ? new Response("x", { headers: { "content-length": String(40_000_000) } }) : undefined);
    const c = await import("./community");
    expect(await c.install({ id: "t1", name: "Big", about: "", file: `${ME}/x.crackedui`, picture: null, bytes: 1, published_at: "", owner: ME, profiles: null })).toBe("The theme couldn't be downloaded. Try again.");
  });

  it("takes a theme down by removing its files first, and keeps the listing when that fails", async () => {
    const t = { id: "t1", name: "Night", about: "", file: `${ME}/x.crackedui`, picture: `${ME}/x.jpg`, bytes: 1, published_at: "", owner: ME, profiles: null };
    reply = (x) => (x.method === "DELETE" && x.url.includes("/storage/v1/object/themes") ? json([{ name: t.file }, { name: t.picture }]) : undefined);
    const c = await signedIn();
    expect(await c.takeDown(t)).toBe("Took down Night.");
    const order = calls.filter((x) => x.method === "DELETE").map((x) => (x.url.includes("/storage/") ? "files" : "row"));
    expect(order).toEqual(["files", "row"]);
    calls = []; reply = (x) => (x.url.includes("/storage/v1/object/themes") ? json({ statusCode: "500", error: "x", message: "x" }, 500) : undefined);
    expect(await c.takeDown(t)).toBe("It couldn't be taken down. Try again.");
    expect(calls.some((x) => x.url.includes("/rest/v1/themes") && x.method === "DELETE")).toBe(false);
  });

  it("saving a name makes the profile when renaming finds none, whatever the app last read", async () => {
    const c = await signedIn("Sam"); // the app thinks there's a profile, the server has none
    expect(await c.setName("  Sam   Lee ")).toBe("Saved.");
    const writes = calls.filter((x) => x.url.includes("/rest/v1/profiles")).map((x) => [x.method, x.body]);
    expect(writes).toEqual([["PATCH", { name: "Sam Lee" }], ["POST", { id: ME, name: "Sam Lee" }]]);
    expect(c.useCommunity.getState().me!.name).toBe("Sam Lee");
  });

  it("deletes the account on the server, then signs out here", async () => {
    const c = await signedIn();
    expect(await c.deleteAccount()).toMatch(/^Your account and everything you published are deleted/);
    const call = calls.find((x) => x.url === `${URL_}/functions/v1/delete-account`)!;
    expect(call.method).toBe("POST");
    expect(c.useCommunity.getState().me).toBeNull();
    expect(c.useCommunity.getState().note).toMatch(/still here/);
  });

  it("stays signed in and says so when the server couldn't delete", async () => {
    reply = (x) => (x.url.includes("/functions/v1/delete-account") ? json({ error: "x" }, 500) : undefined);
    const c = await signedIn();
    expect(await c.deleteAccount()).toBe("Your account couldn't be deleted. Try again.");
    expect(c.useCommunity.getState().me).not.toBeNull();
  });

  it("downloads what the server holds as a file", async () => {
    reply = (x) => (x.url.includes("/functions/v1/export-data") ? json({ account: { id: ME } }) : undefined);
    const files: Blob[] = [], was = URL.createObjectURL;
    URL.createObjectURL = ((b: Blob) => { files.push(b); return "blob:x"; }) as never;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const c = await signedIn();
    expect(await c.downloadMyData()).toBe("Downloading crackedui-my-data.json.");
    URL.createObjectURL = was; click.mockRestore();
    expect(JSON.parse(await files[0].text())).toEqual({ account: { id: ME } });
  });
});

describe("keeping the sign-in in the app", () => {
  it("uses the Windows keychain through the app's commands, and memory when the keychain can't be reached", async () => {
    const asked: [string, unknown][] = [];
    let works = true;
    vi.doMock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: async (cmd: string, args: unknown) => { asked.push([cmd, args]); if (!works) throw new Error("no keychain"); return cmd === "session_get" ? "saved" : null; } }));
    const { keychain } = await import("./community");
    expect(await keychain.getItem("sb-x-auth-token")).toBe("saved");
    await keychain.setItem("sb-x-auth-token", "{}");
    expect(asked).toEqual([["session_get", { key: "sb-x-auth-token" }], ["session_set", { key: "sb-x-auth-token", value: "{}" }]]);
    works = false;
    asked.length = 0;
    await keychain.setItem("sb-x-auth-token", "kept");
    works = true; // reading still works but holds nothing, as on a computer without a keychain: memory must win
    expect(await keychain.getItem("sb-x-auth-token")).toBe("kept"); // signed in until the app closes
    expect(sessionStorage.length).toBe(0); // and never in the page's own storage
    vi.doUnmock("@tauri-apps/api/core");
  });
});
