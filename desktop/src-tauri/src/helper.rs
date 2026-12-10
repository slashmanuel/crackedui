//! The helper side of the app (docs/plans/native-apply.md, "How the website hands a theme to the app").
//! The website saves a .crackedui file and Windows opens it with this app. The web pages inside check the theme with the
//! same rules as the website, show what will change, and on Apply send only plain values here: a picture's bytes, a fit,
//! two modes. The look from before the first apply is kept, so "Put my old look back" returns to it.
//!
//! Commands are async so Tauri runs them off the window's thread, and pictures travel as raw bytes, not JSON numbers.

use crate::lock;
use crate::look::{self, Fit, Mode, Saved};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::Manager;

/// The same limit the website puts on a theme file (MAX_BUNDLE in src/bundle.ts).
const MAX_THEME_FILE: u64 = 64_000_000;
const MAX_PICTURE: usize = 50_000_000;

/// The theme file Windows last opened the app with. A second file opened while the app runs replaces it.
pub struct Opened(pub Mutex<Option<PathBuf>>);

/// The theme file in a launch's arguments: the first one ending in .crackedui. Windows passes it as "app.exe" "%1".
pub fn theme_arg<I: IntoIterator<Item = S>, S: Into<std::ffi::OsString>>(args: I) -> Option<PathBuf> {
    args.into_iter().skip(1).map(|a| PathBuf::from(a.into())).find(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("crackedui")))
}

fn opened_path(state: &tauri::State<'_, Opened>) -> Result<Option<PathBuf>, String> {
    let Some(p) = state.0.lock().map_err(|_| "the app is busy")?.clone() else { return Ok(None) };
    let size = std::fs::metadata(&p).map_err(|_| "the theme file isn't there any more")?.len();
    if size > MAX_THEME_FILE {
        return Err("the theme file is too big to be a CrackedUI theme".into());
    }
    Ok(Some(p))
}

/// The name of the theme file the app was opened with, if any. An error says why it can't be read.
#[tauri::command]
pub async fn opened_theme(state: tauri::State<'_, Opened>) -> Result<Option<String>, String> {
    Ok(opened_path(&state)?.map(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()))
}

/// That file's bytes, sent raw.
#[tauri::command]
pub async fn opened_theme_bytes(state: tauri::State<'_, Opened>) -> Result<Response, String> {
    let p = opened_path(&state)?.ok_or("no theme file was opened")?;
    Ok(Response::new(std::fs::read(&p).map_err(|_| "the theme file couldn't be read")?))
}

/// What a picture's own first bytes say it is, so a file named .jpg that isn't one is refused.
pub fn picture_ext(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0xff, 0xd8, 0xff, ..] => Some("jpg"),
        [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, ..] => Some("png"),
        _ => None,
    }
}

/// A choice from a header, as the theme spells it ("cover", "dark"). An empty header means "leave it".
pub fn choice<T: serde::de::DeserializeOwned>(v: &str) -> Result<Option<T>, String> {
    if v.is_empty() {
        return Ok(None);
    }
    serde_json::from_value(serde_json::Value::String(v.into())).map(Some).map_err(|_| format!("\"{v}\" isn't a choice the app knows"))
}

fn dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("applied");
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

/// The saved old look. A damaged save is thrown away, so it can never block undo or the next apply.
pub fn read_before(d: &Path) -> Option<Saved> {
    let p = d.join("before.json");
    let bytes = std::fs::read(&p).ok()?;
    serde_json::from_slice(&bytes).ok().or_else(|| {
        let _ = std::fs::remove_file(&p);
        None
    })
}

