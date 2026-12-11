// The app's own commands are listed here, so each one is allowed only where a capability file grants it
// (capabilities/default.json), instead of to every window and page by default.
const COMMANDS: &[&str] = &["system_check", "opened_theme", "opened_theme_bytes", "apply_look", "apply_lock", "has_old_look", "restore_look", "look_drift", "look_fix", "look_accept", "work_area", "show_dock", "hide_dock", "show_part", "hide_part", "launch_pin", "set_launcher", "hide_launcher", "find_apps", "start_apps", "open_app", "search_web", "session_get", "session_set", "session_remove", "media_now", "media_act", "volume_now"];

fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)))
        .expect("failed to run tauri-build");
}
