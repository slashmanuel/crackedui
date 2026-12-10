mod bridge;
mod helper;
pub mod look;

use bridge::{DesktopBridge, WindowsBridge};
use serde::Serialize;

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
        .plugin(tauri_plugin_store::Builder::new().build()) // Settings: theme mode in settings.json
        .invoke_handler(tauri::generate_handler![system_check, helper::opened_theme, helper::apply_look, helper::has_old_look, helper::restore_look])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
