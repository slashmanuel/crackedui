//! The theme contract, theme formats 1 to 7 (the header of `src/schema/theme.ts` says where each was approved).
//! Mirrors `src/schema/theme.ts` and `src/schema/widgets.ts` rule for rule. Both are tested against the same files in
//! `resources/default-themes` and `resources/theme-fixtures`, and `src/schema/parity.test.ts` compares their verdicts.
//!
//! Order of checks: raw bytes (raw.rs) → header (is it a theme, and new enough for this app?) → strict shape
//! (serde; unknown keys fail) → `check` (ranges, patterns, cross-references).
//! A component's style and props differ by type, so they are read loosely and `check` holds each type to its exact
//! fields (the `KINDS` table): a missing or extra field fails, as Zod's strict objects do.

mod raw;
pub use raw::{parse_bytes, MAX_THEME_BYTES};

use serde::{de::Error as _, Deserialize, Deserializer, Serialize, Serializer};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};

/// Must equal "version" in package.json; a test checks it.
pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
/// The newest theme format this reader knows.
pub const SCHEMA_VERSION: i64 = 7;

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
fn some<'de, D: Deserializer<'de>, T: Deserialize<'de>>(d: D) -> Result<Option<T>, D::Error> {
    T::deserialize(d).map(Some)
}

