//! Layer 1 of docs/plans/native-apply.md: the parts of a theme Windows draws itself, set through Windows' own settings,
//! with what was there before saved so "Put my old look back" works. Part of the bridge: nothing else calls these APIs.
//!
//! Only plain values come in (a picture the helper saved itself, a fit, two modes), never text from a theme file.
//! Not here yet: the accent (Windows keeps it in several places that must change together) and the lock screen.

use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Light,
    Dark,
}

/// The theme's wallpaper fits, as in src/schema/theme.ts.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Fit {
    Cover,
    Contain,
    Center,
    Tile,
}

impl Fit {
    /// Windows' own values under Control Panel\Desktop: (WallpaperStyle, TileWallpaper).
    pub fn registry(self) -> (&'static str, &'static str) {
        match self {
            Fit::Cover => ("10", "0"),
            Fit::Contain => ("6", "0"),
            Fit::Center => ("0", "0"),
            Fit::Tile => ("0", "1"),
        }
    }
}

/// The look before an apply. Missing values stay missing on restore, so nothing is invented.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Saved {
    pub wallpaper: String,
    pub style: Option<String>,
    pub tile: Option<String>,
    pub system_light: Option<u32>,
    pub apps_light: Option<u32>,
}

/// A wallpaper must be a whole path to a picture Windows reads. Checked before anything changes.
pub fn check_picture(p: &Path) -> Result<(), String> {
    let ext = p.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase);
    if !p.is_absolute() {
        return Err("the wallpaper needs a whole path".into());
    }
    if !matches!(ext.as_deref(), Some("jpg" | "jpeg" | "png" | "bmp")) {
        return Err("the wallpaper must be a JPEG, PNG or BMP picture".into());
    }
    if !p.is_file() {
        return Err("the wallpaper file isn't there".into());
    }
    Ok(())
}

const DESKTOP: &str = r"Control Panel\Desktop";
const PERSONALIZE: &str = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";

pub fn current() -> Result<Saved, String> {
    Ok(Saved {
        wallpaper: win::wallpaper()?,
        style: win::get_sz(DESKTOP, "WallpaperStyle"),
        tile: win::get_sz(DESKTOP, "TileWallpaper"),
        system_light: win::get_dword(PERSONALIZE, "SystemUsesLightTheme"),
        apps_light: win::get_dword(PERSONALIZE, "AppsUseLightTheme"),
    })
}

pub fn set_wallpaper(p: &Path, fit: Fit) -> Result<(), String> {
    check_picture(p)?;
    let (style, tile) = fit.registry();
    win::set_sz(DESKTOP, "WallpaperStyle", style)?;
    win::set_sz(DESKTOP, "TileWallpaper", tile)?;
    win::set_wallpaper(&p.to_string_lossy())
}

/// Light or dark for Windows itself (taskbar, Start) and for apps, as in Settings, Personalisation, Colours.
pub fn set_modes(windows: Mode, apps: Mode) -> Result<(), String> {
    let on = |m: Mode| u32::from(m == Mode::Light);
    win::set_dword(PERSONALIZE, "SystemUsesLightTheme", on(windows))?;
    win::set_dword(PERSONALIZE, "AppsUseLightTheme", on(apps))?;
    win::broadcast("ImmersiveColorSet");
    Ok(())
}

