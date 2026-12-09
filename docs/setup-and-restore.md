# CrackedUI: setup, inventory and restore

Written 7 December 2026. Covers both codebases. Commands are for PowerShell on Windows unless marked otherwise.

## 1. Where things are

| What | Path |
|---|---|
| Browser prototype and landing page | `C:\Users\user\Documents\crackedui` (Manuel's repo `slashmanuel/crackedui`, branch `app-os-picker`) |
| Desktop app (Tauri) | `C:\Users\user\Documents\crackedui-desktop` (not a git repo) |
| Backups of both | `C:\Users\user\Documents\crackedui-backups\2026-12-07\` |

## 2. Inventory of uncommitted work in the prototype

All of it is in the backup. "Finished" means it was tested with the headless suites and reviewed. "Frozen" means no new work, per the directive.

**Modified files (9)**

| File | Change | State |
|---|---|---|
| `ai.js` | `runAI()` split out for the Studio chat. Undo appears only when the look changed. Fixes a crash in the offline planner | Finished (AI suite 11/11) |
| `app.js` | Study OS and Arena templates, plus hooks for macOS title bars and phone mode | Finished (desktop suite 10/10) |
| `index.html` | Loads the new scripts and styles. The device redirect keeps the hash | Finished |
| `onboard.css`, `onboard.js` | Device picker: macOS buttons on the left in the right tab order | Finished |
| `styles.css` | Small-screen rules under 560 px | Finished |
| `server.mjs`, `scripts/build.mjs` | New files added to the served and built lists | Finished |
| `package-lock.json` | Lock file catching up with `package.json` (`latest` became `^1.17.0` for the Anthropic SDK) | Harmless |

Git also warns that six of these files will switch to Windows line endings (CRLF) when committed. That's a setting, not a content change.

**Untracked files (16 entries)**

| File | What it is | State |
|---|---|---|
| `hub.js`, `hub.css` | Studio window: Dashboard, modules, AI chat, Settings | Finished (Studio suite 16/16 when last run) |
| `community.js`, `community.css` | Discover: a searchable list of templates you can apply and undo | Finished, reviewed |
| `packs.js` | Allow-list check for template packs | Finished (pack suite 18/18 when last run) |
| `studio.js`, `studio.css` | The Customize panel, plus the Focus timer and Tasks apps | Finished |
| `desk.js`, `desk.css` | Study app, Reflex aim trainer, Day dial and Game HUD widgets | Finished (Desk suite passed when last run) |
| `live-wall.js` | Live wallpaper shaders over each template's picture | Finished as a demo. The product version is Phase 4 |
| `phone.js`, `phone.css` | Phone mode for Android and iOS | Finished (phone suite 30/30), frozen |
| `device.html` | Phone frame page for the device picker | Finished, frozen |
| `assets/tpl-arena.jpg`, `assets/tpl-study-dawn.jpg` | Template pictures | Finished |
| `docs/` | Audit, plans, progress map, this file, decision report | Documents. Backed up separately in `docs-2026-12-07.zip` |

No file holds half-written code. The experimental parts are the demo-only features (simulated apps, phone mode, live shaders), listed in `architecture-decisions.md` Q6.

**Desktop app:** everything is uncommitted because there's no repo. The parts added this week are `src/schema/`, `src/customize.tsx`, `resources/`, `public/wallpapers/` and `crates/theme/`.

## 3. How to restore

The backup folder holds:
- `crackedui-history.bundle`: every commit on every branch of the prototype.
- `crackedui-working-tree.zip`: the prototype folder as it was, including `.git`, the uncommitted changes and the untracked files. `node_modules` and `dist` are left out because they can be rebuilt.
- `crackedui-desktop.zip`: the desktop app, without `node_modules`, `dist` and Rust build output.
- `test-scripts\`: the 29 headless test scripts.
- `SHA256SUMS.txt`: checksums.

Restore was tested on 7 December 2026: both zips extracted with no file differences from the originals, an identical `git status`, and the bundle cloned with all three branches.

To restore, into a new folder so nothing is overwritten. The first command line stops if the folder already exists, and `tar -k` never replaces a file that is already there, so an earlier restore stays safe. Each zip contains its project folder, so the result is `C:\restore-2026-12-07\crackedui` and `C:\restore-2026-12-07\crackedui-desktop` (checked 7 Dec 2026).

```powershell
cd C:\Users\user\Documents\crackedui-backups\2026-12-07
Get-FileHash *.zip, *.bundle -Algorithm SHA256   # compare with SHA256SUMS.txt
New-Item -ItemType Directory C:\restore-2026-12-07 -ErrorAction Stop; tar -k -x -f crackedui-working-tree.zip -C C:\restore-2026-12-07; tar -k -x -f crackedui-desktop.zip -C C:\restore-2026-12-07
cd C:\restore-2026-12-07\crackedui; npm install
cd C:\restore-2026-12-07\crackedui-desktop; npm ci
```

History only, without the working changes: `git clone crackedui-history.bundle crackedui-from-bundle`

## 4. Setup and build

### Versions on this PC (7 December 2026)

| Tool | Version |
|---|---|
| Windows 11 | 26H2, build 26300 |
| Node.js | 24.23.0 |
| npm | 11.21.3 |
| Rust | 1.100.1, `stable-x86_64-pc-windows-msvc` |
| Tauri CLI | 2.13.0 |
| Visual Studio Build Tools | version 18 installed |
| WebView2 runtime | 158.0.4370.61 |

### Browser prototype

```powershell
cd C:\Users\user\Documents\crackedui
npm install
npm start          # http://localhost:4433 (landing) and http://localhost:4433/app
```

The AI uses offline rules unless the server starts with `TESSERA_AI=live` and an Anthropic key in the environment.

### Desktop app, web part (works on this PC)

```powershell
cd C:\Users\user\Documents\crackedui-desktop
npm ci
npm test           # expected: 71 passed, 1 skipped (the TS/Rust parity test, until theme-check is built)
npm run build      # expected: "built in" with no errors
npm run dev        # http://localhost:1420
```

### Desktop app, native part (blocked on this PC by Smart App Control)

Needs, on a Windows PC where Smart App Control is off or absent:
- Rust stable with the MSVC toolchain (`rustup default stable-msvc`)
- Visual Studio Build Tools with the "Desktop development with C++" workload
- WebView2 runtime (included with Windows 11)
- Node.js 24 or newer

Checklist for Manuel's PC. Write down each result.

| Step | Command | Expected |
|---|---|---|
| 1 | `cd crackedui-desktop; npm ci; npm test` | 71 passed, 1 skipped |
| 2 | `cd crates\theme; cargo test; cargo build --bin theme-check` | 7 passed (never run yet). Then `npm test` again: 72 passed, the TS/Rust parity test included |
| 3 | `cd ..\..\src-tauri; cargo test` | 1 passed |
| 4 | `cd ..; npm run tauri dev` | A window opens. Dashboard's "This computer" card shows the Windows version and "The app can talk to its Rust core." |
| 5 | Open Quick Customize in that window | The preview shows Midnight City, and changing the accent updates it |

If any step fails, keep the full error text. That's what the next fix needs.

### Rust contract tests in WSL (after your OK)

In WSL Ubuntu, not PowerShell:

```bash
sudo apt update && sudo apt install build-essential
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
. "$HOME/.cargo/env"   # puts cargo on PATH in this shell
cd /mnt/c/Users/user/Documents/crackedui-desktop/crates/theme
# build output goes inside Linux, away from the Windows build folder
CARGO_TARGET_DIR=~/cargo-target/theme cargo test   # expected: 7 passed
```

This proves only the platform-free contract code. Windows features still need step 4 above.