/// A strict struct whose fields are all optional, each missing or set but never null.
macro_rules! optional_fields {
    ($(#[$m:meta])* $name:ident { $($f:ident: $t:ty),* $(,)? }) => {
        $(#[$m])*
        #[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
        #[serde(rename_all = "camelCase", deny_unknown_fields)]
        pub struct $name {
            $(#[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")] pub $f: Option<$t>,)*
        }
    };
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
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub windows: Option<WindowStyle>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub cursor: Option<BTreeMap<String, String>>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub sounds: Option<BTreeMap<String, String>>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub desktop: Option<DesktopStyle>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub shortcuts: Option<Vec<Shortcut>>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub edge: Option<EdgeStyle>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub motion: Option<MotionStyle>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub layout: Option<ThemeLayout>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub system: Option<SystemLook>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Metadata {
    pub id: String,
    pub name: String,
    pub version: String,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub author: Option<String>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Compatibility {
    pub minimum_app_version: String,
    pub minimum_runtime_version: String,
    pub platforms: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DesignTokens {
    pub color: BTreeMap<String, String>,
    pub typography: BTreeMap<String, String>,
    pub radius: BTreeMap<String, Whole>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Asset {
    pub id: String,
    pub kind: String,
    pub file: String,
    pub sha256: String,
    pub bytes: Whole,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Display {
    pub id: String,
    #[serde(rename = "match")]
    pub matches: String,
    pub wallpaper: DisplayWallpaper,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct DisplayWallpaper {
    pub asset: String,
    pub fit: String,
}

/// Where a component sits: its anchor point pinned to the same point of the display, then moved by x and y.
/// Lengths are device-independent pixels; "auto" lets the component size itself.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    pub anchor: String,
    pub x: Whole,
    pub y: Whole,
    pub width: NumOrText,
    pub height: NumOrText,
}

/// Passing `check` doesn't make a pin safe to launch: pins in an imported theme need the person's yes, one by one
/// (docs/architecture-decisions.md, Security, decided 7 Dec 2026).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PinnedApp {
    pub name: String,
    pub path: String,
}

/// A part the app draws itself. Its style and props depend on its type; `check` holds them to that type's fields.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Component {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub display: String,
    pub layer: String,
    pub frame: Frame,
    pub style: BTreeMap<String, NumOrText>,
    pub props: Props,
}

optional_fields!(
    /// Every props field any component type has. A widget's own fields (kind to text) are here too.
    Props {
        icon_size: Whole, auto_hide: bool, pinned: Vec<PinnedApp>, magnify: Whole,
        hour12: bool, show_date: bool, face: String,
        position: String, height: Whole, labels: bool, centered: bool, look: String, items: Vec<String>, tray_icons: Vec<String>,
        hotkey: String, width: Whole, results: Whole, web_search: bool,
        columns: Whole, show_recent: bool,
        toggles: Vec<String>, show_media: bool,
        side: String, clock: bool, workspaces: Whole,
        edge: String, tabs: Vec<String>,
        show_calendar: bool,
        shows: Vec<String>, expand_on_hover: bool,
        kind: String, units: String, week_start: String, label: String, date: String, text: String,
    }
);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WindowStyle {
    pub border: String,
    pub corners: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DesktopStyle {
    pub corner: String,
    pub icon_size: Whole,
    pub spacing_x: Whole,
    pub spacing_y: Whole,
    pub label: String,
    pub label_shadow: bool,
    pub tint: String,
    pub tint_strength: Whole,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Shortcut {
    pub id: String,
    pub label: String,
    pub target: ShortcutTarget,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    #[serde(default, deserialize_with = "some", skip_serializing_if = "Option::is_none")]
    pub hotkey: Option<String>,
    pub col: Whole,
    pub row: Whole,
    pub enabled: bool,
}

/// Where a desktop shortcut goes: an app, a folder, an https:// page, or a page of CrackedUI itself.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ShortcutTarget {
    pub kind: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct EdgeStyle {
    pub thickness: Whole,
    pub color: String,
    pub radius: NumOrText,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MotionStyle {
    pub panels: String,
    pub speed: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ThemeLayout {
    pub id: String,
    pub gap: Whole,
}

optional_fields!(
    /// Format 7: settings Windows draws itself. At least one part must be set.
    SystemLook { appearance: Appearance, accent: String, lock_screen: String }
);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Appearance {
    pub windows: String,
    pub apps: String,
}

/* ---------- the allowed values, the same lists as theme.ts and widgets.ts ---------- */

const UI_FONTS: &[&str] = &["system", "rounded", "serif", "mono", "tech", "display", "handwritten", "condensed", "modern", "geometric"];
const V3_FONTS: &[&str] = &["display", "handwritten", "condensed", "modern", "geometric"];
const ANCHORS: &[&str] = &["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"];
const TRAY: &[&str] = &["wifi", "bluetooth", "volume", "brightness", "night-light", "focus", "battery", "notifications", "language", "power"];
const V3_TOGGLES: &[&str] = &["notifications", "language", "power"];
const LAUNCHER_KEYS: &[&str] = &["alt+space", "ctrl+space", "ctrl+alt+space", "win+shift+space"];
const DASHBOARD_KEYS: &[&str] = &["win+shift+d", "ctrl+alt+shift+d"];
const SHORTCUT_KEYS: &[&str] = &["ctrl+alt+shift+1", "ctrl+alt+shift+2", "ctrl+alt+shift+3", "ctrl+alt+shift+4", "ctrl+alt+shift+5", "ctrl+alt+shift+6", "ctrl+alt+shift+7", "ctrl+alt+shift+8", "ctrl+alt+shift+9"];
const CURSOR_ROLES: &[&str] = &["arrow", "help", "working", "busy", "precision", "text", "unavailable", "resize-vertical", "resize-horizontal", "resize-diagonal-1", "resize-diagonal-2", "move", "link"];
const SOUND_EVENTS: &[&str] = &["click", "open", "close", "notify"];
const LAYOUT_IDS: &[&str] = &["side", "main-notes", "stack", "three", "wide-centre", "grid", "focus"];
const WIDGET_KINDS: &[&str] = &["weather", "calendar", "countdown", "note", "battery", "media"];
const MAX_WIDGETS: usize = 8;
/// File types Windows runs rather than opens: a "folder" ending in one of these could start a program.
const RUNS: &[&str] = &["appinstaller", "application", "appref-ms", "appx", "appxbundle", "bat", "chm", "cmd", "com", "cpl", "diagcab", "dll", "exe", "gadget", "hta", "inf", "iso", "jar", "jnlp", "js", "jse", "library-ms", "lnk", "msc", "msi", "msix", "msixbundle", "msp", "pif", "ps1", "psc1", "psm1", "reg", "scf", "scr", "sct", "search-ms", "settingcontent-ms", "theme", "themepack", "url", "vbe", "vbs", "vhd", "vhdx", "ws", "wsc", "wsf", "wsh", "xll"];

/// One component type: its style fields with the token group each may link to, and its props, required then optional.
struct Kind {
    name: &'static str,
    style: &'static [(&'static str, &'static str)],
    need: &'static [&'static str],
    may: &'static [&'static str],
}
const BG: (&str, &str) = ("background", "color");
const ACCENT: (&str, &str) = ("accent", "color");
const TEXT: (&str, &str) = ("text", "color");
const RADIUS: (&str, &str) = ("radius", "radius");
const FONT: (&str, &str) = ("font", "typography");
const KINDS: &[Kind] = &[
    Kind { name: "dock", style: &[BG, ACCENT, RADIUS], need: &["iconSize", "autoHide", "pinned"], may: &["magnify"] },
    Kind { name: "clock", style: &[("color", "color"), FONT], need: &["hour12", "showDate"], may: &["face"] },
    Kind { name: "taskbar", style: &[BG, ACCENT, TEXT, RADIUS], need: &["position", "height", "labels", "centered", "autoHide"], may: &["look", "items", "trayIcons"] },
    Kind { name: "launcher", style: &[BG, ACCENT, RADIUS, FONT], need: &["hotkey", "width", "results", "webSearch"], may: &[] },
    Kind { name: "start", style: &[BG, ACCENT, RADIUS], need: &["columns", "showRecent", "pinned"], may: &[] },
    Kind { name: "tray", style: &[BG, ACCENT, RADIUS], need: &["toggles", "showMedia"], may: &[] },
    Kind { name: "widget", style: &[BG, TEXT, ACCENT, RADIUS, FONT], need: &["kind", "look"], may: &["units", "weekStart", "label", "date", "text"] },
    Kind { name: "rail", style: &[BG, ACCENT, TEXT, RADIUS], need: &["side", "width", "clock", "workspaces", "autoHide"], may: &[] },
    Kind { name: "dashboard", style: &[BG, ACCENT, TEXT, RADIUS, FONT], need: &["edge", "tabs", "hotkey"], may: &[] },
    Kind { name: "notifications", style: &[BG, ACCENT, TEXT, RADIUS], need: &["showCalendar"], may: &[] },
    Kind { name: "island", style: &[BG, ACCENT, TEXT], need: &["shows", "expandOnHover"], may: &[] },
];
/// A theme has at most one of each of these.
const ONE_EACH: &[&str] = &["taskbar", "launcher", "start", "tray", "rail", "dashboard", "notifications", "island"];

/* ---------- rules serde can't express; each matches a Zod rule ---------- */

const ID: &str = "lowercase words joined by dashes";
const LABEL: &str = "1 to 40 characters, no control characters, no space at either end";
const SEMVER: &str = "a version like 1.0.0";
const COLOUR: &str = "a colour like #5fe3cf, or a token link like {color.accent}";
const NOT_ALLOWED: &str = "not an allowed value here";

fn utf16(s: &str) -> usize {
    s.encode_utf16().count()
}
fn control(s: &str) -> bool {
    s.chars().any(|c| c <= '\u{1f}')
}
/// Lowercase ASCII words of letters and digits, joined by single dashes.
fn words(s: &str) -> bool {
    !s.is_empty() && s.split('-').all(|w| !w.is_empty() && w.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
}
fn is_id(s: &str) -> bool {
    s.len() <= 40 && words(s)
}
/// Same rule as `label` in theme.ts: 1 to 40 UTF-16 units, no U+0000 to U+001F, no space at either end.
fn label(s: &str) -> bool {
    (1..=40).contains(&utf16(s)) && !s.starts_with(' ') && !s.ends_with(' ') && !control(s)
}
/// Same as `shown` in text.ts: no character that is invisible or flips the reading direction.
fn shown(s: &str) -> bool {
    !s.chars().any(|c| {
        matches!(c, '\u{7f}'..='\u{9f}' | '\u{ad}' | '\u{34f}' | '\u{61c}' | '\u{115f}'..='\u{1160}' | '\u{17b4}'..='\u{17b5}' | '\u{180e}'
            | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{2800}' | '\u{3164}' | '\u{feff}' | '\u{ffa0}'
            | '\u{fff9}'..='\u{fffb}' | '\u{e0000}'..='\u{e007f}')
    })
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
fn colour(s: &str) -> bool {
    hex(s) || link(s).is_some()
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
fn unique(a: &[String]) -> bool {
    a.iter().collect::<HashSet<_>>().len() == a.len()
}
/// Windows treats these names as devices whatever the extension, and drops trailing spaces first: "nul .jpg" is not a file.
fn device(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or("").trim_end().to_ascii_lowercase();
    let numbered = (stem.starts_with("com") || stem.starts_with("lpt")) && {
        let mut rest = stem[3..].chars();
        matches!((rest.next(), rest.next()), (Some('1'..='9' | '\u{b9}' | '\u{b2}' | '\u{b3}'), None))
    };
    numbered || matches!(stem.as_str(), "con" | "prn" | "aux" | "nul" | "conin$" | "conout$")
}
/// A file name only, resolved inside the app's folder for that kind of asset: no folders, so no way out of it.
fn file_name(s: &str, exts: &[&str]) -> bool {
    s.len() <= 80
        && s.bytes().next().is_some_and(|b| b.is_ascii_alphanumeric())
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        && s.rsplit_once('.').is_some_and(|(stem, e)| !stem.is_empty() && exts.iter().any(|x| e.eq_ignore_ascii_case(x)))
        && !device(s)
}
/// A Windows path that reads as what it is: no folder or file named like a device, none ending in a space or dot.
fn plain_path(p: &str) -> bool {
    shown(p) && p.split('\\').skip(1).filter(|s| !s.is_empty()).all(|s| !device(s) && !s.ends_with(' ') && !s.ends_with('.'))
}
/// Starts like C:\ and has none of the characters Windows refuses in a path after it.
fn drive_path(s: &str) -> bool {
    let b = s.as_bytes();
    // the first 3 bytes are then ASCII, so slicing at 3 can't split a character
    b.len() >= 3 && b[0].is_ascii_alphabetic() && b[1] == b':' && b[2] == b'\\' && !s[3..].chars().any(|c| "<>\"|?*:".contains(c) || c <= '\u{1f}')
}
fn app_path(s: &str) -> bool {
    utf16(s) <= 260
        && drive_path(s)
        && s[3..].rsplit_once('.').is_some_and(|(stem, e)| !stem.is_empty() && (e.eq_ignore_ascii_case("exe") || e.eq_ignore_ascii_case("lnk")))
        && plain_path(s)
}
fn folder_path(s: &str) -> bool {
    let bare = s.trim_end_matches('\\');
    let runs = bare.rsplit_once('.').is_some_and(|(_, e)| RUNS.iter().any(|x| e.eq_ignore_ascii_case(x)));
    utf16(s) <= 260 && drive_path(s) && !s[3..].ends_with([' ', '.']) && !runs && plain_path(s)
}
/// An https:// web address with no login part, the same pattern as the shortcut link in theme.ts.
fn web_link(s: &str) -> bool {
    let Some(rest) = s.get(..8).filter(|p| p.eq_ignore_ascii_case("https://")).map(|_| &s[8..]) else { return false };
    let (host_port, path) = rest.find('/').map_or((rest, ""), |i| rest.split_at(i));
    let (host, port) = host_port.split_once(':').map_or((host_port, None), |(h, p)| (h, Some(p)));
    utf16(s) <= 2000
        && shown(s)
        && host.split('.').all(|l| !l.is_empty() && l.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'))
        && port.is_none_or(|p| (1..=5).contains(&p.len()) && p.bytes().all(|b| b.is_ascii_digit()))
        // JS's \s is is_whitespace plus U+FEFF minus U+0085; both of those fail `shown` already
        && !path.chars().any(|c| c.is_whitespace() || "\"<>\\^`{|}".contains(c) || c <= '\u{1f}')
}
/// A day like 2027-06-30 that is on the calendar.
fn day(s: &str) -> bool {
    let b = s.as_bytes();
    if b.len() != 10 || !b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() }) {
        return false;
    }
    let (y, m, d): (i64, usize, u32) = (s[..4].parse().unwrap_or(0), s[5..7].parse().unwrap_or(0), s[8..].parse().unwrap_or(0));
    // widgets.ts checks with Date.UTC, which reads years 0 to 99 as 1900 to 1999: so 0000-02-29 doesn't exist there
    let y = if y < 100 { y + 1900 } else { y };
    let feb: u32 = if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 { 29 } else { 28 };
    (1..=12).contains(&m) && (1..=[31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]).contains(&d)
}
fn first_repeat<'a>(ids: impl Iterator<Item = &'a str>) -> Option<usize> {
    let mut seen = HashSet::new();
    ids.enumerate().find(|(_, id)| !seen.insert(*id)).map(|(i, _)| i)
}
/// The names of the fields that are set, read back from the struct itself so the list can't fall out of step with it.
fn set_fields<T: Serialize>(v: &T) -> HashSet<String> {
    match serde_json::to_value(v) {
        Ok(Value::Object(m)) => m.into_iter().map(|(k, _)| k).collect(),
        _ => HashSet::new(),
    }
}

/// The lowest theme format that has every part this theme uses (usesV2 to usesV7 in theme.ts).
pub fn needed_version(t: &Theme) -> i64 {
    let x = t;
    let has = |kind: &str| t.components.iter().any(|c| c.kind == kind);
    let any = |f: &dyn Fn(&Component) -> bool| t.components.iter().any(f);
    let v7 = x.system.is_some();
    let v6 = x.layout.is_some() || has("notifications") || has("island")
        || any(&|c| (c.kind == "clock" && c.props.face.is_some()) || (c.kind == "dock" && c.props.magnify.is_some()));
    let v5 = t.compatibility.platforms.iter().any(|p| p == "macos");
    let v4 = x.edge.is_some() || x.motion.is_some() || has("rail") || has("dashboard")
        || any(&|c| c.kind == "taskbar" && (c.props.items.is_some() || c.props.tray_icons.is_some()));
    let v3 = x.desktop.is_some() || x.shortcuts.is_some() || t.assets.iter().any(|a| a.kind == "icon") || has("widget")
        || any(&|c| c.kind == "tray" && c.props.toggles.iter().flatten().any(|k| V3_TOGGLES.contains(&k.as_str())))
        || any(&|c| c.kind == "taskbar" && c.props.look.as_deref() == Some("pills"))
        || any(&|c| matches!(c.style.get("font"), Some(NumOrText::Text(f)) if V3_FONTS.contains(&f.as_str())))
        || t.design_tokens.typography.values().any(|f| V3_FONTS.contains(&f.as_str()));
    let v2 = ["taskbar", "launcher", "start", "tray"].iter().any(|&k| has(k)) || t.assets.iter().any(|a| a.kind != "image")
        || x.windows.is_some() || x.cursor.is_some() || x.sounds.is_some();
    [v7, v6, v5, v4, v3, v2].iter().position(|on| *on).map_or(1, |i| 7 - i as i64)
}

/// Every rule the shape can't carry. Problems name the field, like "components.0.props.iconSize: 32 to 80".
pub fn check(t: &Theme) -> Vec<String> {
    let mut p = Vec::new();
    let mut need = |ok: bool, at: &str, msg: &str| {
        if !ok {
            p.push(format!("{at}: {msg}"));
        }
    };
    let tk = &t.design_tokens;
    let x = t;
    let kind_of = |id: &str| t.assets.iter().find(|a| a.id == id).map(|a| a.kind.as_str());
    let token = |group: &str, name: &str| match group {
        "color" => tk.color.contains_key(name),
        "typography" => tk.typography.contains_key(name),
        _ => tk.radius.contains_key(name),
    };
    // a token link must point at the group the field needs, and at a token that exists
    let linked = |need: &mut dyn FnMut(bool, &str, &str), at: &str, value: &str, want: &str| {
        if let Some((group, name)) = link(value) {
            need(group == want, at, &format!("links to {value}, but this field needs a {want} token"));
            need(group != want || token(group, name), at, &format!("there's no token called {value}"));
        }
    };

    need(t.format == "crackedui.theme", "format", "expected \"crackedui.theme\"");
    need((1..=SCHEMA_VERSION).contains(&t.schema_version.0), "schemaVersion", "1 to 7");
    let v = needed_version(t);
    need(t.schema_version.0 >= v, "schemaVersion", &format!("this theme uses theme format {v} parts, so schemaVersion must be at least {v}"));

    let m = &t.metadata;
    need(is_id(&m.id), "metadata.id", ID);
    need(label(&m.name), "metadata.name", LABEL);
    need(semver(&m.version), "metadata.version", SEMVER);
    if let Some(a) = &m.author {
        need(label(a), "metadata.author", LABEL);
    }
    if let Some(d) = &m.description {
        need(utf16(d) <= 280 && !control(d), "metadata.description", "at most 280 characters, no control characters");
    }

    let c = &t.compatibility;
    need(semver(&c.minimum_app_version) && !newer(&c.minimum_app_version, APP_VERSION), "compatibility.minimumAppVersion", SEMVER);
    need(semver(&c.minimum_runtime_version), "compatibility.minimumRuntimeVersion", SEMVER);
    need(!c.platforms.is_empty() && unique(&c.platforms) && c.platforms.iter().all(|p| p == "windows" || p == "macos"), "compatibility.platforms", "windows and/or macos, each once");

    for (g, n) in [("color", tk.color.len()), ("typography", tk.typography.len()), ("radius", tk.radius.len())] {
        need(n <= 64, &format!("designTokens.{g}"), "at most 64 tokens in a group");
    }
    for k in tk.color.keys().chain(tk.typography.keys()).chain(tk.radius.keys()) {
        need(k.len() <= 32 && words(k), &format!("designTokens.{k}"), "token names are lowercase words joined by dashes");
    }
    for (k, v) in &tk.color {
        need(hex(v), &format!("designTokens.color.{k}"), "a colour like #5fe3cf");
    }
    for (k, v) in &tk.typography {
        need(UI_FONTS.contains(&v.as_str()), &format!("designTokens.typography.{k}"), "one of the app's fonts");
    }
    for (k, v) in &tk.radius {
        need((0..=48).contains(&v.0), &format!("designTokens.radius.{k}"), "0 to 48");
    }

    need(t.assets.len() <= 64, "assets", "at most 64");
    for (i, a) in t.assets.iter().enumerate() {
        let (exts, most): (&[&str], i64) = match a.kind.as_str() {
            "image" => (&["jpg", "jpeg", "png", "webp"], 50_000_000),
            "cursor" => (&["cur", "ani"], 1_000_000),
            "sound" => (&["wav"], 2_000_000),
            "icon" => (&["png", "webp", "ico"], 512_000),
            _ => (&[], 0),
        };
        need(most > 0, &format!("assets.{i}.kind"), "image, cursor, sound or icon");
        need(is_id(&a.id), &format!("assets.{i}.id"), ID);
        need(file_name(&a.file, exts), &format!("assets.{i}.file"), "a file name of the right type, like midnight-city.jpg");
        need(a.sha256.len() == 64 && a.sha256.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)), &format!("assets.{i}.sha256"), "64 lowercase hex characters");
        need((1..=most).contains(&a.bytes.0), &format!("assets.{i}.bytes"), "too big for this kind of file");
    }
    if let Some(i) = first_repeat(t.assets.iter().map(|a| a.id.as_str())) {
        need(false, &format!("assets.{i}.id"), "this asset id is used twice");
    }
    let picture = |need: &mut dyn FnMut(bool, &str, &str), at: &str, id: &str| {
        need(is_id(id), at, ID);
        need(kind_of(id) == Some("image"), at, "no picture with this id");
    };

    need(t.displays.len() == 1, "displays", "exactly one display for now");
    for (i, d) in t.displays.iter().enumerate() {
        need(is_id(&d.id), &format!("displays.{i}.id"), ID);
        need(d.matches == "primary", &format!("displays.{i}.match"), "\"primary\"");
        need(["cover", "contain", "center", "tile"].contains(&d.wallpaper.fit.as_str()), &format!("displays.{i}.wallpaper.fit"), NOT_ALLOWED);
        picture(&mut need, &format!("displays.{i}.wallpaper.asset"), &d.wallpaper.asset);
    }

    need(t.components.len() <= 32, "components", "at most 32");
    for k in ONE_EACH {
        need(t.components.iter().filter(|c| c.kind == *k).count() <= 1, "components", &format!("a theme has at most one {k}"));
    }
    need(t.components.iter().filter(|c| c.kind == "widget").count() <= MAX_WIDGETS, "components", "at most 8 widgets");
    for (i, comp) in t.components.iter().enumerate() {
        let at = |f: &str| format!("components.{i}.{f}");
        let Some(kind) = KINDS.iter().find(|k| k.name == comp.kind) else {
            need(false, &at("type"), "not a component type this app knows");
            continue;
        };
        need(is_id(&comp.id), &at("id"), ID);
        need(is_id(&comp.display), &at("display"), ID);
        need(t.displays.iter().any(|d| d.id == comp.display), &at("display"), "no display with this id");
        need(comp.layer == "above-windows" || comp.layer == "desktop", &at("layer"), NOT_ALLOWED);
        let f = &comp.frame;
        need(ANCHORS.contains(&f.anchor.as_str()), &at("frame.anchor"), NOT_ALLOWED);
        need((-10000..=10000).contains(&f.x.0), &at("frame.x"), "-10000 to 10000");
        need((-10000..=10000).contains(&f.y.0), &at("frame.y"), "-10000 to 10000");
        for (k, v) in [("width", &f.width), ("height", &f.height)] {
            let ok = match v {
                NumOrText::Num(n) => (1..=10000).contains(&n.0),
                NumOrText::Text(s) => s == "auto",
            };
            need(ok, &at(&format!("frame.{k}")), "1 to 10000, or \"auto\"");
        }

        // style: exactly this type's fields, each a literal of the right kind or a link to a token of the right group
        need(comp.style.len() == kind.style.len() && kind.style.iter().all(|(k, _)| comp.style.contains_key(*k)), &at("style"), "the style fields this component has");
        for (field, group) in kind.style {
            let Some(value) = comp.style.get(*field) else { continue };
            let ok = match (*group, value) {
                ("color", NumOrText::Text(s)) => colour(s),
                ("radius", NumOrText::Num(n)) => (0..=48).contains(&n.0),
                ("radius", NumOrText::Text(s)) => link(s).is_some(),
                ("typography", NumOrText::Text(s)) => UI_FONTS.contains(&s.as_str()) || link(s).is_some(),
                _ => false,
            };
            need(ok, &at(&format!("style.{field}")), "a value of the right kind, or a token link");
            if let NumOrText::Text(s) = value {
                linked(&mut need, &at(&format!("style.{field}")), s, group);
            }
        }

        // props: exactly this type's fields, then each value
        let have = set_fields(&comp.props);
        let widget_extra: &[&str] = match comp.props.kind.as_deref() {
            Some("weather") => &["units"],
            Some("calendar") => &["weekStart"],
            Some("countdown") => &["label", "date"],
            Some("note") => &["text"],
            _ => &[],
        };
        let (need_all, may): (Vec<&str>, &[&str]) =
            if comp.kind == "widget" { ([kind.need, widget_extra].concat(), &[]) } else { (kind.need.to_vec(), kind.may) };
        need(need_all.iter().all(|f| have.contains(*f)) && have.iter().all(|f| need_all.contains(&f.as_str()) || may.contains(&f.as_str())), &at("props"), "the props this component has");
        let pr = &comp.props;
        let num = |v: Option<Whole>, lo: i64, hi: i64| v.is_none_or(|n| (lo..=hi).contains(&n.0));
        let pick = |v: &Option<String>, list: &[&str]| v.as_ref().is_none_or(|s| list.contains(&s.as_str()));
        let set = |v: &Option<Vec<String>>, list: &[&str], lo: usize, hi: usize| {
            v.as_ref().is_none_or(|a| (lo..=hi).contains(&a.len()) && unique(a) && a.iter().all(|s| list.contains(&s.as_str())))
        };
        let (wide, hotkeys, looks, pins): ((i64, i64), &[&str], &[&str], usize) = match comp.kind.as_str() {
            "rail" => ((36, 72), &[], &[], 0),
            "dashboard" => ((0, 0), DASHBOARD_KEYS, &[], 0),
            "widget" => ((0, 0), &[], &["small", "detailed", "bold"], 0),
            "start" => ((0, 0), &[], &[], 48),
            _ => ((480, 900), LAUNCHER_KEYS, &["bar", "pills"], 24),
        };
        for (field, ok) in [
            ("iconSize", num(pr.icon_size, 32, 80)),
            ("magnify", num(pr.magnify, 110, 200)),
            ("face", pick(&pr.face, &["digital", "stacked", "analog", "ring"])),
            ("position", pick(&pr.position, &["bottom", "top"])),
            ("height", num(pr.height, 32, 64)),
            ("look", pick(&pr.look, looks)),
            ("items", set(&pr.items, &["start", "search", "apps", "tray", "clock"], 0, 5)),
            ("trayIcons", set(&pr.tray_icons, TRAY, 0, 10)),
            ("hotkey", pick(&pr.hotkey, hotkeys)),
            ("width", num(pr.width, wide.0, wide.1)),
            ("results", num(pr.results, 4, 12)),
            ("columns", num(pr.columns, 3, 8)),
            ("toggles", set(&pr.toggles, TRAY, 0, 10)),
            ("side", pick(&pr.side, &["left", "right"])),
            ("workspaces", num(pr.workspaces, 0, 10)),
            ("edge", pick(&pr.edge, &["top", "left", "right"])),
            ("tabs", set(&pr.tabs, &["overview", "media", "performance", "workspaces"], 1, 4)),
            ("shows", set(&pr.shows, &["media", "volume", "battery"], 1, 3)),
            ("pinned", pr.pinned.as_ref().is_none_or(|a| a.len() <= pins)),
            ("kind", pick(&pr.kind, WIDGET_KINDS)),
            ("units", pick(&pr.units, &["c", "f"])),
            ("weekStart", pick(&pr.week_start, &["monday", "sunday"])),
            ("label", pr.label.as_ref().is_none_or(|s| label(s) && shown(s))),
            ("date", pr.date.as_ref().is_none_or(|s| day(s))),
            ("text", pr.text.as_ref().is_none_or(|s| utf16(s) <= 200 && !control(s) && shown(s))),
        ] {
            need(ok, &at(&format!("props.{field}")), NOT_ALLOWED);
        }
        for (j, a) in pr.pinned.iter().flatten().enumerate() {
            need(label(&a.name) && shown(&a.name), &at(&format!("props.pinned.{j}.name")), LABEL);
            need(app_path(&a.path), &at(&format!("props.pinned.{j}.path")), "a full path to an .exe or .lnk file");
        }
    }
    if let Some(i) = first_repeat(t.components.iter().map(|c| c.id.as_str())) {
        need(false, &format!("components.{i}.id"), "this component id is used twice");
    }

    // a colour field outside the components: a literal or a link to a colour token that exists
    let colour_field = |need: &mut dyn FnMut(bool, &str, &str), at: &str, value: &str| {
        need(colour(value), at, COLOUR);
        linked(need, at, value, "color");
    };
    if let Some(w) = &x.windows {
        colour_field(&mut need, "windows.border", &w.border);
        need(["default", "round", "small", "square"].contains(&w.corners.as_str()), "windows.corners", NOT_ALLOWED);
    }
    for (group, roles, want) in [("cursor", &x.cursor, CURSOR_ROLES), ("sounds", &x.sounds, SOUND_EVENTS)] {
        let asset = if group == "cursor" { "cursor" } else { "sound" };
        for (role, id) in roles.iter().flatten() {
            need(want.contains(&role.as_str()), &format!("{group}.{role}"), "not a role this group has");
            need(is_id(id) && kind_of(id) == Some(asset), &format!("{group}.{role}"), &format!("no {asset} with this id"));
        }
    }
    if let Some(d) = &x.desktop {
        need(["top-left", "top-right", "bottom-left", "bottom-right"].contains(&d.corner.as_str()), "desktop.corner", NOT_ALLOWED);
        need((32..=96).contains(&d.icon_size.0), "desktop.iconSize", "32 to 96");
        need((0..=64).contains(&d.spacing_x.0), "desktop.spacingX", "0 to 64");
        need((0..=64).contains(&d.spacing_y.0), "desktop.spacingY", "0 to 64");
        need((0..=60).contains(&d.tint_strength.0), "desktop.tintStrength", "0 to 60");
        colour_field(&mut need, "desktop.label", &d.label);
        colour_field(&mut need, "desktop.tint", &d.tint);
    }
    if let Some(cuts) = &x.shortcuts {
        need(cuts.len() <= 48, "shortcuts", "at most 48");
        for (i, s) in cuts.iter().enumerate() {
            let at = |f: &str| format!("shortcuts.{i}.{f}");
            need(is_id(&s.id), &at("id"), ID);
            need(label(&s.label) && shown(&s.label), &at("label"), LABEL);
            let ok = match s.target.kind.as_str() {
                "app" => app_path(&s.target.value),
                "folder" => folder_path(&s.target.value),
                "link" => web_link(&s.target.value),
                "page" => is_id(&s.target.value),
                _ => false,
            };
            need(ok, &at("target.value"), "an app, a folder, an https:// address or a page of the app");
            if let Some(icon) = &s.icon {
                need(is_id(icon) && kind_of(icon) == Some("icon"), &at("icon"), "no icon with this id");
            }
            need(s.hotkey.as_ref().is_none_or(|h| SHORTCUT_KEYS.contains(&h.as_str())), &at("hotkey"), NOT_ALLOWED);
            need((0..=31).contains(&s.col.0) && (0..=31).contains(&s.row.0), &at("col"), "0 to 31");
        }
        if let Some(i) = first_repeat(cuts.iter().map(|s| s.id.as_str())) {
            need(false, &format!("shortcuts.{i}.id"), "this shortcut id is used twice");
        }
        need(first_repeat(cuts.iter().filter_map(|s| s.hotkey.as_deref())).is_none(), "shortcuts", "two shortcuts use the same hotkey");
        let places: Vec<String> = cuts.iter().map(|s| format!("{},{}", s.col.0, s.row.0)).collect();
        need(first_repeat(places.iter().map(String::as_str)).is_none(), "shortcuts", "two shortcuts are in the same place on the grid");
    }
    if let Some(e) = &x.edge {
        need((2..=24).contains(&e.thickness.0), "edge.thickness", "2 to 24");
        colour_field(&mut need, "edge.color", &e.color);
        match &e.radius {
            NumOrText::Num(n) => need((0..=48).contains(&n.0), "edge.radius", "0 to 48"),
            NumOrText::Text(s) => {
                need(link(s).is_some(), "edge.radius", "a token link like {radius.md}");
                linked(&mut need, "edge.radius", s, "radius");
            }
        }
    }
    if let Some(mo) = &x.motion {
        need(["spring", "glide", "still"].contains(&mo.panels.as_str()), "motion.panels", NOT_ALLOWED);
        need(["calm", "normal", "quick"].contains(&mo.speed.as_str()), "motion.speed", NOT_ALLOWED);
    }
    if let Some(l) = &x.layout {
        need(LAYOUT_IDS.contains(&l.id.as_str()), "layout.id", NOT_ALLOWED);
        need([0, 8, 16].contains(&l.gap.0), "layout.gap", "0, 8 or 16");
    }
    if let Some(s) = &x.system {
        need(s.appearance.is_some() || s.accent.is_some() || s.lock_screen.is_some(), "system", "set at least one of appearance, accent or lockScreen, or leave system out");
        if let Some(a) = &s.appearance {
            need(["light", "dark"].contains(&a.windows.as_str()) && ["light", "dark"].contains(&a.apps.as_str()), "system.appearance", "light or dark");
        }
        if let Some(a) = &s.accent {
            colour_field(&mut need, "system.accent", a);
        }
        if let Some(l) = &s.lock_screen {
            picture(&mut need, "system.lockScreen", l);
        }
    }
    p
}

/// Read leniently first, so an old app says "update CrackedUI" instead of a confusing "unknown key".
fn header(v: &Value) -> Option<String> {
    let Some(o) = v.as_object() else { return Some("file: not a theme (expected a JSON object)".into()) };
    if o.get("format").and_then(Value::as_str) != Some("crackedui.theme") {
        return Some("format: not a CrackedUI theme (expected \"crackedui.theme\")".into());
    }
    if let Some(n) = o.get("schemaVersion").and_then(Value::as_f64).filter(|n| *n > SCHEMA_VERSION as f64) {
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
    let t: Theme = serde_json::from_value(v.clone()).map_err(|e| vec![format!("file: {e}")])?;
    // serde fills a struct from an array too ("motion": ["spring", "normal"]), which Zod's strict objects refuse
    if !same_shape(&v, &serde_json::to_value(&t).map_err(|e| vec![format!("file: {e}")])?) {
        return Err(vec!["file: a list where an object belongs".into()]);
    }
    let p = check(&t);
    if p.is_empty() {
        Ok(t)
    } else {
        Err(p)
    }
}

/// Every object in what was read was an object in the file too, at the same place.
fn same_shape(file: &Value, read: &Value) -> bool {
    match (file, read) {
        (Value::Object(f), Value::Object(r)) => r.iter().all(|(k, v)| f.get(k).is_some_and(|x| same_shape(x, v))),
        (_, Value::Object(_)) => false,
        (Value::Array(f), Value::Array(r)) => f.len() == r.len() && f.iter().zip(r).all(|(x, v)| same_shape(x, v)),
        _ => true,
    }
}

/// Check a theme file's bytes: the full path an imported file takes.
pub fn check_bytes(bytes: &[u8]) -> Result<Theme, Vec<String>> {
    check_value(parse_bytes(bytes)?)
}

/// What applying this theme needs from the runtime, worked out from its content so it can't disagree with it.
pub fn required_capabilities(t: &Theme) -> Vec<String> {
    let x = t;
    let mut out = vec!["wallpaper.static".to_string()];
    for c in &t.components {
        let cap = format!("component.{}", c.kind);
        if !out.contains(&cap) {
            out.push(cap);
        }
    }
    let set = |m: &Option<BTreeMap<String, String>>| m.as_ref().is_some_and(|m| !m.is_empty());
    for (on, cap) in [
        (x.windows.is_some(), "windows.frame"),
        (set(&x.cursor), "cursor.scheme"),
        (set(&x.sounds), "sounds.events"),
        (x.desktop.is_some(), "desktop.grid"),
        (x.shortcuts.as_ref().is_some_and(|s| !s.is_empty()), "desktop.shortcuts"),
        (x.edge.is_some(), "shell.edge"),
        (x.motion.is_some(), "shell.motion"),
    ] {
        if on {
            out.push(cap.into());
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
    fn accepts_the_templates_and_valid_fixtures() {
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
        assert!(bad.len() >= 121);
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
        let mut all = files("default-themes");
        all.extend(files("theme-fixtures/valid"));
        // whole-floats.json writes 8.0, which the reader keeps as 8: the same number, but not the same JSON
        for (name, bytes) in all.into_iter().filter(|(n, _)| n != "whole-floats.json") {
            let t = check_bytes(&bytes).unwrap();
            let again = serde_json::to_value(&t).unwrap();
            assert_eq!(again, serde_json::from_slice::<Value>(&bytes).unwrap(), "{name}");
        }
    }

    #[test]
    fn explains_a_theme_that_is_too_new() {
        let mut v: Value = serde_json::from_slice(&files("default-themes")[0].1).unwrap();
        v["schemaVersion"] = 8.into();
        v["somethingNew"] = true.into();
        let p = check_value(v).unwrap_err();
        assert_eq!(p.len(), 1);
        assert!(p[0].contains("made for a newer CrackedUI"), "{p:?}");
    }

    #[test]
    fn works_out_capabilities_from_the_content() {
        let t = check_bytes(&files("default-themes")[0].1).unwrap();
        assert_eq!(required_capabilities(&t)[0], "wallpaper.static");
        let every = files("theme-fixtures/valid").into_iter().find(|(n, _)| n == "format-4-every-part.json").unwrap();
        let caps = required_capabilities(&check_bytes(&every.1).unwrap());
        for cap in ["component.rail", "windows.frame", "cursor.scheme", "sounds.events", "desktop.grid", "desktop.shortcuts", "shell.edge", "shell.motion"] {
            assert!(caps.contains(&cap.to_string()), "{cap} in {caps:?}");
        }
    }

    #[test]
    fn reads_each_format_as_the_lowest_it_needs() {
        for (name, bytes) in files("theme-fixtures/valid") {
            let t = check_bytes(&bytes).unwrap();
            if name.starts_with("format-") {
                assert_eq!(needed_version(&t), t.schema_version.0, "{name}");
            }
        }
    }

    #[test]
    fn a_day_must_be_on_the_calendar() {
        assert!(day("2027-06-30") && day("2028-02-29") && day("2000-02-29") && day("0004-02-29"));
        // 0000 is a leap year, but Date.UTC reads it as 1900, which isn't, so the website refuses it: so do we
        assert!(!day("2027-02-29") && !day("1900-02-29") && !day("0000-02-29") && !day("2027-04-31") && !day("2027-13-01") && !day("2027-6-30"));
    }

    #[test]
    fn app_version_matches_package_json() {
        let pkg: Value = serde_json::from_slice(&fs::read(root().join("package.json")).unwrap()).unwrap();
        assert_eq!(pkg["version"], APP_VERSION);
    }
}
