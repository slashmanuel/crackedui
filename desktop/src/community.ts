import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { create } from "zustand";
import { importBundle, packTheme, zipOf } from "./bundle";
import { pictureUrl } from "./pictures";
import type { Theme } from "./schema/theme";

/*
 * The Marketplace and Profile, on CrackedUI's server (Supabase in Frankfurt; supabase/migrations holds its tables and rules).
 * Anyone can look without an account. Signing in takes a 6-digit code sent by email, so there's no password to keep or leak.
 * Publishing leaves out pinned apps and draws each picture again, which drops where a phone took it (bundle.ts, packTheme).
 * Installing goes through the same checks as opening any stranger's file. Premium is set on the server alone; the app only reads it.
 */
export const PUBLISH_MAX = 33_554_432; // the bucket's own limit, in the migration
const SERVER = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const env = () => ({ url: import.meta.env.VITE_SUPABASE_URL as string | undefined, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined });
/** Whether this copy of CrackedUI knows where its server is. Without it, the rest of the app works as before. */
export const connected = () => { const { url, key } = env(); return !!url && !!key && SERVER.test(url); };

export type Me = { id: string; email: string; name: string | null; premium: boolean };
/** note: said once the account section is gone, after deleting the account */
export const useCommunity = create<{ me: Me | null; ready: boolean; note: string }>(() => ({ me: null, ready: false, note: "" }));

/**
 * Where the sign-in session is kept. In the app: the Windows keychain (Credential Manager), which other programs and the page's
 * own scripts can't read like a file (docs/data-security-plan.md, B). If it can't be reached, memory: you stay signed in until
 * the app closes. On the website: sessionStorage, gone when the tab closes, never localStorage.
 */
const memory = new Map<string, string>();
export const keychain = {
  // memory first: once the keychain refused a session, it's in memory, even if reading the keychain still works
  getItem: (key: string) => (memory.has(key) ? Promise.resolve(memory.get(key)!) : invoke<string | null>("session_get", { key }).catch(() => null)),
  setItem: (key: string, value: string) => invoke<void>("session_set", { key, value }).catch(() => { memory.set(key, value); }),
  removeItem: (key: string) => { memory.delete(key); return invoke<void>("session_remove", { key }).catch(() => {}); },
};

