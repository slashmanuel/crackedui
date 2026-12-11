// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import migration from "./migrations/20261210000000_community.sql?raw";

// The parts of Supabase the migration leans on, cut down to what its rules read: who is signed in, and the storage tables.
const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant select, insert, delete on storage.objects to authenticated; alter table storage.objects enable row level security;
`;
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const T = "33333333-3333-4333-8333-333333333333";
let db: PGlite;

/** Run as someone: signed out (anon) or signed in as an account. Every statement runs in a transaction rolled back after. */
async function as(who: string | null, sql: string, params: unknown[] = []) {
  await db.exec("begin");
  try {
    await db.exec(`set local role ${who ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${who ?? ""}', true);`);
    return params.length ? (await db.query(sql, params)).rows : (await db.exec(sql)).at(-1)!.rows; // exec takes several statements
  } finally { await db.exec("rollback"); }
}
const fails = (p: Promise<unknown>) => expect(p).rejects.toThrow();

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(migration);
  await db.exec(`insert into auth.users values ('${A}'), ('${B}');
    insert into public.profiles (id, name) values ('${A}', 'Ada'), ('${B}', 'Bo');
    insert into public.themes (owner, name, file, bytes) values ('${A}', 'Night', '${A}/${T}.crackedui', 100);
    insert into public.premium values ('${A}', now() + interval '30 days');`);
}, 60000);

describe("the community tables, with Supabase's rules", () => {
  it("lets anyone, signed in or not, look at profiles and published themes", async () => {
    expect(await as(null, "select name from public.profiles order by name")).toEqual([{ name: "Ada" }, { name: "Bo" }]);
    expect(await as(B, "select name from public.themes")).toEqual([{ name: "Night" }]);
  });

  it("keeps premium private: an account sees only its own, and signed out sees nothing", async () => {
    expect(await as(A, "select id from public.premium")).toEqual([{ id: A }]);
    expect(await as(B, "select id from public.premium")).toEqual([]);
    await fails(as(null, "select id from public.premium"));
  });

  it("never lets an account give itself premium", async () => {
    await fails(as(B, `insert into public.premium values ('${B}', now() + interval '1 year')`));
    await fails(as(A, `update public.premium set until = now() + interval '9 years'`));
  });

  it("lets an account rename only itself", async () => {
    expect(await as(B, "update public.profiles set name = 'Bea' where id = $1 returning name", [B])).toEqual([{ name: "Bea" }]);
    expect(await as(B, "update public.profiles set name = 'Gotcha' where id = $1 returning name", [A])).toEqual([]);
    await fails(as(B, "update public.profiles set id = $1", [A]));
  });

  it("publishes only as yourself and into your own folder", async () => {
    const mine = `${B}/${T}.crackedui`;
    expect(await as(B, "insert into public.themes (owner, name, file, bytes) values ($1, 'Dawn', $2, 10) returning name", [B, mine])).toEqual([{ name: "Dawn" }]);
    await fails(as(B, "insert into public.themes (owner, name, file, bytes) values ($1, 'Fake', $2, 10)", [A, `${A}/${T}.crackedui`]));
    await fails(as(B, "insert into public.themes (owner, name, file, bytes) values ($1, 'Sneaky', $2, 10)", [B, `${A}/${T}.crackedui`]));
    await fails(as(null, "insert into public.themes (owner, name, file, bytes) values ($1, 'Anon', $2, 10)", [B, mine]));
    await fails(as(B, "insert into public.themes (owner, name, file, bytes) values ($1, 'Path', $2, 10)", [B, `${B}/../x.crackedui`]));
  });

  it("takes down only your own themes", async () => {
    expect(await as(B, "delete from public.themes returning name")).toEqual([]);
    expect(await as(A, "delete from public.themes returning name")).toEqual([{ name: "Night" }]);
  });

  it("stops the 11th theme in an hour", async () => {
    const insert = (i: number) => `insert into public.themes (owner, name, file, bytes) values ('${B}', 'T${i}', '${B}/${T.slice(0, -2)}${String(i).padStart(2, "0")}.crackedui', 10);`;
    await expect(as(B, Array.from({ length: 10 }, (_, i) => insert(i)).join("") + "select 1 as ok")).resolves.toEqual([{ ok: 1 }]);
    await expect(as(B, Array.from({ length: 11 }, (_, i) => insert(i)).join("") + "select 1 as ok")).rejects.toThrow(/publish limit/);
  });

  it("lets an account upload files only into its own folder", async () => {
    expect(await as(B, "insert into storage.objects (bucket_id, name) values ('themes', $1) returning name", [`${B}/${T}.crackedui`])).toHaveLength(1);
    await fails(as(B, "insert into storage.objects (bucket_id, name) values ('themes', $1)", [`${A}/${T}.crackedui`]));
    await fails(as(null, "insert into storage.objects (bucket_id, name) values ('themes', $1)", [`${B}/${T}.crackedui`]));
    await fails(as(B, "insert into storage.objects (bucket_id, name) values ('themes', $1)", [`${B}/hidden/${T}.jpg`])); // a folder inside would hide from deletion
  });

  it("removes only your own files, and really removes them (taking a theme down mustn't leave it online)", async () => {
    await db.exec(`insert into storage.objects (bucket_id, name) values ('themes', '${A}/${T}.crackedui'), ('themes', '${B}/${T}.crackedui')`);
    // storage's remove() deletes with returning, which reads the row first
    expect(await as(B, "delete from storage.objects where name = $1 returning name", [`${B}/${T}.crackedui`])).toHaveLength(1);
    expect(await as(B, "delete from storage.objects where name = $1 returning name", [`${A}/${T}.crackedui`])).toEqual([]);
    expect(await as(B, "select name from storage.objects")).toEqual([{ name: `${B}/${T}.crackedui` }]); // B sees only B's
    await db.exec("delete from storage.objects");
  });

  it("stops the 41st file in an account's folder", async () => {
    const up = (n: number) => Array.from({ length: n }, (_, i) => `insert into storage.objects (bucket_id, name) values ('themes', '${B}/f${i}.jpg');`).join("") + "select 1 as ok";
    await expect(as(B, up(40))).resolves.toEqual([{ ok: 1 }]);
    await expect(as(B, up(41))).rejects.toThrow(/row-level security/);
  });
});
