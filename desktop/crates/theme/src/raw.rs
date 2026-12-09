//! Checks on a theme file's bytes, before its JSON is read as a theme. Mirrors `src/schema/raw.ts`;
//! both are tested against `resources/theme-fixtures/raw-invalid`.

use serde::de::{self, Deserialize, Deserializer, MapAccess, SeqAccess, Visitor};
use serde_json::Value;
use std::{collections::HashSet, fmt};

pub const MAX_THEME_BYTES: usize = 256 * 1024;

/// Size, encoding, duplicate keys and lone surrogates, then the parsed JSON.
pub fn parse_bytes(bytes: &[u8]) -> Result<Value, Vec<String>> {
    let fail = |m: String| -> Result<Value, Vec<String>> { Err(vec![format!("file: {m}")]) };
    if bytes.len() > MAX_THEME_BYTES {
        return fail(format!("larger than {} KB", MAX_THEME_BYTES / 1024));
    }
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        return fail("starts with a byte order mark; save it as UTF-8 without one".into());
    }
    let Ok(text) = std::str::from_utf8(bytes) else { return fail("not valid UTF-8".into()) };
    // serde_json stops at 128 levels of nesting, raw.ts at 32. A file in between fails the schema in both, so verdicts match.
    // Reading keys and strings into Rust Strings also rejects lone surrogate escapes like \ud800 (checked by the fixtures).
    if let Err(e) = serde_json::from_str::<Unique>(text) {
        return fail(e.to_string());
    }
    serde_json::from_str(text).map_err(|e| vec![format!("file: {e}")])
}

/// Walks the whole document and fails on a key that appears twice in one object.
/// Keys are compared after decoding, so "accent" and "accent" count as the same key.
struct Unique;

impl<'de> Deserialize<'de> for Unique {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        d.deserialize_any(UniqueVisitor)
    }
}

struct UniqueVisitor;

impl<'de> Visitor<'de> for UniqueVisitor {
    type Value = Unique;
    fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
        f.write_str("JSON")
    }
    fn visit_bool<E: de::Error>(self, _: bool) -> Result<Unique, E> { Ok(Unique) }
    fn visit_i64<E: de::Error>(self, _: i64) -> Result<Unique, E> { Ok(Unique) }
    fn visit_u64<E: de::Error>(self, _: u64) -> Result<Unique, E> { Ok(Unique) }
    fn visit_f64<E: de::Error>(self, _: f64) -> Result<Unique, E> { Ok(Unique) }
    fn visit_str<E: de::Error>(self, _: &str) -> Result<Unique, E> { Ok(Unique) }
    fn visit_unit<E: de::Error>(self) -> Result<Unique, E> { Ok(Unique) }
    fn visit_seq<A: SeqAccess<'de>>(self, mut s: A) -> Result<Unique, A::Error> {
        while s.next_element::<Unique>()?.is_some() {}
        Ok(Unique)
    }
    fn visit_map<A: MapAccess<'de>>(self, mut m: A) -> Result<Unique, A::Error> {
        let mut seen = HashSet::new();
        while let Some(k) = m.next_key::<String>()? {
            m.next_value::<Unique>()?;
            if !seen.insert(k.clone()) {
                return Err(de::Error::custom(format!("\"{k}\" appears twice in the same object")));
            }
        }
        Ok(Unique)
    }
}