/// Saves the look as it is now, unless an earlier apply already saved one: undo goes back to before the first apply.
pub fn keep_before(d: &Path, now: impl FnOnce() -> Result<Saved, String>) -> Result<(), String> {
    if read_before(d).is_none() {
        let json = serde_json::to_vec_pretty(&now()?).map_err(|e| e.to_string())?;
        std::fs::write(d.join("before.json"), json).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// A save from before the app could apply the accent has none; the accent hasn't been changed since, so it's added now.
pub fn complete_before(d: &Path, accent: impl FnOnce() -> Result<look::SavedAccent, String>) -> Result<(), String> {
    if let Some(mut s) = read_before(d).filter(|s| s.accent.is_none()) {
        s.accent = Some(accent()?);
        std::fs::write(d.join("before.json"), serde_json::to_vec_pretty(&s).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    }
    Ok(())
}

const LOCK_LOST: &str = "Windows didn't say which lock screen picture was set, so Put my old look back can't bring that one back.";

/// Keeps a copy of the lock screen picture before the first lock screen apply, in the file type it really is.
/// A picture Windows won't hand over (Spotlight, a new account) doesn't stop the apply: Ok carries a note instead.
pub fn keep_lock_before(d: &Path, now: impl FnOnce() -> Result<Vec<u8>, String>) -> Result<Option<String>, String> {
    if let Some(mut s) = read_before(d).filter(|s| s.lock.is_none()) {
        let Some((b, ext)) = now().ok().and_then(|b| picture_ext(&b).map(|e| (b, e))) else { return Ok(Some(LOCK_LOST.into())) };
        let f = d.join(format!("lock-before.{ext}"));
        std::fs::write(&f, &b).map_err(|_| "the old lock screen picture couldn't be saved")?;
        s.lock = Some(f.to_string_lossy().into_owned());
        std::fs::write(d.join("before.json"), serde_json::to_vec_pretty(&s).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    }
    Ok(None)
}

/// The saved copy of the old lock screen picture, always inside the helper's own folder: the path in before.json is not trusted.
pub fn lock_file(d: &Path, s: &Saved) -> Option<PathBuf> {
    let name = Path::new(s.lock.as_ref()?).file_name()?.to_str()?;
    name.starts_with("lock-before.").then(|| d.join(name))
}

/// Takes the saved look out, with its copy of the old lock screen picture: after this, the next apply saves afresh.
pub fn take_before(d: &Path) -> Option<Saved> {
    let s = read_before(d);
    if let Some(l) = s.as_ref().and_then(|s| lock_file(d, s)) {
        let _ = std::fs::remove_file(l);
    }
    let _ = std::fs::remove_file(d.join("before.json"));
    s
}

/// What Windows showed right after the last apply, for Look Guard. A failed read keeps no record, so the guard stays quiet
/// rather than guessing.
const APPLIED: &str = "applied-look.json";
pub fn keep_applied(d: &Path, now: Result<Saved, String>) {
    match now.ok().and_then(|s| serde_json::to_vec(&s).ok()) {
        Some(j) => { let _ = std::fs::write(d.join(APPLIED), j); }
        None => { let _ = std::fs::remove_file(d.join(APPLIED)); }
    }
}
pub fn read_applied(d: &Path) -> Option<Saved> {
    serde_json::from_slice(&std::fs::read(d.join(APPLIED)).ok()?).ok()
}

fn stamp() -> u128 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|t| t.as_millis()).unwrap_or(0)
}

/// Keeps only the newest file with this prefix, so applied pictures don't pile up.
fn clear_older(d: &Path, prefix: &str, keep: &Path) {
    for old in std::fs::read_dir(d).into_iter().flatten().flatten() {
        if old.file_name().to_string_lossy().starts_with(prefix) && old.path() != keep {
            let _ = std::fs::remove_file(old.path());
        }
    }
}

/// Apply a lock screen picture, sent as the raw body. The look and the old lock screen picture are saved first.
#[tauri::command]
pub async fn apply_lock(app: tauri::AppHandle, request: Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("the lock screen picture didn't arrive".into()) };
    if bytes.len() > MAX_PICTURE {
        return Err("the lock screen picture is too big".into());
    }
    let ext = picture_ext(bytes).ok_or("the lock screen picture isn't a JPEG or PNG picture")?;
    let d = dir(&app)?;
    keep_before(&d, look::current)?;
    complete_before(&d, look::current_accent)?;
    let note = keep_lock_before(&d, lock::current)?;
    let file = d.join(format!("lockscreen-{}.{ext}", stamp()));
    std::fs::write(&file, bytes).map_err(|_| "the lock screen picture couldn't be saved")?;
    lock::set(&file)?;
    clear_older(&d, "lockscreen-", &file);
    Ok(note)
}

/// Apply a look. The picture comes as the raw body; x-fit, x-windows, x-apps and x-accent say the rest.
#[tauri::command]
pub async fn apply_look(app: tauri::AppHandle, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("the wallpaper didn't arrive".into()) };
    let h = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let fit: Fit = choice(&h("x-fit"))?.ok_or("the wallpaper's fit is missing")?;
    let (windows, apps): (Option<Mode>, Option<Mode>) = (choice(&h("x-windows"))?, choice(&h("x-apps"))?);
    let accent = match h("x-accent").as_str() { "" => None, v => Some(look::hex(v).ok_or("the accent isn't a colour like #0a7cff")?) };
    if bytes.len() > MAX_PICTURE {
        return Err("the wallpaper is too big".into());
    }
    let ext = picture_ext(bytes).ok_or("the wallpaper isn't a JPEG or PNG picture")?;
    let d = dir(&app)?;
    keep_before(&d, look::current)?;
    complete_before(&d, look::current_accent)?;
    // the last apply's record goes now: if this apply stops halfway, Look Guard must not offer to put the last theme back
    let _ = std::fs::remove_file(d.join(APPLIED));
    // the accent first: it turns off Windows picking the accent from the wallpaper before the wallpaper changes
    if let Some(c) = accent {
        look::set_accent(c)?;
    }
    // a new name each time, because Windows may keep showing its copy of a picture whose path didn't change
    let file = d.join(format!("wallpaper-{}.{ext}", stamp()));
    std::fs::write(&file, bytes).map_err(|_| "the wallpaper couldn't be saved")?;
    look::set_wallpaper(&file, fit)?;
    clear_older(&d, "wallpaper-", &file);
    if let (Some(w), Some(a)) = (windows, apps) {
        look::set_modes(w, a)?;
    }
    keep_applied(&d, look::current().map(|s| look::only(s, windows.is_some() && apps.is_some(), accent.is_some())));
    Ok(())
}