/// Puts each part back even when another fails (a wallpaper file deleted since, say), and says which parts didn't come back.
pub fn restore(s: &Saved) -> Result<(), String> {
    let mut failed = Vec::new();
    let mut try_part = |what: &str, r: Result<(), String>| if r.is_err() { failed.push(what.to_string()) };
    if let Some(v) = &s.style {
        try_part("the wallpaper's fit", win::set_sz(DESKTOP, "WallpaperStyle", v));
    }
    if let Some(v) = &s.tile {
        try_part("the wallpaper's fit", win::set_sz(DESKTOP, "TileWallpaper", v));
    }
    try_part("the wallpaper", win::set_wallpaper(&s.wallpaper)); // an empty path means no picture, which Windows accepts
    if let Some(v) = s.system_light {
        try_part("light or dark", win::set_dword(PERSONALIZE, "SystemUsesLightTheme", v));
    }
    if let Some(v) = s.apps_light {
        try_part("light or dark", win::set_dword(PERSONALIZE, "AppsUseLightTheme", v));
    }
    win::broadcast("ImmersiveColorSet");
    failed.dedup();
    if failed.is_empty() { Ok(()) } else { Err(format!("{} didn't come back", failed.join(" and "))) }
}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    use std::ptr::null_mut;
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_DWORD, REG_SZ, RRF_RT_REG_DWORD, RRF_RT_REG_SZ};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SendMessageTimeoutW, SystemParametersInfoW, HWND_BROADCAST, SMTO_ABORTIFHUNG, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE, SPI_GETDESKWALLPAPER,
        SPI_SETDESKWALLPAPER, WM_SETTINGCHANGE,
    };

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    pub fn get_sz(key: &str, name: &str) -> Option<String> {
        let (k, n) = (wide(key), wide(name));
        let mut buf = vec![0u16; 1024];
        let mut len = (buf.len() * 2) as u32;
        let r = unsafe { RegGetValueW(HKEY_CURRENT_USER, k.as_ptr(), n.as_ptr(), RRF_RT_REG_SZ, null_mut(), buf.as_mut_ptr() as *mut c_void, &mut len) };
        (r == ERROR_SUCCESS).then(|| String::from_utf16_lossy(&buf[..(len as usize / 2).saturating_sub(1)]))
    }

    pub fn get_dword(key: &str, name: &str) -> Option<u32> {
        let (k, n) = (wide(key), wide(name));
        let (mut v, mut len) = (0u32, 4u32);
        let r = unsafe { RegGetValueW(HKEY_CURRENT_USER, k.as_ptr(), n.as_ptr(), RRF_RT_REG_DWORD, null_mut(), &mut v as *mut u32 as *mut c_void, &mut len) };
        (r == ERROR_SUCCESS).then_some(v)
    }

    pub fn set_sz(key: &str, name: &str, value: &str) -> Result<(), String> {
        let (k, n, v) = (wide(key), wide(name), wide(value));
        let r = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, k.as_ptr(), n.as_ptr(), REG_SZ, v.as_ptr() as *const c_void, (v.len() * 2) as u32) };
        if r == ERROR_SUCCESS { Ok(()) } else { Err(format!("Windows didn't save {name} (error {r})")) }
    }

    pub fn set_dword(key: &str, name: &str, value: u32) -> Result<(), String> {
        let (k, n) = (wide(key), wide(name));
        let r = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, k.as_ptr(), n.as_ptr(), REG_DWORD, &value as *const u32 as *const c_void, 4) };
        if r == ERROR_SUCCESS { Ok(()) } else { Err(format!("Windows didn't save {name} (error {r})")) }
    }

    pub fn wallpaper() -> Result<String, String> {
        let mut buf = vec![0u16; 1024];
        let ok = unsafe { SystemParametersInfoW(SPI_GETDESKWALLPAPER, buf.len() as u32, buf.as_mut_ptr() as *mut c_void, 0) };
        if ok == 0 {
            return Err("Windows didn't say which wallpaper is set".into());
        }
        let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        Ok(String::from_utf16_lossy(&buf[..end]))
    }

    pub fn set_wallpaper(path: &str) -> Result<(), String> {
        let mut p = wide(path);
        let ok = unsafe { SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, p.as_mut_ptr() as *mut c_void, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE) };
        if ok == 0 { Err("Windows didn't take the wallpaper".into()) } else { Ok(()) }
    }

    /// Tells open windows a setting changed, so the taskbar and apps redraw in the new mode.
    pub fn broadcast(what: &str) {
        let w = wide(what);
        let mut out = 0usize;
        unsafe { SendMessageTimeoutW(HWND_BROADCAST, WM_SETTINGCHANGE, 0, w.as_ptr() as isize, SMTO_ABORTIFHUNG, 1000, &mut out) };
    }
}

