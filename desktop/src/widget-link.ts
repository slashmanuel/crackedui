import "./zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { UiFont } from "./schema/theme";
import { title, WidgetProps } from "./schema/widgets";

/*
 * A widget someone shared: a small .crackedui-widget.json file, from a link or from this computer.
 * It holds settings only: which built-in widget, its look, and its colours, corners and font. No code, no web
 * addresses, no file paths: the strict shape refuses anything else, so a shared widget can never run anything.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "a colour like #5fe3cf");
export const WidgetFile = z.strictObject({
  format: z.literal("crackedui.widget"),
  version: z.literal(1),
  name: title,
  author: title.optional(),
  widget: z.strictObject({
    props: WidgetProps,
    style: z.strictObject({ background: hex, text: hex, accent: hex, radius: z.int().min(0).max(48), font: UiFont }).partial().optional(),
  }),
});
export type WidgetFile = z.infer<typeof WidgetFile>;
type Got = { ok: true; file: WidgetFile } | { ok: false; why: string };

export const MAX_WIDGET_BYTES = 64_000;
const TOO_BIG: Got = { ok: false, why: "That file is too big to be a widget (the limit is 64 KB)." };
const FAILED: Got = { ok: false, why: "Couldn't download it. Check the link, or the site may not let apps download from it: a raw GitHub link works." };

/** A GitHub page link points at the raw file instead, since that's what people copy from their address bar. */
export function rawLink(link: string): URL | null {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null; // a user name or password in a link would be sent along
  const m = u.hostname === "github.com" ? /^\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(u.pathname) : null;
  return m ? new URL(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`) : u;
}

/** Check a widget file's text. The answer is the widget, or one plain line saying what's wrong. */
export function readWidget(text: string): Got {
  if (new TextEncoder().encode(text).length > MAX_WIDGET_BYTES) return TOO_BIG; // the limit is in bytes, not letters
  let json: unknown;
  try { json = JSON.parse(text); } catch { return { ok: false, why: "That isn't a widget file: it isn't JSON." }; }
  const r = WidgetFile.safeParse(json);
  if (r.success) return { ok: true, file: r.data };
  const h = json as { format?: unknown };
  if (h?.format !== "crackedui.widget") return { ok: false, why: "That isn't a CrackedUI widget file." };
  // said by part, not in the checker's words ("widget.style.radius: Too big"), which name nothing a person can act on
  const part = (p: PropertyKey[]) => p[0] === "name" || p[0] === "author" ? "its name" : p[1] === "style" ? "its colours, corners or font"
    : p[1] === "props" ? "the widget's own settings" : "the file's top level";
  const parts = [...new Set(r.error.issues.map((i) => part(i.path)))];
  return { ok: false, why: `It has settings this app can't read, in ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0]}, so it wasn't added. Nothing in it was run.` };
}

/** Download a widget file from an https:// link, at most 64 KB and 10 seconds, and check it. Never throws. */
export async function fetchWidget(link: string): Promise<Got> {
  const url = rawLink(link);
  if (!url) return { ok: false, why: "Paste a full link that starts with https://, with no user name or password in it." };
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10_000); // covers the body too, not just the headers
  try {
    const res = await fetch(url, { signal: stop.signal, credentials: "omit", redirect: "follow" });
    if (res.url && !res.url.startsWith("https://")) return { ok: false, why: "That link sends you on to a page that isn't https://, so it wasn't read." };
    if (!res.ok) return { ok: false, why: `The site answered ${res.status}, so there's nothing to add.` };
    if (Number(res.headers.get("content-length") ?? 0) > MAX_WIDGET_BYTES) return TOO_BIG;
    return readWidget(await capped(res));
  } catch { return FAILED; } finally { clearTimeout(timer); }
}

/** The body as text, but stop reading past the limit: a site can leave out the size or lie about it. */
async function capped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, MAX_WIDGET_BYTES + 1);
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length;
    if (n > MAX_WIDGET_BYTES) { await reader.cancel(); break; } // readWidget then says it's too big
  }
  const all = new Uint8Array(n); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return new TextDecoder().decode(all);
}
