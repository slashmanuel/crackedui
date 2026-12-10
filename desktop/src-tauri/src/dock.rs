//! The dock, the helper's first part of its own (docs/plans/native-apply.md, order of work, step 2).
//! A small see-through window that stays on top, drawn by the app's own page (src/dock-window.tsx) where the theme puts the
//! dock, inside the part of the main screen the Windows taskbar leaves free. It shows while CrackedUI runs.
//! The dock window can do one thing: open a pinned app, picked by its place in the list the main window handed over on Apply.
//! Pins from a theme file someone else made never get here: imports leave them out (src/import-review.ts, src/apply-here.tsx).

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, State, WebviewUrl, WebviewWindowBuilder};

pub const LABEL: &str = "dock";

/// The pinned apps the dock may open, in dock order.
pub struct Pins(pub Mutex<Vec<String>>);

/// Where each part takes the pointer, in physical px, by window label: for the dock, the dock and the room its icons grow into.
/// Everywhere else in its window, clicks go through to what's underneath.
pub struct Hot(pub Mutex<std::collections::HashMap<String, [f64; 4]>>);

/// Where the dock window goes, in logical px, measured from the work area's top left corner.
/// For `hot`, measured from the window's own top left corner.
#[derive(Deserialize, Clone, Copy)]
pub struct Place {
    pub(crate) x: f64,
    pub(crate) y: f64,
    pub(crate) w: f64,
    pub(crate) h: f64,
}

#[derive(Serialize)]
pub struct Area {
    w: f64,
    h: f64,
}

/// A full path like C:\Apps\notes.exe to an .exe or .lnk file: the theme rules already checked more, this is the last guard.
pub fn pin_ok(p: &str) -> bool {
    let b = p.as_bytes();
    let lower = p.to_ascii_lowercase();
    b.len() >= 4
        && b[0].is_ascii_alphabetic()
        && b[1] == b':'
        && b[2] == b'\\'
        && !p[3..].chars().any(|c| "<>\"|?*:".contains(c) || c <= '\u{1f}')
        && !p.split('\\').any(|s| s == "..")
        && (lower.ends_with(".exe") || lower.ends_with(".lnk"))
        && p.rsplit('\\').next().is_some_and(|name| name.len() > 4) // a name before the .exe
}

fn main_screen(app: &AppHandle) -> Result<tauri::Monitor, String> {
    app.primary_monitor().map_err(|e| e.to_string())?.ok_or_else(|| "no screen found".to_string())
}

/// The main screen's work area (the screen less the Windows taskbar), in logical px.
#[tauri::command]
pub fn work_area(app: AppHandle) -> Result<Area, String> {
    let m = main_screen(&app)?;
    let s = m.work_area().size.to_logical::<f64>(m.scale_factor());
    Ok(Area { w: s.width, h: s.height })
}

/// Shows the dock, or moves it and draws it again when it's already up. The page reads the theme it draws from the app's own storage.
/// The browser settings of every window: wry's own three, plus a WebView2 158 feature that breaks the colour pop-up's eyedropper
/// (MicrosoftEdge/WebView2Feedback#5810 and #5825; Microsoft says 159 fixes it). Windows must all share one set, so the main
/// window's additionalBrowserArgs in tauri.conf.json is the same string (a test checks).
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,msWebView2EnableMinimalWindow";

// async: on Windows, making a window inside a plain command can deadlock (tauri's WebviewWindowBuilder::build says so)
#[tauri::command]
pub async fn show_dock(app: AppHandle, pins: State<'_, Pins>, hot: State<'_, Hot>, list: Vec<String>, place: Place, inside: Place) -> Result<(), String> {
    if list.len() > 24 || !list.iter().all(|p| pin_ok(p)) {
        return Err("a pinned app isn't a full path to an .exe or .lnk file".into());
    }
    *pins.0.lock().map_err(|e| e.to_string())? = list;
    put(&app, &hot, LABEL, place, Some(inside), true)
}

/// Takes the dock away, for "Put my old look back".
#[tauri::command]
pub fn hide_dock(app: AppHandle, pins: State<Pins>, hot: State<Hot>) -> Result<(), String> {
    pins.0.lock().map_err(|e| e.to_string())?.clear();
    take(&app, &hot, LABEL)
}

/// The other parts the app draws on the screen, each in its own window: the island stays on top; the desk (clock and widgets)
/// sits under every window and takes the pointer only over a music widget. Both may only read what's playing and the volume,
/// and press the music buttons (capabilities/parts.json).
const PARTS: [&str; 2] = ["island", "desk"];

#[tauri::command]
pub async fn show_part(app: AppHandle, hot: State<'_, Hot>, part: String, place: Place, inside: Option<Place>) -> Result<(), String> {
    let label = PARTS.iter().find(|p| **p == part).ok_or("no such part")?;
    put(&app, &hot, label, place, inside, *label != "desk")
}

#[tauri::command]
pub fn hide_part(app: AppHandle, hot: State<Hot>, part: String) -> Result<(), String> {
    let label = PARTS.iter().find(|p| **p == part).ok_or("no such part")?;
    take(&app, &hot, label)
}