#[cfg(not(windows))]
mod win {
    const NO: &str = "only on Windows";
    pub fn get_sz(_: &str, _: &str) -> Option<String> { None }
    pub fn get_dword(_: &str, _: &str) -> Option<u32> { None }
    pub fn set_sz(_: &str, _: &str, _: &str) -> Result<(), String> { Err(NO.into()) }
    pub fn set_dword(_: &str, _: &str, _: u32) -> Result<(), String> { Err(NO.into()) }
    pub fn wallpaper() -> Result<String, String> { Err(NO.into()) }
    pub fn set_wallpaper(_: &str) -> Result<(), String> { Err(NO.into()) }
    pub fn broadcast(_: &str) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fits_match_windows_own_values() {
        let all = [Fit::Cover, Fit::Contain, Fit::Center, Fit::Tile].map(Fit::registry);
        assert_eq!(all, [("10", "0"), ("6", "0"), ("0", "0"), ("0", "1")]);
    }

    #[test]
    fn refuses_a_wallpaper_that_isnt_a_whole_path_to_a_picture() {
        assert!(check_picture(Path::new("wall.jpg")).is_err());
        let dir = std::env::temp_dir();
        let txt = dir.join("crackedui-not-a-picture.txt");
        std::fs::write(&txt, b"x").unwrap();
        assert!(check_picture(&txt).is_err());
        assert!(check_picture(&dir.join("crackedui-missing.png")).is_err());
    }

    /// A 2 x 2 BMP, the simplest picture Windows always reads.
    fn bmp() -> Vec<u8> {
        let mut b = Vec::new();
        b.extend(b"BM");
        b.extend(70u32.to_le_bytes()); // file size: 14 + 40 + 16
        b.extend([0u8; 4]);
        b.extend(54u32.to_le_bytes());
        b.extend(40u32.to_le_bytes());
        b.extend(2i32.to_le_bytes());
        b.extend(2i32.to_le_bytes());
        b.extend(1u16.to_le_bytes());
        b.extend(24u16.to_le_bytes());
        b.extend([0u8; 24]);
        b.extend([0x8a, 0x2f, 0xec, 0x8a, 0x2f, 0xec, 0, 0]); // two pixels, then padding to 4 bytes, twice
        b.extend([0x8a, 0x2f, 0xec, 0x8a, 0x2f, 0xec, 0, 0]);
        b
    }

    /// Changes this computer's real wallpaper and light or dark, then puts them back. It runs only where
    /// CRACKEDUI_SYSTEM_TESTS=1, which the GitHub Windows build sets, so it never touches a developer's own PC by accident.
    #[test]
    fn applies_and_puts_back_the_real_windows_look() {
        if std::env::var("CRACKEDUI_SYSTEM_TESTS").as_deref() != Ok("1") {
            // on GitHub this test must run, so a missing switch fails instead of passing quietly
            assert!(std::env::var("GITHUB_ACTIONS").is_err(), "set CRACKEDUI_SYSTEM_TESTS=1 for this step");
            return;
        }
        let before = current().expect("read the current look");
        let pic = std::env::temp_dir().join("crackedui-test-wall.bmp");
        std::fs::write(&pic, bmp()).unwrap();

        set_wallpaper(&pic, Fit::Tile).expect("set the wallpaper");
        set_modes(Mode::Dark, Mode::Light).expect("set the modes");
        let now = current().unwrap();
        assert_eq!(now.wallpaper.to_lowercase(), pic.to_string_lossy().to_lowercase());
        assert_eq!((now.style.as_deref(), now.tile.as_deref()), (Some("0"), Some("1")));
        assert_eq!((now.system_light, now.apps_light), (Some(0), Some(1)));

        restore(&before).expect("put the old look back");
        let after = current().unwrap();
        assert_eq!(after, before);
    }
}
