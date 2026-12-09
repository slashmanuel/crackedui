//! The one door to the operating system. Services ask the bridge; nothing else calls Windows directly,
//! so a Linux adapter can be added later behind the same trait.

pub trait DesktopBridge: Send + Sync {
    /// Human-readable OS name, e.g. "Windows 11 Home".
    fn os_version(&self) -> String;
}

/// Windows adapter. Milestone 1 only reports the OS; wallpaper, cursor and app discovery arrive in later milestones.
pub struct WindowsBridge;

impl DesktopBridge for WindowsBridge {
    fn os_version(&self) -> String {
        sysinfo::System::long_os_version().unwrap_or_else(|_| "unknown".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_an_os_version() {
        let v = WindowsBridge.os_version();
        assert!(!v.is_empty() && v != "unknown", "got {v:?}");
    }
}