/// Look Guard: the parts Windows changed since the last apply ("wallpaper", "mode", "accent"); none when nothing was applied.
#[tauri::command]
pub async fn look_drift(app: tauri::AppHandle) -> Result<Vec<&'static str>, String> {
    let d = dir(&app)?;
    let Some(applied) = read_applied(&d) else { return Ok(Vec::new()) };
    Ok(look::drift(&applied, &look::current()?))
}

/// Put the applied look back. The applied wallpaper's file is the newest kept, so it's still there.
#[tauri::command]
pub async fn look_fix(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let d = dir(&app)?;
    let applied = read_applied(&d).ok_or("there's no applied look saved")?;
    let note = look::restore(&applied)?;
    keep_applied(&d, look::current().map(|s| look::only(s, applied.system_light.is_some(), applied.accent.is_some())));
    Ok(note)
}

/// Keep the look as Windows has it now: it becomes what Look Guard compares with.
#[tauri::command]
pub async fn look_accept(app: tauri::AppHandle) -> Result<(), String> {
    let d = dir(&app)?;
    if let Some(applied) = read_applied(&d) {
        keep_applied(&d, look::current().map(|s| look::only(s, applied.system_light.is_some(), applied.accent.is_some())));
    }
    Ok(())
}

/// Whether there's an old look to go back to.
#[tauri::command]
pub async fn has_old_look(app: tauri::AppHandle) -> Result<bool, String> {
    Ok(read_before(&dir(&app)?).is_some())
}

