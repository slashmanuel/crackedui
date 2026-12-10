//! The helper side of the app (docs/plans/native-apply.md, "How the website hands a theme to the app").
//! The website saves a .crackedui file and Windows opens it with this app. The web pages inside check the theme with the
//! same rules as the website, show what will change, and on Apply send only plain values here: a picture's bytes, a fit,
//! two modes. The look from before the first apply is kept, so "Put my old look back" returns to it.

use crate::look::{self, Fit, Mode, Saved};
use serde::Deserialize;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// The same limit the website puts on a theme file (MAX_BUNDLE in src/bundle.ts).
const MAX_THEME_FILE: u64 = 64_000_000;
const MAX_PICTURE: usize = 50_000_000;

/// The theme file Windows opened the app with, if any. Only a .crackedui file within the size limit is read.
#[tauri::command]
pub fn opened_theme() -> Result<Option<(String, Vec<u8>)>, String> {
    let Some(arg) = std::env::args_os().nth(1) else { return Ok(None) };
    let p = PathBuf::from(arg);
    if !p.extension().is_some_and(|e| e.eq_ignore_ascii_case("crackedui")) {
        return Ok(None);
    }
    let size = std::fs::metadata(&p).map_err(|_| "the theme file isn't there any more")?.len();
    if size > MAX_THEME_FILE {
        return Err("the theme file is too big to be a CrackedUI theme".into());
    }
    let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    Ok(Some((name, std::fs::read(&p).map_err(|e| e.to_string())?)))
}

/// What a picture's own first bytes say it is, so a file named .jpg that isn't one is refused.
pub fn picture_ext(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0xff, 0xd8, 0xff, ..] => Some("jpg"),
        [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, ..] => Some("png"),
        _ => None,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Apply {
    picture: Option<Vec<u8>>, // shortcut: sent as JSON numbers; fine for one wallpaper, move to raw IPC bytes if it feels slow
    fit: Fit,
    windows: Option<Mode>,
    apps: Option<Mode>,
}

fn dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("applied");
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

fn saved_path(d: &Path) -> PathBuf {
    d.join("before.json")
}

#[tauri::command]
pub fn apply_look(app: tauri::AppHandle, look: Apply) -> Result<(), String> {
    let d = dir(&app)?;
    let picture = match &look.picture {
        Some(b) if b.len() > MAX_PICTURE => return Err("the wallpaper is too big".into()),
        Some(b) => Some((picture_ext(b).ok_or("the wallpaper isn't a JPEG or PNG picture")?, b)),
        None => None,
    };
    // keep the look from before the first apply; later applies don't overwrite it
    if !saved_path(&d).exists() {
        let before = serde_json::to_vec_pretty(&look::current()?).map_err(|e| e.to_string())?;
        std::fs::write(saved_path(&d), before).map_err(|e| e.to_string())?;
    }
    if let Some((ext, bytes)) = picture {
        // a new name each time, because Windows may keep showing its copy of a picture whose path didn't change
        let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|t| t.as_millis()).unwrap_or(0);
        let file = d.join(format!("wallpaper-{stamp}.{ext}"));
        std::fs::write(&file, bytes).map_err(|e| e.to_string())?;
        look::set_wallpaper(&file, look.fit)?;
        for old in std::fs::read_dir(&d).map_err(|e| e.to_string())?.flatten() {
            let n = old.file_name().to_string_lossy().into_owned();
            if n.starts_with("wallpaper-") && old.path() != file {
                let _ = std::fs::remove_file(old.path());
            }
        }
    }
    if let (Some(w), Some(a)) = (look.windows, look.apps) {
        look::set_modes(w, a)?;
    }
    Ok(())
}

/// Whether there's an old look to go back to.
#[tauri::command]
pub fn has_old_look(app: tauri::AppHandle) -> Result<bool, String> {
    Ok(saved_path(&dir(&app)?).exists())
}

/// Put back the look from before the first apply. The applied wallpaper copies stay until the next apply clears them.
#[tauri::command]
pub fn restore_look(app: tauri::AppHandle) -> Result<(), String> {
    let p = saved_path(&dir(&app)?);
    let before: Saved = serde_json::from_slice(&std::fs::read(&p).map_err(|_| "there's no old look saved")?).map_err(|e| e.to_string())?;
    look::restore(&before)?;
    std::fs::remove_file(&p).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_a_picture_by_its_bytes_not_its_name() {
        assert_eq!(picture_ext(&[0xff, 0xd8, 0xff, 0xe0, 0, 0]), Some("jpg"));
        assert_eq!(picture_ext(b"\x89PNG\r\n\x1a\n...."), Some("png"));
        assert_eq!(picture_ext(b"MZ\x90\x00 a program"), None);
        assert_eq!(picture_ext(b"<svg/>"), None);
        assert_eq!(picture_ext(&[]), None);
    }

    #[test]
    fn reads_the_look_request_the_web_pages_send() {
        let a: Apply = serde_json::from_str(r#"{"picture":[255,216,255],"fit":"cover","windows":"dark","apps":"light"}"#).unwrap();
        assert_eq!((a.fit, a.windows, a.apps), (Fit::Cover, Some(Mode::Dark), Some(Mode::Light)));
        assert!(serde_json::from_str::<Apply>(r#"{"fit":"stretch"}"#).is_err(), "only the theme's own fits");
        assert!(serde_json::from_str::<Apply>(r#"{"fit":"cover","windows":"Dark"}"#).is_err());
    }
}
