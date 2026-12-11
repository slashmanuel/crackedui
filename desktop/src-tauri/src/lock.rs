//! The lock screen picture, part of layer 1 (docs/plans/native-apply.md). Windows' supported call for apps,
//! UserProfilePersonalizationSettings, is for packaged Store apps; LockScreen.SetImageFileAsync is reported to work from a
//! normal x64 app (one developer's report, github.com/Arziburst/bitcoin-live-wallpaper/pull/45), and it did on GitHub's
//! Windows machine (10 Dec 2026): set, read back, put back. If Windows Spotlight was on, undo puts back the picture that was showing, not Spotlight itself.

use std::path::Path;

/// Shows a picture file on the lock screen. The path is one the helper wrote itself.
#[cfg(windows)]
pub fn set(p: &Path) -> Result<(), String> {
    use windows::{core::HSTRING, Storage::StorageFile, System::UserProfile::LockScreen};
    let f = StorageFile::GetFileFromPathAsync(&HSTRING::from(p.to_string_lossy().as_ref()))
        .and_then(|op| op.get())
        .map_err(|e| format!("Windows couldn't open the lock screen picture ({})", e.message()))?;
    LockScreen::SetImageFileAsync(&f).and_then(|op| op.get()).map_err(|e| format!("Windows didn't take the lock screen picture ({})", e.message()))
}

/// The picture on the lock screen now, as bytes, so undo can put it back.
#[cfg(windows)]
pub fn current() -> Result<Vec<u8>, String> {
    use windows::{core::Interface, Foundation::IAsyncOperation, Storage::Streams::DataReader, System::UserProfile::LockScreen};
    let read = || -> windows::core::Result<Vec<u8>> {
        let s = LockScreen::GetImageStream()?;
        let size = s.Size()? as u32;
        let r = DataReader::CreateDataReader(&s.GetInputStreamAt(0)?)?;
        r.LoadAsync(size)?.cast::<IAsyncOperation<u32>>()?.get()?;
        let mut b = vec![0u8; size as usize];
        r.ReadBytes(&mut b)?;
        Ok(b)
    };
    read().map_err(|e| format!("Windows didn't say which lock screen picture is set ({})", e.message()))
}

#[cfg(not(windows))]
pub fn set(_: &Path) -> Result<(), String> {
    Err("only on Windows".into())
}
#[cfg(not(windows))]
pub fn current() -> Result<Vec<u8>, String> {
    Err("only on Windows".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A 1 x 1 PNG.
    const PNG: [u8; 70] = [
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
        0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0xda, 0x63, 0x64, 0x60, 0xf8, 0x5f, 0x0f, 0x00, 0x02, 0x87,
        0x01, 0x80, 0xeb, 0x47, 0xba, 0x92, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ];

    /// Sets this machine's real lock screen picture and puts the old one back. Runs only where CRACKEDUI_SYSTEM_TESTS=1.
    #[test]
    fn sets_and_puts_back_the_real_lock_screen_picture() {
        if std::env::var("CRACKEDUI_SYSTEM_TESTS").as_deref() != Ok("1") {
            assert!(std::env::var("GITHUB_ACTIONS").is_err(), "set CRACKEDUI_SYSTEM_TESTS=1 for this step");
            return;
        }
        let before = current().expect("read the current lock screen picture");
        let dir = std::env::temp_dir();
        let pic = dir.join("crackedui-test-lock.png");
        std::fs::write(&pic, PNG).unwrap();
        set(&pic).expect("set the lock screen picture");
        let now = current().expect("read it back");
        assert!(!now.is_empty() && now != before, "the lock screen picture changed");
        let back = dir.join(format!("crackedui-test-lock-before.{}", crate::helper::picture_ext(&before).unwrap_or("jpg")));
        std::fs::write(&back, &before).unwrap();
        set(&back).expect("put the old picture back");
        // Windows keeps its own re-saved copy (seen on GitHub: a 3840 x 2160 JPEG), so the bytes never match the file exactly
        let back_now = current().unwrap();
        assert!(back_now != now && crate::helper::picture_ext(&back_now).is_some(), "our picture is gone and a real picture is back");
    }
}
