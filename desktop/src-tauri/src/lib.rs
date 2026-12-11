mod bridge;
mod dock;
mod keychain;
mod launcher;
pub mod helper;
mod lock;
mod media;
pub mod look;

use bridge::{DesktopBridge, WindowsBridge};
use serde::Serialize;
use std::sync::Mutex;
use tauri::{Emitter, Manager};

#[derive(Serialize)]
struct SystemInfo {
    os: String,
    arch: &'static str,
    webview: String,
    app: String,
}

/// The Dashboard's system check. Its real job in Milestone 1 is proving the UI can reach the Rust core.
#[tauri::command]
fn system_check(app: tauri::AppHandle) -> SystemInfo {
    SystemInfo {
        os: WindowsBridge.os_version(),
        arch: std::env::consts::ARCH,
        webview: tauri::webview_version().unwrap_or_else(|_| "not found".into()),
        app: app.package_info().version.to_string(),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // first: a theme file opened while the app runs goes to this window instead of starting a second app
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(p) = helper::theme_arg(argv) {
                if let Ok(mut o) = app.state::<helper::Opened>().0.lock() {
                    *o = Some(p);
                }
                let _ = app.emit("theme-opened", ());
            }
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_store::Builder::new().build()) // Settings: theme mode in settings.json
        // the launcher's hotkey, registered on Apply (src/launcher.rs); only the theme's own hotkeys can be registered
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _key, e| {
                    if e.state() == tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        launcher::toggle(app);
                    }
                })
                .build(),
        )
        .manage(dock::Pins(Mutex::new(Vec::new())))
        .manage(dock::Hot(Mutex::new(Default::default())))
        .manage(launcher::Apps(Mutex::new(Vec::new())))
        .manage(helper::Opened(Mutex::new(helper::theme_arg(std::env::args_os()))))
        .invoke_handler(tauri::generate_handler![system_check, helper::opened_theme, helper::opened_theme_bytes, helper::apply_look, helper::apply_lock, helper::has_old_look, helper::restore_look, helper::look_drift, helper::look_fix, helper::look_accept, dock::work_area, dock::show_dock, dock::hide_dock, dock::show_part, dock::hide_part, dock::launch_pin, launcher::set_launcher, launcher::hide_launcher, launcher::find_apps, launcher::start_apps, launcher::open_app, launcher::search_web, keychain::session_get, keychain::session_set, keychain::session_remove, media::media_now, media::media_act, media::volume_now])
        // the dock shows while CrackedUI runs: closing the main window quits, so the dock never stays behind with no way to close it
        .on_window_event(|w, e| {
            if w.label() == "main" && matches!(e, tauri::WindowEvent::Destroyed) {
                w.app_handle().exit(0);
            }
            // the launcher goes away when you click anywhere else, as Windows' own search does; done here, it works mid-load too
            if w.label() == launcher::LABEL && matches!(e, tauri::WindowEvent::Focused(false)) {
                let _ = w.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
