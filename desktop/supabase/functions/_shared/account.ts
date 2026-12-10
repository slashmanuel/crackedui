/*
 * Delete my account and Download my data (docs/data-security-plan.md, section D). They run on the server because both need
 * the secret key, which never reaches the app. Each request proves who it's from with the person's own sign-in token,
 * and acts on that account alone: no request can name another account.
 */
export const CORS = {
  "Access-Control-Allow-Origin": "*", // the token, not a cookie, proves who is asking, so another site can't act for anyone
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
type Res<T> = Promise<{ data: T; error: unknown }>;
type User = { id: string; email?: string; created_at?: string; last_sign_in_at?: string; user_metadata?: unknown; identities?: { provider: string; created_at?: string }[] };
type Query = { eq(c: string, v: string): Query & { maybeSingle(): Res<unknown> } } & PromiseLike<{ data: unknown; error: unknown }>;
/** The parts of a supabase-js client made with the secret key that these jobs use. */
export type Admin = {
  auth: { getUser(jwt: string): Res<{ user: User | null }>; admin: { deleteUser(id: string): Promise<{ error: unknown }> } };
  from(table: string): { select(cols: string): Query; delete(): { eq(c: string, v: string): PromiseLike<{ error: unknown }> } };
  storage: { from(bucket: string): { list(folder: string, o: { limit: number }): Res<{ name: string }[] | null>; remove(paths: string[]): Res<unknown> } };
};

const reply = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { ...CORS, "content-type": "application/json", ...extra } });

export async function handle(req: Request, admin: Admin, job: "delete" | "export"): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return reply({ error: "Sign in first." }, 401);
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data?.user) return reply({ error: "Sign in again." }, 401);
  const me = data.user;
  const listed = await admin.storage.from("themes").list(me.id, { limit: 100 }); // at most 40 files fit in a folder
  if (listed.error) return reply({ error: "Couldn't read your files." }, 500);
  const files = (listed.data ?? []).map((f) => `${me.id}/${f.name}`);

  if (job === "export") {
    const [profile, themes, premium] = await Promise.all([
      admin.from("profiles").select("name, created_at").eq("id", me.id).maybeSingle(),
      admin.from("themes").select("id, name, about, file, picture, bytes, published_at").eq("owner", me.id),
      admin.from("premium").select("until").eq("id", me.id).maybeSingle(),
    ]);
    if (profile.error || themes.error || premium.error) return reply({ error: "Couldn't read your data." }, 500);
    return reply({
      about: "Everything CrackedUI's server holds about your account. Your themes, pictures and settings stay on your own computer and aren't here.",
      exported_at: new Date().toISOString(),
      account: { id: me.id, email: me.email ?? null, created_at: me.created_at ?? null, last_sign_in_at: me.last_sign_in_at ?? null, metadata: me.user_metadata ?? {},
        sign_in_methods: (me.identities ?? []).map((i) => ({ provider: i.provider, created_at: i.created_at ?? null })) },
      profile: profile.data, published_themes: themes.data, premium: premium.data, files,
    }, 200, { "content-disposition": 'attachment; filename="crackedui-my-data.json"' });
  }

  // listings first, so nothing listed points at a file that's gone; then the files; the account last, so if this stops halfway
  // the person can still sign in and try again
  const rows = await admin.from("themes").delete().eq("owner", me.id);
  if (rows.error) return reply({ error: "Couldn't take down your themes." }, 500);
  if (files.length) { const gone = await admin.storage.from("themes").remove(files); if (gone.error) return reply({ error: "Couldn't remove your files." }, 500); }
  const del = await admin.auth.admin.deleteUser(me.id); // the profile, themes and premium go with it (on delete cascade)
  if (del.error) return reply({ error: "Couldn't delete the account." }, 500);
  return reply({ deleted: true, files: files.length });
}

/** The secret key: the new kind when the project has one, else the older service role key. */
export const secretKey = (env: (k: string) => string | undefined) => {
  try { const k = JSON.parse(env("SUPABASE_SECRET_KEYS") ?? "{}").default; if (typeof k === "string" && k) return k; } catch { /* not set */ }
  return env("SUPABASE_SERVICE_ROLE_KEY")!;
};
