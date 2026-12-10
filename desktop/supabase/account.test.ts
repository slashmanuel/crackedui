// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handle, secretKey, type Admin } from "./functions/_shared/account";

const ME = "11111111-1111-4111-8111-111111111111";
type Log = string[];
/** A stand-in for the secret-key client: one signed-in person (token "good"), two files, and a log of what was done. */
function fake(log: Log, fail: Partial<Record<"remove" | "delete" | "list", true>> = {}): Admin {
  const rows: Record<string, unknown> = { profiles: { name: "Sam", created_at: "2026-12-10" }, themes: [{ id: "t1", name: "Night" }], premium: null };
  const query = (table: string) => {
    const q = {
      eq: (c: string, v: string) => { log.push(`read ${table} where ${c}=${v}`); return q; },
      maybeSingle: async () => ({ data: rows[table], error: null }),
      then: (ok: (x: { data: unknown; error: unknown }) => unknown) => Promise.resolve({ data: rows[table], error: null }).then(ok),
    };
    return q;
  };
  return {
    auth: {
      getUser: async (jwt) => (jwt === "good" ? { data: { user: { id: ME, email: "sam@example.com", created_at: "2026-12-10" } }, error: null } : { data: { user: null }, error: new Error("bad jwt") }),
      admin: { deleteUser: async (id) => { log.push(`delete account ${id}`); return { error: fail.delete ? new Error("x") : null }; } },
    },
    from: (table) => ({ select: () => query(table) as never, delete: () => ({ eq: async (c: string, v: string) => { log.push(`take down ${table} where ${c}=${v}`); return { error: null }; } }) }),
    storage: { from: () => ({
      list: async (folder) => { log.push(`list ${folder}`); return fail.list ? { data: null, error: new Error("x") } : { data: [{ name: "a.crackedui" }, { name: "a.jpg" }], error: null }; },
      remove: async (paths) => { log.push(`remove ${paths.join(" ")}`); return { data: null, error: fail.remove ? new Error("x") : null }; },
    }) },
  };
}
const post = (token?: string) => new Request("https://x.supabase.co/functions/v1/delete-account", { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("Delete my account", () => {
  it("needs the person's own sign-in, and acts on nothing without it", async () => {
    const log: Log = [];
    expect((await handle(post(), fake(log), "delete")).status).toBe(401);
    expect((await handle(post("forged"), fake(log), "delete")).status).toBe(401);
    expect(log).toEqual([]);
  });

  it("takes down the account's themes, then removes its files, then the account", async () => {
    const log: Log = [], res = await handle(post("good"), fake(log), "delete");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true, files: 2 });
    expect(log).toEqual([`list ${ME}`, `take down themes where owner=${ME}`, `remove ${ME}/a.crackedui ${ME}/a.jpg`, `delete account ${ME}`]);
  });

  it("keeps the account when its files can't be removed, so trying again finishes the job", async () => {
    const log: Log = [], res = await handle(post("good"), fake(log, { remove: true }), "delete");
    expect(res.status).toBe(500);
    expect(log.some((l) => l.startsWith("delete account"))).toBe(false);
  });

  it("answers the browser's preflight and refuses anything but POST", async () => {
    expect((await handle(new Request("https://x/", { method: "OPTIONS" }), fake([]), "delete")).headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect((await handle(new Request("https://x/", { method: "GET" }), fake([]), "delete")).status).toBe(405);
  });
});

describe("Download my data", () => {
  it("gives back everything the server holds about this account, and reads only this account's rows", async () => {
    const log: Log = [], res = await handle(post("good"), fake(log), "export");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("crackedui-my-data.json");
    const body = await res.json();
    expect(body.account).toEqual({ id: ME, email: "sam@example.com", created_at: "2026-12-10", last_sign_in_at: null, metadata: {}, sign_in_methods: [] });
    expect(body.profile).toEqual({ name: "Sam", created_at: "2026-12-10" });
    expect(body.files).toEqual([`${ME}/a.crackedui`, `${ME}/a.jpg`]);
    expect(log.filter((l) => l.startsWith("read"))).toEqual([`read profiles where id=${ME}`, `read themes where owner=${ME}`, `read premium where id=${ME}`]);
    expect(log.some((l) => l.startsWith("remove") || l.startsWith("delete"))).toBe(false); // looking changes nothing
  });
});

describe("the secret key", () => {
  it("takes the new kind of key when there is one, else the older one", () => {
    expect(secretKey((k) => ({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_new"}', SUPABASE_SERVICE_ROLE_KEY: "old" })[k])).toBe("sb_secret_new");
    expect(secretKey((k) => ({ SUPABASE_SERVICE_ROLE_KEY: "old" } as Record<string, string>)[k])).toBe("old");
  });
});
