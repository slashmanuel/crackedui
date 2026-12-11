//! What's playing and how loud, for the island and the music widget (src/system-media.ts), read from Windows itself:
//! the media controls the volume flyout shows (any app that reports what it plays, such as Spotify or a browser tab), and
//! the main speakers' volume. The island and desk windows may read both, and may press play/pause, next or previous on the
//! app Windows names as current. Nothing else: no app is picked by them, no volume is set.

use serde::Serialize;

#[derive(Serialize, Debug, PartialEq)]
pub struct Playing {
    title: String,
    artist: String,
    playing: bool,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Loudness {
    /// 0 to 100, as the volume flyout shows it
    level: u8,
    muted: bool,
}

/// The three buttons a music widget has, and nothing else.
pub fn action_ok(a: &str) -> bool {
    matches!(a, "toggle" | "next" | "previous")
}

/// What Windows says is playing now, or nothing when no app reports music.
// async: these calls wait on Windows, and must never hold up a window
#[tauri::command]
pub async fn media_now() -> Result<Option<Playing>, String> {
    imp::now().map_err(|e| format!("Windows didn't say what's playing ({e})"))
}

/// Presses play/pause, next or previous on the app Windows names as current.
#[tauri::command]
pub async fn media_act(action: String) -> Result<(), String> {
    if !action_ok(&action) {
        return Err("only play/pause, next and previous".into());
    }
    imp::act(&action).map_err(|e| format!("The music app didn't take that ({e})"))
}

/// The main speakers' volume.
#[tauri::command]
pub async fn volume_now() -> Result<Loudness, String> {
    imp::volume().map_err(|e| format!("Windows didn't say the volume ({e})"))
}

#[cfg(windows)]
mod imp {
    use super::{Loudness, Playing};
    use windows::core::Result;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession as Session, GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };

    fn current() -> Result<Option<Session>> {
        let m = Manager::RequestAsync()?.get()?;
        Ok(m.GetCurrentSession().ok()) // no current session is an error here, and means nothing is playing
    }

    pub fn now() -> Result<Option<Playing>> {
        let Some(s) = current()? else { return Ok(None) };
        let p = s.TryGetMediaPropertiesAsync()?.get()?;
        let title = p.Title()?.to_string_lossy();
        if title.trim().is_empty() {
            return Ok(None);
        }
        let playing = s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;
        Ok(Some(Playing { title, artist: p.Artist()?.to_string_lossy(), playing }))
    }

    pub fn act(a: &str) -> Result<()> {
        let Some(s) = current()? else { return Ok(()) };
        let done = match a {
            "toggle" => s.TryTogglePlayPauseAsync()?.get()?,
            "next" => s.TrySkipNextAsync()?.get()?,
            _ => s.TrySkipPreviousAsync()?.get()?,
        };
        // false: the app said no
        if done { Ok(()) } else { Err(windows::Win32::Foundation::E_FAIL.into()) }
    }

    pub fn volume() -> Result<Loudness> {
        use windows::Win32::Media::Audio::{eConsole, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator};
        use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
        // SAFETY: plain COM calls on this worker thread; COM may already be set up here, which is fine (the error is ignored)
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let v: IAudioEndpointVolume = e.GetDefaultAudioEndpoint(eRender, eConsole)?.Activate(CLSCTX_ALL, None)?;
            let level = (v.GetMasterVolumeLevelScalar()? * 100.0).round().clamp(0.0, 100.0) as u8;
            Ok(Loudness { level, muted: v.GetMute()?.as_bool() })
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use super::{Loudness, Playing};
    pub fn now() -> Result<Option<Playing>, String> { Ok(None) }
    pub fn act(_: &str) -> Result<(), String> { Err("only on Windows".into()) }
    pub fn volume() -> Result<Loudness, String> { Err("only on Windows".into()) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_three_buttons() {
        for a in ["toggle", "next", "previous"] {
            assert!(action_ok(a), "{a}");
        }
        for a in ["", "stop", "TOGGLE", "next;rm", "volume"] {
            assert!(!action_ok(a), "{a}");
        }
    }

    // GitHub's Windows machines have a sound device driver but play nothing: both calls must answer, not fail
    #[cfg(windows)]
    #[test]
    fn windows_answers_what_plays_and_how_loud() {
        if std::env::var("CRACKEDUI_SYSTEM_TESTS").is_err() {
            return;
        }
        assert!(tauri::async_runtime::block_on(media_now()).is_ok());
        match tauri::async_runtime::block_on(volume_now()) {
            Ok(l) => assert!(l.level <= 100),
            Err(e) => assert!(e.contains("Windows didn't say the volume"), "{e}"), // a machine with no speakers at all
        }
    }
}