/// Puts a part's see-through window where the page asked, in logical px from the work area's corner. `inside` is where in it
/// the part takes the pointer; with none, every click goes through to what's underneath.
pub(crate) fn put(app: &AppHandle, hot: &State<Hot>, label: &str, place: Place, inside: Option<Place>, on_top: bool) -> Result<(), String> {
    let ok = |n: f64, lo: f64| n.is_finite() && (lo..=10000.0).contains(&n);
    if !Some(place).iter().chain(inside.iter()).all(|p| ok(p.x, -10000.0) && ok(p.y, -10000.0) && ok(p.w, 1.0) && ok(p.h, 1.0)) {
        return Err(format!("the {label} doesn't fit on the screen"));
    }
    let m = main_screen(app)?;
    let s = m.scale_factor();
    let corner = m.work_area().position.to_logical::<f64>(s);
    let at = LogicalPosition::new(corner.x + place.x, corner.y + place.y);
    let size = LogicalSize::new(place.w, place.h);
    let area = inside.map(|i| [(at.x + i.x) * s, (at.y + i.y) * s, i.w * s, i.h * s]);
    let mut spots = hot.0.lock().map_err(|e| e.to_string())?;
    match area {
        Some(a) => spots.insert(label.to_string(), a),
        None => spots.remove(label),
    };
    drop(spots);
    if let Some(w) = app.get_webview_window(label) {
        // the window stays between applies (Put my old look back only hides it), so a quick re-apply never races a closing window
        w.set_size(size).map_err(|e| e.to_string())?;
        w.set_position(at).map_err(|e| e.to_string())?;
        w.eval("location.reload()").map_err(|e| e.to_string())?;
        return w.show().map_err(|e| e.to_string());
    }
    let w = WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html".into()))
        .title(format!("CrackedUI {label}"))
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .always_on_top(on_top)
        .always_on_bottom(!on_top)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .additional_browser_args(BROWSER_ARGS)
        .inner_size(place.w, place.h)
        .position(at.x, at.y)
        .build()
        .map_err(|e| e.to_string())?;
    // until the watcher's first look, clicks go through wherever the part takes no pointer (the desk: everywhere)
    w.set_ignore_cursor_events(inside.is_none()).map_err(|e| e.to_string())?;
    watch(app.clone(), label.to_string(), inside.is_some()); // after build: the window must exist for the watcher to find it
    Ok(())
}

fn take(app: &AppHandle, hot: &State<Hot>, label: &str) -> Result<(), String> {
    hot.0.lock().map_err(|e| e.to_string())?.remove(label);
    match app.get_webview_window(label) {
        Some(w) => w.hide().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

/// What the page hears when the pointer leaves a part: the dock listens for pointerleave on its stage (dock-magnify.ts), the
/// island's React handler for a pointerout that bubbles (React builds onPointerLeave from it). src/part-windows.test.tsx runs it.
const LEFT: &str = "{const s=document.querySelector('[data-stage]');s?.dispatchEvent(new PointerEvent('pointerleave'));s?.querySelectorAll('[data-part]').forEach(e=>e.dispatchEvent(new PointerEvent('pointerout',{bubbles:true})))}";

/// Windows sends every click on a see-through web window to that window, so a watcher lets the pointer through
/// wherever the part isn't. Leaving, it tells the page, which gets no more pointer events once clicks go through.
fn watch(app: AppHandle, label: String, taking: bool) {
    std::thread::spawn(move || {
        let mut taking = taking;
        loop {
            std::thread::sleep(std::time::Duration::from_millis(30));
            let Some(w) = app.get_webview_window(&label) else { return };
            let spot = app.state::<Hot>().0.lock().ok().and_then(|h| h.get(&label).copied());
            let over = match (spot, app.cursor_position()) {
                (Some([x, y, wd, ht]), Ok(p)) => p.x >= x && p.x < x + wd && p.y >= y && p.y < y + ht,
                _ => false,
            };
            if over != taking {
                taking = over;
                if !over {
                    let _ = w.eval(LEFT);
                }
                let _ = w.set_ignore_cursor_events(!over);
            }
        }
    });
}

/// Opens the pinned app in place `i` of the dock, as a double-click in Explorer would.
#[tauri::command]
pub fn launch_pin(pins: State<Pins>, i: usize) -> Result<(), String> {
    let path = pins.0.lock().map_err(|e| e.to_string())?.get(i).cloned().ok_or("no app pinned there")?;
    if !pin_ok(&path) || !std::path::Path::new(&path).is_file() {
        return Err(format!("{path} isn't on this computer"));
    }
    open(&path)
}

#[cfg(windows)]
pub(crate) fn open(path: &str) -> Result<(), String> {
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let (verb, file) = (wide("open"), wide(path));
    // SAFETY: both strings end in a 0 and outlive the call; the other arguments may be null
    let r = unsafe { ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), file.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) };
    // ShellExecute returns a number above 32 when it worked
    if r as isize > 32 { Ok(()) } else { Err(format!("Windows couldn't open {path}")) }
}

#[cfg(not(windows))]
pub(crate) fn open(_: &str) -> Result<(), String> {
    Err("opening apps from the dock works on Windows only".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn every_window_has_the_same_browser_settings() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert_eq!(conf["app"]["windows"][0]["additionalBrowserArgs"], super::BROWSER_ARGS);
    }

    use super::pin_ok;

    #[test]
    fn only_full_paths_to_apps_and_shortcuts() {
        for p in [r"C:\Windows\notepad.exe", r"D:\Apps\Notes.LNK", r"C:\Program Files\App\app.exe"] {
            assert!(pin_ok(p), "{p}");
        }
        for p in ["notepad.exe", r"C:notes.exe", r"C:\Windows\run.bat", r"C:\a\..\b.exe", "C:\\x\u{7}.exe", r"\\server\share\a.exe", r"C:\a.exe:stream", r"C:\.exe"] {
            assert!(!pin_ok(p), "{p}");
        }
    }
}
