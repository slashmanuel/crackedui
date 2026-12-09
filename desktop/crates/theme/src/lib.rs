//! The theme contract, schema version 1 (docs/architecture-decisions.md, Q2, approved 7 Dec 2026).
//! Mirrors `src/schema/theme.ts` rule for rule. Both are tested against the same files in `resources/default-themes`
//! and `resources/theme-fixtures`, and `src/schema/parity.test.ts` compares their verdicts file by file.
//!
//! UNVERIFIED: written while Smart App Control blocks every cargo build on the main dev PC. Not compiled or tested yet.
//!
//! Order of checks: raw bytes (raw.rs) → header (is it a theme, and new enough for this app?) → strict shape
//! (serde; unknown keys fail) → `check` (ranges, patterns, cross-references).

mod raw;
pub use raw::{parse_bytes, MAX_THEME_BYTES};

use serde::{de::Error as _, Deserialize, Deserializer, Serialize, Serializer};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};

/// Must equal "version" in package.json; a test checks it.
pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

/* ---------- value types ---------- */

/// A whole number. JSON has one number type and JS reads 8.0 as 8, so a whole float passes too.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(transparent)]
pub struct Whole(pub i64);

impl<'de> Deserialize<'de> for Whole {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let n = f64::deserialize(d)?;
        // the same as Number.isSafeInteger, which Zod's z.int() uses
        if n.fract() != 0.0 || n.abs() > 9_007_199_254_740_991.0 {
            return Err(D::Error::custom("expected a whole number"));
        }
        Ok(Whole(n as i64))
    }
}

/// A value that may be a number or text: a length or "auto", a radius or a token link. `check` decides which text is allowed.
#[derive(Debug, Clone, PartialEq)]
pub enum NumOrText {
    Num(Whole),
    Text(String),
}

impl<'de> Deserialize<'de> for NumOrText {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        match Value::deserialize(d)? {
            Value::String(s) => Ok(NumOrText::Text(s)),
            n @ Value::Number(_) => Whole::deserialize(n).map(NumOrText::Num).map_err(D::Error::custom),
            _ => Err(D::Error::custom("expected a number or text")),
        }
    }
}

impl Serialize for NumOrText {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        match self {
            NumOrText::Num(n) => n.serialize(s),
            NumOrText::Text(t) => t.serialize(s),
        }
    }
}

/// An optional field: may be missing, but not null (Zod's `.optional()` rejects null too).
fn present<'de, D: Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    String::deserialize(d).map(Some)
}

