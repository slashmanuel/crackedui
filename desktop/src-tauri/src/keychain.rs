//! The sign-in session in the Windows keychain (Credential Manager), as docs/data-security-plan.md (B) asks: not in a file or in
//! the page's storage. One credential holds at most 2,560 bytes and a session can be bigger, so a session is kept in numbered
//! pieces: `CrackedUI/<key>/0`, `/1`, … with `/n` holding how many. Only Supabase's own session keys are accepted.

const SERVICE: &str = "CrackedUI"; // keeps the old brand name: renaming it would lose every saved sign-in
const CHUNK: usize = 2048; // under CRED_MAX_CREDENTIAL_BLOB_SIZE (2,560 bytes)
const MAX: usize = 64 * 1024; // a session is a few kilobytes; anything far bigger isn't one

/// Supabase names its keys `sb-<project>-auth-token` (and `…-code-verifier`); nothing else gets in.
fn key_ok(key: &str) -> bool {
    key.len() <= 80 && key.starts_with("sb-") && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}
fn target(key: &str, part: &str) -> String {
    format!("{SERVICE}/{key}/{part}")
}
fn split(v: &str) -> Vec<&[u8]> {
    v.as_bytes().chunks(CHUNK).collect()
}
fn join(parts: Vec<Vec<u8>>) -> Option<String> {
    String::from_utf8(parts.concat()).ok() // a piece may end mid-letter; joined, the letters are whole again
}

#[cfg(windows)]
mod store {
    use core::ffi::c_void;
    use windows_sys::Win32::Foundation::FILETIME;
    use windows_sys::Win32::Security::Credentials::{CredDeleteW, CredFree, CredReadW, CredWriteW, CREDENTIALW, CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC};

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }
    pub fn write(t: &str, data: &[u8]) -> bool {
        let mut name = wide(t);
        let cred = CREDENTIALW {
            Flags: 0,
            Type: CRED_TYPE_GENERIC,
            TargetName: name.as_mut_ptr(),
            Comment: std::ptr::null_mut(),
            LastWritten: FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 },
            CredentialBlobSize: data.len() as u32,
            CredentialBlob: data.as_ptr() as *mut u8,
            Persist: CRED_PERSIST_LOCAL_MACHINE, // this Windows user only, kept across restarts
            AttributeCount: 0,
            Attributes: std::ptr::null_mut(),
            TargetAlias: std::ptr::null_mut(),
            UserName: std::ptr::null_mut(),
        };
        unsafe { CredWriteW(&cred, 0) != 0 }
    }
    pub fn read(t: &str) -> Option<Vec<u8>> {
        let name = wide(t);
        let mut p: *mut CREDENTIALW = std::ptr::null_mut();
        unsafe {
            if CredReadW(name.as_ptr(), CRED_TYPE_GENERIC, 0, &mut p) == 0 || p.is_null() {
                return None;
            }
            let c = &*p;
            let v = if c.CredentialBlobSize == 0 { Vec::new() } else { std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize).to_vec() };
            CredFree(p as *const c_void);
            Some(v)
        }
    }
    pub fn delete(t: &str) {
        let name = wide(t);
        unsafe { CredDeleteW(name.as_ptr(), CRED_TYPE_GENERIC, 0) };
    }
}

#[cfg(not(windows))]
mod store {
    // no keychain here yet: the app keeps the session in memory instead (community.ts)
    pub fn write(_: &str, _: &[u8]) -> bool { false }
    pub fn read(_: &str) -> Option<Vec<u8>> { None }
    pub fn delete(_: &str) {}
}

fn count(key: &str) -> Option<usize> {
    let n: usize = String::from_utf8(store::read(&target(key, "n"))?).ok()?.parse().ok()?;
    (n <= MAX / CHUNK + 1).then_some(n)
}
fn forget(key: &str) {
    if let Some(n) = count(key) {
        for i in 0..n {
            store::delete(&target(key, &i.to_string()));
        }
    }
    store::delete(&target(key, "n"));
}

#[tauri::command]
pub fn session_get(key: String) -> Result<Option<String>, String> {
    if !key_ok(&key) { return Err("not a session key".into()); }
    let Some(n) = count(&key) else { return Ok(None) };
    let mut parts = Vec::with_capacity(n);
    for i in 0..n {
        match store::read(&target(&key, &i.to_string())) {
            Some(p) => parts.push(p),
            None => { forget(&key); return Ok(None); } // a piece went missing: start over rather than hand back half a session
        }
    }
    Ok(join(parts))
}

#[tauri::command]
pub fn session_set(key: String, value: String) -> Result<(), String> {
    if !key_ok(&key) || value.len() > MAX { return Err("not a session".into()); }
    forget(&key);
    let parts = split(&value);
    let ok = parts.iter().enumerate().all(|(i, p)| store::write(&target(&key, &i.to_string()), p)) && store::write(&target(&key, "n"), parts.len().to_string().as_bytes());
    if !ok { forget(&key); return Err("the keychain refused it".into()); }
    Ok(())
}

#[tauri::command]
pub fn session_remove(key: String) -> Result<(), String> {
    if !key_ok(&key) { return Err("not a session key".into()); }
    forget(&key);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_supabase_session_keys() {
        assert!(key_ok("sb-abcdefghijklmnopqrst-auth-token"));
        assert!(key_ok("sb-abcdefghijklmnopqrst-auth-token-code-verifier"));
        for bad in ["", "auth-token", "sb-../../x", "sb-a/b", "sb-a\\b", "sb-ä", &format!("sb-{}", "a".repeat(90))] {
            assert!(!key_ok(bad), "{bad}");
        }
    }

    #[test]
    fn a_long_session_comes_back_whole_from_its_pieces() {
        let v = format!("{{\"token\":\"{}é\"}}", "x".repeat(5000)); // the é lands on a piece boundary
        let parts: Vec<Vec<u8>> = split(&v).into_iter().map(|p| p.to_vec()).collect();
        assert!(parts.len() > 2 && parts.iter().all(|p| p.len() <= CHUNK));
        assert_eq!(join(parts).as_deref(), Some(v.as_str()));
    }

    #[cfg(windows)]
    #[test]
    fn the_real_keychain_keeps_and_forgets_a_session() {
        let key = format!("sb-crackeduitest{}-auth-token", std::process::id());
        let v = "s".repeat(6000);
        session_set(key.clone(), v.clone()).unwrap();
        assert_eq!(session_get(key.clone()).unwrap(), Some(v));
        session_set(key.clone(), "short".into()).unwrap(); // a shorter session leaves no old pieces behind
        assert_eq!(session_get(key.clone()).unwrap().as_deref(), Some("short"));
        assert!(store::read(&target(&key, "1")).is_none());
        session_remove(key.clone()).unwrap();
        assert_eq!(session_get(key).unwrap(), None);
    }
}