/// Put back the look from before the first apply. The save is kept if a part of the look failed, so Put my old look back can
/// try again. The lock screen picture is tried once: if Windows won't take it back, a note says so instead of blocking undo for good.
#[tauri::command]
pub async fn restore_look(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let d = dir(&app)?;
    let s = read_before(&d).ok_or("there's no old look saved")?;
    let mut notes: Vec<String> = look::restore(&s)?.into_iter().collect();
    if s.lock.is_some() {
        if let Err(e) = lock_file(&d, &s).ok_or_else(|| "its saved copy is missing".to_string()).and_then(|f| lock::set(&f)) {
            notes.push(format!("Your old lock screen picture didn't come back ({e}), so pick it again in Windows Settings."));
        }
    }
    take_before(&d);
    let _ = std::fs::remove_file(d.join(APPLIED)); // the old look is back, so there's nothing to guard
    Ok((!notes.is_empty()).then(|| notes.join(" ")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn saved(w: &str) -> Saved {
        Saved { wallpaper: w.into(), style: Some("10".into()), tile: Some("0".into()), system_light: Some(1), apps_light: Some(0), accent: None, lock: None }
    }
    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("crackedui-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn knows_a_picture_by_its_bytes_not_its_name() {
        assert_eq!(picture_ext(&[0xff, 0xd8, 0xff, 0xe0, 0, 0]), Some("jpg"));
        assert_eq!(picture_ext(b"\x89PNG\r\n\x1a\n...."), Some("png"));
        assert_eq!(picture_ext(b"MZ\x90\x00 a program"), None);
        assert_eq!(picture_ext(b"<svg/>"), None);
        assert_eq!(picture_ext(&[]), None);
    }

    #[test]
    fn takes_only_the_choices_a_theme_has() {
        assert_eq!(choice::<Fit>("cover"), Ok(Some(Fit::Cover)));
        assert_eq!(choice::<Mode>("dark"), Ok(Some(Mode::Dark)));
        assert_eq!(choice::<Mode>(""), Ok(None));
        assert!(choice::<Fit>("stretch").is_err());
        assert!(choice::<Mode>("Dark").is_err());
        assert!(choice::<Mode>("dark\"}").is_err());
    }

    #[test]
    fn finds_the_theme_file_windows_opened_the_app_with() {
        assert_eq!(theme_arg(["app.exe", r"C:\Users\x\Downloads\night.crackedui"]), Some(PathBuf::from(r"C:\Users\x\Downloads\night.crackedui")));
        assert_eq!(theme_arg(["app.exe", "--flag", "Night.CRACKEDUI"]), Some(PathBuf::from("Night.CRACKEDUI")));
        assert_eq!(theme_arg(["app.exe"]), None);
        assert_eq!(theme_arg(["night.crackedui"]), None, "the first argument is the app itself");
        assert_eq!(theme_arg(["app.exe", "notes.txt"]), None);
    }

    #[test]
    fn undo_goes_back_to_before_the_first_apply_and_starts_afresh_after() {
        let d = temp("undo");
        keep_before(&d, || Ok(saved("first"))).unwrap();
        keep_before(&d, || Ok(saved("second"))).unwrap(); // a second apply keeps the first look
        assert_eq!(read_before(&d), Some(saved("first")));
        assert_eq!(take_before(&d), Some(saved("first")));
        assert_eq!(read_before(&d), None);
        keep_before(&d, || Ok(saved("third"))).unwrap(); // after undo, the next apply saves afresh
        assert_eq!(read_before(&d), Some(saved("third")));
    }

    #[test]
    fn a_save_from_before_the_accent_gets_the_accent_as_it_is_now() {
        let d = temp("older");
        keep_before(&d, || Ok(saved("first"))).unwrap();
        let now = look::SavedAccent { dwm: Some(0xffd7_7800), ..Default::default() };
        complete_before(&d, || Ok(now.clone())).unwrap();
        assert_eq!(read_before(&d).unwrap().accent, Some(now.clone()));
        complete_before(&d, || panic!("a save that has the accent is left alone")).unwrap();
    }

    #[test]
    fn keeps_the_old_lock_screen_picture_once_in_its_own_file_type_and_drops_it_on_undo() {
        const OLD_PNG: &[u8] = &[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a, b'o', b'l', b'd'];
        let d = temp("lock");
        keep_before(&d, || Ok(saved("first"))).unwrap();
        keep_lock_before(&d, || Ok(OLD_PNG.to_vec())).unwrap();
        let kept = read_before(&d).unwrap().lock.unwrap();
        assert!(kept.ends_with("lock-before.png"), "{kept}");
        assert_eq!(std::fs::read(&kept).unwrap(), OLD_PNG);
        keep_lock_before(&d, || panic!("a save that has the lock screen is left alone")).unwrap();
        take_before(&d);
        assert!(!Path::new(&kept).exists());
    }

    #[test]
    fn a_lock_screen_windows_wont_hand_over_is_noted_and_never_blocks_the_apply() {
        for now in [Err("no picture".to_string()), Ok(vec![]), Ok(b"not a picture".to_vec())] {
            let d = temp("lock-lost");
            keep_before(&d, || Ok(saved("first"))).unwrap();
            assert_eq!(keep_lock_before(&d, || now.clone()), Ok(Some(LOCK_LOST.into())));
            assert_eq!(read_before(&d).unwrap().lock, None, "nothing to bring back, so nothing is saved");
        }
    }

    #[test]
    fn undo_only_uses_its_own_copy_of_the_lock_screen_picture() {
        let d = temp("lock-path");
        let at = |l: &str| lock_file(&d, &look::Saved { lock: Some(l.into()), ..saved("x") });
        assert_eq!(at("C:\\somewhere\\else\\lock-before.png"), Some(d.join("lock-before.png")), "moved back into the helper's folder");
        for bad in ["C:\\Users\\me\\photo.png", "..", "", "lock-before"] {
            assert_eq!(at(bad), None, "{bad:?}");
        }
    }

    #[test]
    fn a_damaged_save_never_blocks_undo_or_the_next_apply() {
        let d = temp("damaged");
        std::fs::write(d.join("before.json"), b"{ half writ").unwrap();
        assert_eq!(read_before(&d), None);
        assert!(!d.join("before.json").exists(), "the damaged save is thrown away");
        keep_before(&d, || Ok(saved("now"))).unwrap();
        assert_eq!(read_before(&d), Some(saved("now")));
    }

    #[test]
    fn look_guard_names_only_what_changed() {
        let applied = Saved { accent: Some(look::SavedAccent { menu: Some(1), auto: Some(0), palette: Some(vec![1; 32]), ..Default::default() }), ..saved(r"C:\a\wallpaper-1.jpg") };
        assert!(look::drift(&applied, &applied).is_empty());
        let mut now = applied.clone();
        now.wallpaper = r"c:\A\WALLPAPER-1.JPG".into(); // Windows may hand the same path back in other letters
        now.accent.as_mut().unwrap().palette = Some(vec![2; 32]); // Windows working out the shades again isn't a change
        assert!(look::drift(&applied, &now).is_empty());
        now.wallpaper = r"C:\Windows\Web\Wallpaper\Windows\img0.jpg".into();
        now.system_light = Some(0);
        now.accent.as_mut().unwrap().auto = Some(1);
        assert_eq!(look::drift(&applied, &now), vec!["wallpaper", "mode", "accent"]);
    }

    #[test]
    fn look_guard_leaves_alone_what_the_theme_didnt_set() {
        let applied = look::only(Saved { accent: Some(look::SavedAccent { menu: Some(1), ..Default::default() }), ..saved("w") }, false, false);
        assert_eq!((applied.system_light, applied.apps_light, applied.accent.is_some()), (None, None, false));
        let mut now = saved("w");
        now.system_light = Some(0); // the person switched to dark in Settings
        now.accent = Some(look::SavedAccent { menu: Some(9), auto: Some(1), ..Default::default() }); // Windows picked a colour from the wallpaper
        assert!(look::drift(&applied, &now).is_empty());
    }

    #[test]
    fn the_applied_look_is_kept_and_a_failed_read_keeps_none() {
        let d = temp("applied");
        keep_applied(&d, Ok(saved(r"C:\w.jpg")));
        assert_eq!(read_applied(&d), Some(saved(r"C:\w.jpg")));
        keep_applied(&d, Err("couldn't read".into()));
        assert_eq!(read_applied(&d), None);
    }
}