/* ---------- the shape ---------- */

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Theme {
    pub format: String,
    pub schema_version: Whole,
    pub metadata: Metadata,
    pub compatibility: Compatibility,
    pub design_tokens: DesignTokens,
    pub assets: Vec<Asset>,
    pub displays: Vec<Display>,
    pub components: Vec<Component>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Metadata {
    pub id: String,
    pub name: String,
    pub version: String,
    #[serde(default, deserialize_with = "present", skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(default, deserialize_with = "present", skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Compatibility {
    pub minimum_app_version: String,
    pub minimum_runtime_version: String,
    pub platforms: Vec<Platform>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Windows,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DesignTokens {
    pub color: BTreeMap<String, String>,
    pub typography: BTreeMap<String, UiFont>,
    pub radius: BTreeMap<String, Whole>,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum UiFont {
    System,
    Rounded,
    Serif,
    Mono,
    Tech,
}
const UI_FONTS: [&str; 5] = ["system", "rounded", "serif", "mono", "tech"];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Asset {
    pub id: String,
    pub kind: AssetKind,
    pub file: String,
    pub sha256: String,
    pub bytes: Whole,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AssetKind {
    Image,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Display {
    pub id: String,
    #[serde(rename = "match")]
    pub matches: DisplayMatch,
    pub wallpaper: DisplayWallpaper,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DisplayMatch {
    Primary,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DisplayWallpaper {
    pub asset: String,
    pub fit: WallpaperFit,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WallpaperFit {
    Cover,
    Contain,
    Center,
    Tile,
}

/// Where a component sits: its anchor point pinned to the same point of the display, then moved by x and y.
/// Lengths are device-independent pixels; "auto" lets the component size itself.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    pub anchor: Anchor,
    pub x: Whole,
    pub y: Whole,
    pub width: NumOrText,
    pub height: NumOrText,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Anchor {
    TopLeft,
    TopCenter,
    TopRight,
    CenterLeft,
    Center,
    CenterRight,
    BottomLeft,
    BottomCenter,
    BottomRight,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Layer {
    AboveWindows,
    Desktop,
}

/// Passing `check` doesn't make a pin safe to launch: pins in an imported theme need the person's yes, one by one
/// (docs/architecture-decisions.md, Security, decided 7 Dec 2026).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PinnedApp {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DockComponent {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub display: String,
    pub layer: Layer,
    pub frame: Frame,
    pub style: DockStyle,
    pub props: DockProps,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DockStyle {
    pub background: String,
    pub accent: String,
    pub radius: NumOrText,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DockProps {
    pub icon_size: Whole,
    pub auto_hide: bool,
    pub pinned: Vec<PinnedApp>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ClockComponent {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub display: String,
    pub layer: Layer,
    pub frame: Frame,
    pub style: ClockStyle,
    pub props: ClockProps,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ClockStyle {
    pub color: String,
    pub font: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ClockProps {
    pub hour12: bool,
    pub show_date: bool,
}

/// A component, picked by its "type" field. Each kind is a strict struct, so unknown keys fail.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(untagged)]
pub enum Component {
    Dock(DockComponent),
    Clock(ClockComponent),
}

impl<'de> Deserialize<'de> for Component {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let v = Value::deserialize(d)?;
        let r = match v.get("type").and_then(Value::as_str) {
            Some("dock") => serde_json::from_value(v).map(Component::Dock),
            Some("clock") => serde_json::from_value(v).map(Component::Clock),
            _ => return Err(D::Error::custom("type: expected \"dock\" or \"clock\"")),
        };
        r.map_err(D::Error::custom)
    }
}

impl Component {
    fn id(&self) -> &str {
        match self {
            Component::Dock(c) => &c.id,
            Component::Clock(c) => &c.id,
        }
    }
    fn display(&self) -> &str {
        match self {
            Component::Dock(c) => &c.display,
            Component::Clock(c) => &c.display,
        }
    }
    fn frame(&self) -> &Frame {
        match self {
            Component::Dock(c) => &c.frame,
            Component::Clock(c) => &c.frame,
        }
    }
}

/* ---------- rules serde can't express; each matches a Zod rule in theme.ts ---------- */

const ID: &str = "lowercase words joined by dashes";
const LABEL: &str = "1 to 40 characters, no control characters, no space at either end";
const SEMVER: &str = "a version like 1.0.0";
const COLOUR: &str = "a colour like #5fe3cf, or a token link like {color.accent}";

/// Lowercase ASCII words of letters and digits, joined by single dashes.
fn words(s: &str) -> bool {
    !s.is_empty() && s.split('-').all(|w| !w.is_empty() && w.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
}
fn is_id(s: &str) -> bool {
    s.len() <= 40 && words(s)
}
/// Same rule as `label` in theme.ts: 1 to 40 UTF-16 units, no U+0000 to U+001F, no space at either end.
fn label(s: &str) -> bool {
    (1..=40).contains(&s.encode_utf16().count()) && !s.starts_with(' ') && !s.ends_with(' ') && !s.chars().any(|c| c <= '\u{1f}')
}
fn semver(s: &str) -> bool {
    s.split('.').count() == 3 && s.split('.').all(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}
fn hex(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit())
}
/// A token link, exactly {group.name}: returns the group and the name.
fn link(s: &str) -> Option<(&str, &str)> {
    let (g, n) = s.strip_prefix('{')?.strip_suffix('}')?.split_once('.')?;
    (!g.is_empty() && g.bytes().all(|b| b.is_ascii_lowercase()) && words(n)).then_some((g, n))
}
/// `newer(a, b)`: version a is newer than b. Only called on strings that pass `semver`.
fn newer(a: &str, b: &str) -> bool {
    let n = |s: &str| s.split('.').map(|x| x.parse::<f64>().unwrap_or(0.0)).collect::<Vec<_>>();
    for (x, y) in n(a).iter().zip(n(b).iter()) {
        if x != y {
            return x > y;
        }
    }
    false
}
fn ends_with_ext(s: &str, exts: &[&str]) -> bool {
    s.rsplit_once('.').is_some_and(|(stem, e)| !stem.is_empty() && exts.iter().any(|x| e.eq_ignore_ascii_case(x)))
}
/// Windows treats these names as devices whatever the extension: nul.jpg is not a file.
fn device(file: &str) -> bool {
    let stem = file.split('.').next().unwrap_or("").to_ascii_lowercase();
    matches!(stem.as_str(), "con" | "prn" | "aux" | "nul")
        || (stem.len() == 4 && (stem.starts_with("com") || stem.starts_with("lpt")) && matches!(stem.as_bytes()[3], b'1'..=b'9'))
}
/// A file name only, resolved inside the app's folder for that kind of asset: no folders, so no way out of it.
fn file_name(s: &str) -> bool {
    s.len() <= 80
        && s.bytes().next().is_some_and(|b| b.is_ascii_alphanumeric())
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        && ends_with_ext(s, &["jpg", "jpeg", "png", "webp"])
        && !device(s)
}
fn pinned_path(s: &str) -> bool {
    let b = s.as_bytes();
    let drive = b.len() >= 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && b[2] == b'\\';
    // `drive` first: the first 3 bytes are then ASCII, so slicing at 3 can't split a character
    s.encode_utf16().count() <= 260
        && drive
        && !s[3..].chars().any(|c| "<>\"|?*:".contains(c) || c <= '\u{1f}')
        && ends_with_ext(&s[3..], &["exe", "lnk"])
}
fn first_repeat<'a>(ids: impl Iterator<Item = &'a str>) -> Option<usize> {
    let mut seen = HashSet::new();
    ids.enumerate().find(|(_, id)| !seen.insert(*id)).map(|(i, _)| i)
}

/// Every rule the shape can't carry. Problems name the field, like "components.0.props.iconSize: 32 to 80".
pub fn check(t: &Theme) -> Vec<String> {
    let mut p = Vec::new();
    let mut need = |ok: bool, at: &str, msg: &str| {
        if !ok {
            p.push(format!("{at}: {msg}"));
        }
    };

    need(t.format == "crackedui.theme", "format", "expected \"crackedui.theme\"");
    need(t.schema_version.0 == 1, "schemaVersion", "expected 1");

    let m = &t.metadata;
    need(is_id(&m.id), "metadata.id", ID);
    need(label(&m.name), "metadata.name", LABEL);
    need(semver(&m.version), "metadata.version", SEMVER);
    if let Some(a) = &m.author {
        need(label(a), "metadata.author", LABEL);
    }
    if let Some(d) = &m.description {
        need(d.encode_utf16().count() <= 280 && !d.chars().any(|c| c <= '\u{1f}'), "metadata.description", "at most 280 characters, no control characters");
    }

    let c = &t.compatibility;
    need(semver(&c.minimum_app_version) && !newer(&c.minimum_app_version, APP_VERSION), "compatibility.minimumAppVersion", SEMVER);
    need(semver(&c.minimum_runtime_version), "compatibility.minimumRuntimeVersion", SEMVER);
    need(!c.platforms.is_empty() && c.platforms.iter().collect::<HashSet<_>>().len() == c.platforms.len(), "compatibility.platforms", "each platform once, at least one");

    let tk = &t.design_tokens;
    for (g, n) in [("color", tk.color.len()), ("typography", tk.typography.len()), ("radius", tk.radius.len())] {
        need(n <= 64, &format!("designTokens.{g}"), "at most 64 tokens in a group");
    }
    for k in tk.color.keys().chain(tk.typography.keys()).chain(tk.radius.keys()) {
        need(k.len() <= 32 && words(k), &format!("designTokens.{k}"), "token names are lowercase words joined by dashes");
    }
    for (k, v) in &tk.color {
        need(hex(v), &format!("designTokens.color.{k}"), "a colour like #5fe3cf");
    }
    for (k, v) in &tk.radius {
        need((0..=48).contains(&v.0), &format!("designTokens.radius.{k}"), "0 to 48");
    }

    need(t.assets.len() <= 64, "assets", "at most 64");
    for (i, a) in t.assets.iter().enumerate() {
        need(is_id(&a.id), &format!("assets.{i}.id"), ID);
        need(file_name(&a.file), &format!("assets.{i}.file"), "a file name like midnight-city.jpg");
        need(a.sha256.len() == 64 && a.sha256.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)), &format!("assets.{i}.sha256"), "64 lowercase hex characters");
        need((1..=50_000_000).contains(&a.bytes.0), &format!("assets.{i}.bytes"), "1 to 50000000");
    }
    if let Some(i) = first_repeat(t.assets.iter().map(|a| a.id.as_str())) {
        need(false, &format!("assets.{i}.id"), "this asset id is used twice");
    }

    need(t.displays.len() == 1, "displays", "exactly one display for now");
    for (i, d) in t.displays.iter().enumerate() {
        need(is_id(&d.id), &format!("displays.{i}.id"), ID);
        need(is_id(&d.wallpaper.asset), &format!("displays.{i}.wallpaper.asset"), ID);
        need(t.assets.iter().any(|a| a.id == d.wallpaper.asset), &format!("displays.{i}.wallpaper.asset"), "no asset with this id");
    }

    need(t.components.len() <= 32, "components", "at most 32");
    for (i, comp) in t.components.iter().enumerate() {
        let at = |f: &str| format!("components.{i}.{f}");
        need(is_id(comp.id()), &at("id"), ID);
        need(is_id(comp.display()), &at("display"), ID);
        need(t.displays.iter().any(|d| d.id == comp.display()), &at("display"), "no display with this id");
        let f = comp.frame();
        need((-10000..=10000).contains(&f.x.0), &at("frame.x"), "-10000 to 10000");
        need((-10000..=10000).contains(&f.y.0), &at("frame.y"), "-10000 to 10000");
        for (k, v) in [("width", &f.width), ("height", &f.height)] {
            let ok = match v {
                NumOrText::Num(n) => (1..=10000).contains(&n.0),
                NumOrText::Text(s) => s == "auto",
            };
            need(ok, &at(&format!("frame.{k}")), "1 to 10000, or \"auto\"");
        }

        // style values: a literal of the right kind, or a link to a token of the right group that exists
        let mut links: Vec<(&str, &str, &str)> = Vec::new(); // (field, link text, token group it must point at)
        match comp {
            Component::Dock(d) => {
                need(hex(&d.style.background) || link(&d.style.background).is_some(), &at("style.background"), COLOUR);
                need(hex(&d.style.accent) || link(&d.style.accent).is_some(), &at("style.accent"), COLOUR);
                links.extend([("background", d.style.background.as_str(), "color"), ("accent", d.style.accent.as_str(), "color")]);
                match &d.style.radius {
                    NumOrText::Num(n) => need((0..=48).contains(&n.0), &at("style.radius"), "0 to 48"),
                    NumOrText::Text(s) => {
                        need(link(s).is_some(), &at("style.radius"), "a token link like {radius.md}");
                        links.push(("radius", s.as_str(), "radius"));
                    }
                }
                need((32..=80).contains(&d.props.icon_size.0), &at("props.iconSize"), "32 to 80");
                need(d.props.pinned.len() <= 24, &at("props.pinned"), "at most 24 apps");
                for (j, a) in d.props.pinned.iter().enumerate() {
                    need(label(&a.name), &at(&format!("props.pinned.{j}.name")), LABEL);
                    need(pinned_path(&a.path), &at(&format!("props.pinned.{j}.path")), "a full path to an .exe or .lnk file");
                }
            }
            Component::Clock(k) => {
                need(hex(&k.style.color) || link(&k.style.color).is_some(), &at("style.color"), COLOUR);
                need(UI_FONTS.contains(&k.style.font.as_str()) || link(&k.style.font).is_some(), &at("style.font"), "a font name, or a token link like {typography.ui}");
                links.extend([("color", k.style.color.as_str(), "color"), ("font", k.style.font.as_str(), "typography")]);
            }
        }
        for (field, value, want) in links {
            if let Some((group, name)) = link(value) {
                let exists = match want {
                    "color" => tk.color.contains_key(name),
                    "typography" => tk.typography.contains_key(name),
                    _ => tk.radius.contains_key(name),
                };
                need(group == want, &at(&format!("style.{field}")), &format!("links to {value}, but {field} needs a {want} token"));
                need(group != want || exists, &at(&format!("style.{field}")), &format!("there's no token called {value}"));
            }
        }
    }
    if let Some(i) = first_repeat(t.components.iter().map(Component::id)) {
        need(false, &format!("components.{i}.id"), "this component id is used twice");
    }
    p
}

/// Read leniently first, so an old app says "update CrackedUI" instead of a confusing "unknown key".
fn header(v: &Value) -> Option<String> {
    let Some(o) = v.as_object() else { return Some("file: not a theme (expected a JSON object)".into()) };
    if o.get("format").and_then(Value::as_str) != Some("crackedui.theme") {
        return Some("format: not a CrackedUI theme (expected \"crackedui.theme\")".into());
    }
    if let Some(n) = o.get("schemaVersion").and_then(Value::as_f64).filter(|n| *n > 1.0) {
        return Some(format!("schemaVersion: made for a newer CrackedUI (theme format {n}). Update CrackedUI to open it."));
    }
    let need = o.get("compatibility").and_then(|c| c.get("minimumAppVersion")).and_then(Value::as_str);
    if let Some(need) = need.filter(|s| semver(s) && newer(s, APP_VERSION)) {
        return Some(format!("compatibility.minimumAppVersion: needs CrackedUI {need} or newer (this is {APP_VERSION})"));
    }
    None
}

/// Check parsed JSON: header, then shape, then rules.
pub fn check_value(v: Value) -> Result<Theme, Vec<String>> {
    if let Some(h) = header(&v) {
        return Err(vec![h]);
    }
    let t: Theme = serde_json::from_value(v).map_err(|e| vec![format!("file: {e}")])?;
    let p = check(&t);
    if p.is_empty() {
        Ok(t)
    } else {
        Err(p)
    }
}

/// Check a theme file's bytes: the full path an imported file takes.
pub fn check_bytes(bytes: &[u8]) -> Result<Theme, Vec<String>> {
    check_value(parse_bytes(bytes)?)
}

/// What applying this theme needs from the runtime, worked out from its content so it can't disagree with it.
pub fn required_capabilities(t: &Theme) -> Vec<String> {
    let mut out = vec!["wallpaper.static".to_string()];
    for c in &t.components {
        let cap = match c {
            Component::Dock(_) => "component.dock",
            Component::Clock(_) => "component.clock",
        }
        .to_string();
        if !out.contains(&cap) {
            out.push(cap);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs, path::PathBuf};

    fn root() -> PathBuf {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
    }
    fn files(dir: &str) -> Vec<(String, Vec<u8>)> {
        let dir = root().join("resources").join(dir);
        let mut out: Vec<_> = fs::read_dir(&dir)
            .unwrap_or_else(|e| panic!("{}: {e}", dir.display()))
            .map(|e| e.unwrap().path())
            .filter(|p| p.extension().is_some_and(|x| x == "json"))
            .map(|p| (p.file_name().unwrap().to_string_lossy().into_owned(), fs::read(&p).unwrap()))
            .collect();
        out.sort();
        out
    }

    #[test]
    fn accepts_the_six_templates_and_valid_fixtures() {
        let mut all = files("default-themes");
        assert_eq!(all.len(), 7);
        all.extend(files("theme-fixtures/valid"));
        for (name, bytes) in all {
            if let Err(p) = check_bytes(&bytes) {
                panic!("{name} should pass: {p:?}");
            }
        }
    }

    #[test]
    fn rejects_every_broken_fixture() {
        let bad = files("theme-fixtures/invalid");
        assert!(bad.len() >= 37);
        for (name, bytes) in bad {
            assert!(check_bytes(&bytes).is_err(), "{name} should fail");
        }
    }

    #[test]
    fn rejects_every_raw_fixture_before_the_schema() {
        let bad = files("theme-fixtures/raw-invalid");
        assert!(bad.len() >= 9);
        for (name, bytes) in bad {
            assert!(parse_bytes(&bytes).is_err(), "{name} should fail the raw checks");
        }
    }

    #[test]
    fn round_trips_without_changing_the_file() {
        for (name, bytes) in files("default-themes") {
            let t = check_bytes(&bytes).unwrap();
            let again = serde_json::to_value(&t).unwrap();
            assert_eq!(again, serde_json::from_slice::<Value>(&bytes).unwrap(), "{name}");
        }
    }

    #[test]
    fn explains_a_theme_that_is_too_new() {
        let mut v: Value = serde_json::from_slice(&files("default-themes")[0].1).unwrap();
        v["schemaVersion"] = 2.into();
        v["somethingNew"] = true.into();
        let p = check_value(v).unwrap_err();
        assert_eq!(p.len(), 1);
        assert!(p[0].contains("made for a newer CrackedUI"), "{p:?}");
    }

    #[test]
    fn works_out_capabilities_from_the_content() {
        let t = check_bytes(&files("default-themes")[0].1).unwrap();
        assert_eq!(required_capabilities(&t), ["wallpaper.static", "component.dock", "component.clock"]);
    }

    #[test]
    fn app_version_matches_package_json() {
        let pkg: Value = serde_json::from_slice(&fs::read(root().join("package.json")).unwrap()).unwrap();
        assert_eq!(pkg["version"], APP_VERSION);
    }
}
