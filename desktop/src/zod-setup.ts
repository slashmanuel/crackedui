import { config } from "zod";

// The app window's Content Security Policy (src-tauri/tauri.conf.json) forbids running generated code. Zod would test for
// that once and fall back to its plain mode; jitless skips the test, so the window never logs a blocked script, and the
// browser checks themes the same way the app does. Zod reads it as each schema is made, so every file that makes
// schemas imports this first (a test, zod-setup.test.ts, keeps it that way).
config({ jitless: true });