let sb: SupabaseClient | null = null;
function client() {
  if (sb) return sb;
  const { url, key } = env();
  sb = createClient(url!, key!, { auth: { storage: isTauri() ? keychain : sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  sb.auth.onAuthStateChange((_, s) => { setTimeout(() => void load(s?.user ?? null)); }); // not inside the callback: supabase-js warns that calls there can lock up
  return sb;
}
/** Start listening for who is signed in. Call once at start; does nothing when there's no server. */
export function startCommunity() { if (connected()) client(); else useCommunity.setState({ ready: true }); }

let loads = 0;
async function load(user: User | null) {
  const mine = ++loads; // a slower, older load (say a token refresh) never overwrites a newer one, such as signing out
  if (!user) return useCommunity.setState({ me: null, ready: true });
  useCommunity.setState({ note: "" }); // a note about a deleted account isn't for whoever signs in next
  const [p, prem] = await Promise.all([
    client().from("profiles").select("name").eq("id", user.id).maybeSingle(),
    client().from("premium").select("until").eq("id", user.id).maybeSingle(),
  ]);
  if (mine !== loads) return;
  const was = useCommunity.getState().me, same = was?.id === user.id; // a failed read keeps what we knew rather than forgetting the name
  useCommunity.setState({ me: {
    id: user.id, email: user.email ?? "",
    name: p.error ? (same ? was!.name : null) : (p.data?.name ?? null),
    premium: prem.error ? same && was!.premium : !!prem.data && new Date(prem.data.until) > new Date(),
  }, ready: true });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OFFLINE = "CrackedUI's server didn't answer. Check your connection and try again.";
/** Send a sign-in code. Returns what to say, and whether it went. */
export async function sendCode(email: string): Promise<{ ok: boolean; say: string }> {
  const e = email.trim();
  if (!EMAIL.test(e)) return { ok: false, say: "That doesn't look like an email address." };
  try {
    const { error } = await client().auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    if (error) return { ok: false, say: error.status === 429 ? "Too many codes asked for. Wait a minute, then try again." : "The code couldn't be sent. Try again in a minute." };
    return { ok: true, say: `A 6-digit code is on its way to ${e}.` };
  } catch { return { ok: false, say: OFFLINE }; }
}
export async function checkCode(email: string, code: string): Promise<string> {
  if (!/^\d{6}$/.test(code.trim())) return "The code is 6 digits.";
  try {
    const { error } = await client().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    return error ? "That code didn't work. It may have expired, so ask for a new one." : "Signed in.";
  } catch { return OFFLINE; }
}
export async function signOut() { await client().auth.signOut(); return "Signed out."; }

/** Your name on the Marketplace. Made on first use, renamed after. */
export async function setName(name: string): Promise<string> {
  const me = useCommunity.getState().me, n = name.trim().replace(/\s+/g, " ");
  if (!me) return "Sign in first.";
  if (n.length < 1 || n.length > 40) return "A name is 1 to 40 characters.";
  // rename if the profile exists, else make it: asking the server, not trusting what the app last read
  const u = await client().from("profiles").update({ name: n }).eq("id", me.id).select("id");
  const error = u.error ?? (u.data?.length ? null : (await client().from("profiles").insert({ id: me.id, name: n })).error);
  if (error) return "Your name couldn't be saved. Try again.";
  useCommunity.setState({ me: { ...me, name: n } });
  return "Saved.";
}

export type Listed = { id: string; name: string; about: string; file: string; picture: string | null; bytes: number; published_at: string; owner: string; profiles: { name: string } | null };
const COLUMNS = "id,name,about,file,picture,bytes,published_at,owner,profiles(name)";
/** The newest themes, everyone's or one person's. A string means it didn't work, and says why. */
export async function listThemes(owner?: string): Promise<Listed[] | string> {
  try {
    let q = client().from("themes").select(COLUMNS).order("published_at", { ascending: false }).limit(48);
    if (owner) q = q.eq("owner", owner);
    const { data, error } = await q;
    return error ? "The themes couldn't be loaded. Try again." : (data as unknown as Listed[]);
  } catch { return OFFLINE; }
}
export async function profileName(id: string): Promise<string | null> {
  const { data } = await client().from("profiles").select("name").eq("id", id).maybeSingle();
  return data?.name ?? null;
}
export const fileUrl = (path: string) => `${env().url}/storage/v1/object/public/themes/${path}`;

/** A small JPEG of the wallpaper for the Marketplace card, drawn again so it carries nothing else. */
async function cover(t: Theme): Promise<Blob | null> {
  const url = pictureUrl(t.assets.find((a) => a.id === t.displays[0].wallpaper.asset), undefined, true);
  if (!url) return null;
  try {
    const img = await createImageBitmap(await (await fetch(url)).blob()), w = Math.min(640, img.width), c = new OffscreenCanvas(w, Math.round((img.height * w) / img.width));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await c.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  } catch { return null; }
}

/** Publish a theme to the Marketplace. Returns what to say. */
export async function publish(theme: Theme, about: string): Promise<string> {
  const me = useCommunity.getState().me;
  if (!me?.name) return "Pick a name on your Profile first, so people know who made it.";
  const p = await packTheme(theme, true);
  if (p.lost.length) return `${p.lost.join(", ")} ${p.lost.length === 1 ? "isn't" : "aren't"} on this computer, so the theme can't be published whole.`;
  if (p.bad.length) return `${p.bad.join(", ")} couldn't be made ready to publish: ${p.bad.length === 1 ? "it's" : "they're"} too big once hidden details are taken out, or won't open. Pick a smaller picture, then publish again.`;
  if (p.total > PUBLISH_MAX) return "With its files the theme is over 32 MB. Use smaller pictures, then publish again.";
  const id = crypto.randomUUID(), file = `${me.id}/${id}.crackedui`, pic = await cover(p.t), picture = pic ? `${me.id}/${id}.jpg` : null;
  const bucket = client().storage.from("themes"), up: string[] = [];
  try {
    const a = await bucket.upload(file, new Blob([zipOf(p)], { type: "application/octet-stream" }), { contentType: "application/octet-stream", upsert: false });
    if (a.error) throw a.error;
    up.push(file);
    if (pic && picture) { const b = await bucket.upload(picture, pic, { contentType: "image/jpeg", upsert: false }); if (b.error) throw b.error; up.push(picture); }
    const { error } = await client().from("themes").insert({ owner: me.id, name: p.t.metadata.name.slice(0, 60), about: about.trim().slice(0, 300), file, picture, bytes: p.total });
    if (error) throw error;
  } catch (e) {
    if (up.length) await bucket.remove(up).catch(() => {}); // nothing half published
    return /publish limit/.test(String((e as { message?: string })?.message)) ? "You've published 10 themes in the last hour. Try again later." : "The theme couldn't be published. Try again.";
  }
  const left = p.mine ? ` Its pinned app${p.mine === 1 ? " was" : "s were"} left out, as with every published theme.` : "";
  return `Published ${p.t.metadata.name}.${left}`;
}

/** Take a theme down: its files first, so it never stays downloadable after it's gone from the list. */
export async function takeDown(t: Listed): Promise<string> {
  const failed = "It couldn't be taken down. Try again.";
  try {
    const files = await client().storage.from("themes").remove([t.file, ...(t.picture ? [t.picture] : [])]);
    if (files.error) return failed;
    const { error } = await client().from("themes").delete().eq("id", t.id);
    return error ? failed : `Took down ${t.name}.`;
  } catch { return OFFLINE; }
}

/** Delete the account and everything published with it, on the server. Your themes on this computer stay. */
export async function deleteAccount(): Promise<string> {
  try {
    const { error } = await client().functions.invoke("delete-account", { method: "POST" });
    if (error) return "Your account couldn't be deleted. Try again.";
  } catch { return OFFLINE; }
  await client().auth.signOut({ scope: "local" }).catch(() => {});
  const note = "Your account and everything you published are deleted. Your themes on this computer are still here.";
  useCommunity.setState({ me: null, note });
  return note;
}

/** Everything the server holds about this account, as a file. */
export async function downloadMyData(): Promise<string> {
  try {
    const { data, error } = await client().functions.invoke("export-data", { method: "POST" });
    if (error || !data) return "Your data couldn't be downloaded. Try again.";
    const href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href, download: "crackedui-my-data.json" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000);
    return "Downloading crackedui-my-data.json.";
  } catch { return OFFLINE; }
}

/** Install a published theme: it's a stranger's file, so it goes through every check, and its pins never come along. */
export async function install(t: Listed): Promise<string> {
  try {
    const res = await fetch(fileUrl(t.file));
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > PUBLISH_MAX) return "The theme couldn't be downloaded. Try again.";
    const b = new Uint8Array(await res.arrayBuffer());
    if (b.length > PUBLISH_MAX) return "The theme couldn't be downloaded. Try again.";
    return await importBundle(b, `${t.name}.crackedui`);
  } catch { return OFFLINE; }
}
