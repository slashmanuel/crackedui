/*
 * Checks on a theme file's raw bytes, before and right after JSON parsing. Mirrored in crates/theme/src/raw.rs.
 * They catch what a schema can't see: the file's size, broken text encoding, a key written twice
 * (JavaScript keeps the last one, Rust refuses the file) and invalid Unicode (JavaScript accepts it, Rust can't hold it).
 */
export const MAX_THEME_BYTES = 256 * 1024;
// no valid theme nests deeper than 6; the limit keeps the recursive checks below from running out of stack
export const MAX_DEPTH = 32;

type Parsed = { ok: true; json: unknown } | { ok: false; problems: string[] };
const fail = (p: string): Parsed => ({ ok: false, problems: [`file: ${p}`] });

export function parseThemeBytes(bytes: Uint8Array): Parsed {
  if (bytes.length > MAX_THEME_BYTES) return fail("larger than 256 KB");
  let text: string;
  try {
    // ignoreBOM keeps a byte-order mark in the text, so JSON.parse refuses it, as serde_json does
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return fail("not valid UTF-8 text");
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return fail(`not valid JSON (${(e as Error).message})`);
  }
  let dup: string | null;
  try {
    dup = findDuplicateKey(text);
  } catch {
    return fail(`nested more than ${MAX_DEPTH} levels deep`);
  }
  if (dup !== null) return fail(`the key "${dup}" appears twice in one object`);
  if (hasLoneSurrogate(json)) return fail("contains invalid Unicode (a lone surrogate)");
  return { ok: true, json };
}

/** Runs on text that already parsed as JSON, so every string followed by a colon is a key. Throws past MAX_DEPTH. */
export function findDuplicateKey(text: string): string | null {
  const stack: (Set<string> | null)[] = []; // one Set per open object, null per open array
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      let k = j + 1;
      while (k < text.length && " \t\n\r".includes(text[k])) k++;
      const top = stack[stack.length - 1];
      if (text[k] === ":" && top) {
        const key: string = JSON.parse(text.slice(i, j + 1)); // decoded, so "a" and "a" count as the same key
        if (top.has(key)) return key;
        top.add(key);
      }
      i = j;
    } else if (c === "{" || c === "[") {
      stack.push(c === "{" ? new Set() : null);
      if (stack.length > MAX_DEPTH) throw new RangeError("nested too deeply");
    }
    else if (c === "}" || c === "]") stack.pop();
  }
  return null;
}

const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
function hasLoneSurrogate(v: unknown): boolean {
  if (typeof v === "string") return LONE.test(v);
  if (Array.isArray(v)) return v.some(hasLoneSurrogate);
  if (v && typeof v === "object") return Object.entries(v).some(([k, x]) => LONE.test(k) || hasLoneSurrogate(x));
  return false;
}
