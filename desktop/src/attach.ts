import { headerSize, MAX_BYTES, MAX_PIXELS, MAX_SIDE, sniff } from "./pictures";

/*
 * Files you add to a Qloudy Agent message: pictures, PDFs and plain text. Each is checked here, by its bytes and not its
 * name, before anything else sees it. Pictures are drawn again at most 1568 px on a side for Claude (the size it reads
 * best, and it drops hidden details such as where a photo was taken); the original stays as it is, for a wallpaper.
 */
export type Attachment = {
  id: number; kind: "image" | "pdf" | "text"; name: string; file: File;
  /** What Claude gets: base64 for a picture or PDF, the words themselves for text. */
  data: string; mime: string;
  /** For the little picture in the chat. */
  url?: string;
};
export const MAX_FILES = 4;
/** What one message can carry to Claude, as base64: inside Anthropic's 32 MB request limit, with room for the rest. */
export const MAX_SEND = 24_000_000;
export const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown,text/csv,application/json,.txt,.md,.csv,.json";
const MAX_PDF = 10_000_000, MAX_TEXT = 200_000, MAX_CLAUDE_PICTURE = 5_000_000, SIDE = 1568;
const TEXT_EXT = /\.(txt|md|csv|json)$/i;
let nextId = 1;

const mb = (n: number) => `${(n / 1_000_000).toFixed(0)} MB`;
const name = (f: File) => [...f.name.replace(/[\u0000-\u001f]/g, "").trim()].slice(0, 60).join("") || "file";

function base64(b: Uint8Array) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); // in pieces: one call with millions of arguments overflows
  return btoa(s);
}

/** The picture drawn again as a JPEG no bigger than Claude needs, or null where this window can't draw it (tests). */
async function redraw(f: Blob): Promise<Uint8Array | null> {
  if (typeof createImageBitmap !== "function") return null;
  const img = await createImageBitmap(f), k = Math.min(1, SIDE / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // a see-through PNG would turn black as a JPEG
  g.drawImage(img, 0, 0, c.width, c.height); img.close();
  const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  return out ? new Uint8Array(await out.arrayBuffer()) : null;
}

/** Checks one file and readies it for Claude, or says in plain words why it can't come along. */
export async function readAttachment(f: File): Promise<Attachment | string> {
  const n = name(f);
  if (!f.size) return `${n} is empty.`;
  const head = new Uint8Array(await f.slice(0, 16).arrayBuffer()), pic = sniff(head);
  if (pic) {
    if (f.size > MAX_BYTES) return `${n} is ${mb(f.size)}. Pictures can be up to ${mb(MAX_BYTES)}.`;
    const dims = headerSize(new Uint8Array(await f.arrayBuffer()), pic); // read from the header before decoding, so a picture that claims to be huge can't fill memory
    if (!dims || !dims.width || !dims.height) return `${n} looks like a picture but its size can't be read. It may be damaged.`;
    if (dims.width > MAX_SIDE || dims.height > MAX_SIDE || dims.width * dims.height > MAX_PIXELS) return `${n} is ${dims.width} × ${dims.height} pixels. Pictures can be up to ${MAX_SIDE} pixels on a side.`;
    let bytes: Uint8Array | null = null;
    try { bytes = await redraw(f); } catch { return `${n} looks like a picture but couldn't be opened. It may be damaged.`; }
    if (!bytes) { if (f.size > MAX_CLAUDE_PICTURE) return `${n} is too big to send.`; bytes = new Uint8Array(await f.arrayBuffer()); }
    return { id: nextId++, kind: "image", name: n, file: f, data: base64(bytes), mime: sniff(bytes) ?? pic, url: URL.createObjectURL(f) }; // the url is for the tray only: let go with release()
  }
  if (String.fromCharCode(...head.subarray(0, 5)) === "%PDF-") {
    if (f.size > MAX_PDF) return `${n} is ${mb(f.size)}. PDFs can be up to ${mb(MAX_PDF)}.`;
    return { id: nextId++, kind: "pdf", name: n, file: f, data: base64(new Uint8Array(await f.arrayBuffer())), mime: "application/pdf" };
  }
  if (TEXT_EXT.test(f.name) || f.type.startsWith("text/")) {
    if (f.size > MAX_TEXT) return `${n} is too long. Text files can be up to 200 KB.`;
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(await f.arrayBuffer()); } catch { return `${n} isn't plain text.`; }
    if (text.includes("\u0000")) return `${n} isn't plain text.`;
    return { id: nextId++, kind: "text", name: n, file: f, data: text, mime: "text/plain" };
  }
  return `${n} can't be sent. Add a picture (JPEG, PNG or WebP), a PDF, or a text file.`;
}

/** Lets go of the little pictures' memory once a file is taken off. */
export const release = (a: Attachment) => { if (a.url) URL.revokeObjectURL(a.url); };
