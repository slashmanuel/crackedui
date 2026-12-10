//! The launcher on the real screen (docs/plans/native-apply.md, order of work, step 4): the theme's hotkey opens a search box
//! that finds the apps in your Start menu and opens the one you pick. Its window (label "launcher") may call only the four
//! commands below (capabilities/launcher.json). It opens apps by their place in the list it was given, never by a path it sends.

use crate::dock::{self, Hot, Place};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};

pub const LABEL: &str = "launcher";

/// The Start menu's apps, in the order find_apps returned their names.
pub struct Apps(pub Mutex<Vec<PathBuf>>);

/// The hotkeys a theme may pick (the same list as src/schema/theme.ts, LauncherHotkey).
pub fn shortcut(key: &str) -> Option<Shortcut> {
    let m = match key {
        "alt+space" => Modifiers::ALT,
        "ctrl+space" => Modifiers::CONTROL,
        "ctrl+alt+space" => Modifiers::CONTROL | Modifiers::ALT,
        "win+shift+space" => Modifiers::SUPER | Modifiers::SHIFT,
        _ => return None,
    };
    Some(Shortcut::new(Some(m), Code::Space))
}

/// Sets the launcher's hotkey and where its window goes, or takes both away (hotkey None). Called by the main window on Apply.
#[tauri::command]
pub async fn set_launcher(app: AppHandle, hot: State<'_, Hot>, hotkey: Option<String>, place: Option<Place>) -> Result<(), String> {
    let keys = app.global_shortcut();
    keys.unregister_all().map_err(|e| e.to_string())?;
    let (Some(key), Some(place)) = (hotkey, place) else {
        return hide_launcher(app);
    };
    let s = shortcut(&key).ok_or("that hotkey isn't one a theme may use")?;
    // the window is made now, hidden, so the hotkey shows it at once
    dock::put(&app, &hot, LABEL, place, Some(Place { x: 0.0, y: 0.0, w: place.w, h: place.h }), true)?;
    hide_launcher(app.clone())?;
    keys.register(s).map_err(|e| format!("couldn't take {key}: Windows or another app uses it ({e})"))
}

/// The hotkey was pressed: the launcher shows, empty and ready to type into; pressed again it goes away. One that's up but lost
/// the keyboard (Windows can refuse the focus) gets it back instead. The page stays loaded, so nothing typed at once is lost.
pub fn toggle(app: &AppHandle) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    if w.is_visible().unwrap_or(false) && w.is_focused().unwrap_or(false) {
        let _ = w.hide();
        return;
    }
    let _ = w.eval("window.launcherReset?.()"); // src/launcher-window.tsx: an empty search, the app list read again
    let _ = w.show();
    let _ = w.set_focus();
}

#[tauri::command]
pub fn hide_launcher(app: AppHandle) -> Result<(), String> {
    match app.get_webview_window(LABEL) {
        Some(w) => w.hide().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

/// The names of the apps in your Start menu, yours and the ones for everyone on this PC, A to Z.
// async, so reading a big Start menu never stalls the other windows
#[tauri::command]
pub async fn find_apps(apps: State<'_, Apps>) -> Result<Vec<String>, String> {
    let found = start_menu();
    let names = found.iter().map(|(n, _)| n.clone()).collect();
    *apps.0.lock().map_err(|e| e.to_string())? = found.into_iter().map(|(_, p)| p).collect();
    Ok(names)
}

/// The Start menu's apps, yours and the ones for everyone on this PC, A to Z, one per name.
fn start_menu() -> Vec<(String, PathBuf)> {
    let mut found: Vec<(String, PathBuf)> = Vec::new();
    for root in ["ProgramData", "APPDATA"].iter().filter_map(|v| std::env::var_os(v)) {
        walk(&Path::new(&root).join(r"Microsoft\Windows\Start Menu\Programs"), 0, &mut found);
    }
    found.sort_by_key(|(n, _)| n.to_lowercase());
    found.dedup_by(|a, b| a.0.eq_ignore_ascii_case(&b.0));
    found
}

#[derive(serde::Serialize)]
pub struct StartApp {
    name: String,
    path: String,
}

/// For the main window's dock settings: the Start menu's apps with their shortcut paths, so the person can pin them.
/// Only paths the dock would open (dock::pin_ok) are offered.
#[tauri::command]
pub async fn start_apps() -> Result<Vec<StartApp>, String> {
    Ok(start_menu()
        .into_iter()
        .map(|(name, p)| StartApp { name, path: p.to_string_lossy().into_owned() })
        .filter(|a| dock::pin_ok(&a.path))
        .collect())
}

fn walk(dir: &Path, depth: u8, found: &mut Vec<(String, PathBuf)>) {
    let Ok(items) = std::fs::read_dir(dir) else { return };
    for item in items.flatten() {
        let p = item.path();
        if p.is_dir() && depth < 3 {
            walk(&p, depth + 1, found);
        } else if p.extension().is_some_and(|e| e.eq_ignore_ascii_case("lnk")) {
            let name = p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
            // "Uninstall X" shortcuts, not apps such as Revo Uninstaller
            if !name.is_empty() && !name.to_lowercase().starts_with("uninstall") {
                found.push((name, p));
            }
        }
    }
}

/// Opens the app in place `i` of the last find_apps list, and puts the launcher away.
#[tauri::command]
pub fn open_app(app: AppHandle, apps: State<Apps>, i: usize) -> Result<(), String> {
    let path = apps.0.lock().map_err(|e| e.to_string())?.get(i).cloned().ok_or("no app there")?;
    if !path.is_file() {
        return Err("that app isn't in the Start menu any more".into());
    }
    dock::open(&path.to_string_lossy())?;
    hide_launcher(app)
}

/// Searches the web for what was typed, in the default browser, on one fixed search page. Only when the theme turns it on.
#[tauri::command]
pub fn search_web(app: AppHandle, q: String) -> Result<(), String> {
    let q = q.trim();
    if q.is_empty() || q.chars().count() > 200 {
        return Err("type up to 200 characters to search for".into());
    }
    dock::open(&format!("https://www.bing.com/search?q={}", encode(q)))?;
    hide_launcher(app)
}

/// Percent-encodes everything but letters, digits and -_.~, so the typed words can only ever be the search words.
fn encode(s: &str) -> String {
    s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_themes_hotkeys() {
        for k in ["alt+space", "ctrl+space", "ctrl+alt+space", "win+shift+space"] {
            assert!(shortcut(k).is_some(), "{k}");
        }
        assert!(shortcut("ctrl+alt+delete").is_none());
    }

    #[test]
    fn typed_words_stay_search_words() {
        assert_eq!(encode("cats & dogs?#x=1"), "cats%20%26%20dogs%3F%23x%3D1");
        assert_eq!(encode("città"), "citt%C3%A0");
    }

    // reads this PC's real Start menu: on GitHub's Windows machines it has apps in it
    #[cfg(windows)]
    #[test]
    fn the_apps_to_pin_are_sorted_shortcuts_the_dock_opens() {
        let apps = tauri::async_runtime::block_on(start_apps()).unwrap();
        assert!(!apps.is_empty());
        assert!(apps.iter().all(|a| dock::pin_ok(&a.path) && a.path.to_lowercase().ends_with(".lnk")));
        assert!(apps.windows(2).all(|w| w[0].name.to_lowercase() <= w[1].name.to_lowercase()), "A to Z");
    }
}
