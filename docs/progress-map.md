# CrackedUI: plan and progress map

Written 7 December 2026 so another AI can evaluate the work without having seen the conversations. Everything below comes from the repositories and the test runs. Where something was not checked, it says so.

## 1. What CrackedUI is meant to be

A desktop customization product, similar in spirit to Seelen UI. The product directive asks for three things together:

- a professional **Studio** to design a desktop theme,
- a reliable **Theme Engine** that applies it to Windows,
- a lightweight **native runtime** that keeps the customized desktop running after the main app is closed.

The test for the whole product, called the **core loop** below: *design in Studio, apply to Windows, close the main app, and keep using the customized desktop without wasting resources.*

Platform scope is undecided. The directive says Windows first with Linux kept possible. An earlier plan said Windows, macOS, iOS and Android at launch.

## 2. People and constraints

- **Shimul**: UI/UX designer, first-year computer science student, a beginner at code. Directs the work.
- **Manuel**: owns the GitHub repo `slashmanuel/crackedui` (private).
- **Local only**: nothing is committed or pushed until Shimul says so. This week's work in the browser prototype is uncommitted.
- **Smart App Control (SAC) is on** on the development PC (Windows 11 26H2). It blocks every Rust build script (`os error 4551`), so no Rust code can be compiled or run on this PC. Turning SAC off is Shimul's decision. The other option is building on Manuel's PC.

## 3. The two codebases

| | Browser prototype | Desktop app |
|---|---|---|
| Folder | `C:\Users\user\Documents\crackedui` | `C:\Users\user\Documents\crackedui-desktop` |
| Purpose | Public demo and design lab: a full simulated desktop inside a browser tab, plus the landing page | Skeleton of the real product |
| Stack | Plain HTML, CSS and JS, no build step. Node server (`server.mjs`) on localhost:4433 | Tauri 2, Rust, React 19, TypeScript, Zustand, Zod 4, Tailwind 4. UI dev server on localhost:1420 |
| Git | Branch `app-os-picker`. 17 commits. 9 modified and 16 untracked files not yet committed | Not a git repository, so no history or backup |
| Tests | Headless Chrome scripts over the DevTools protocol, kept in a scratch folder outside the repo | Vitest, 31 tests. Rust tests written, never run |

## 4. What was built, in order

### Browser prototype, committed earlier (from `git log`)

1. Desktop shell: top bar, dock, tiling window manager with spring physics, launcher, quick settings.
2. AI planner: turns a prompt into validated actions (set a theme, open, close or move windows), never code. Works offline with keyword rules, or calls Claude through a server proxy. Has Undo.
3. Landing page: theme picker, scripted AI chat demo, download cards, FAQ, a cloud mascot that opens an FAQ chat.
4. Templates: Midnight City, Cloud Nine, Lo-fi Room, Ink & Paper, each with wallpaper art, bar style, widget, window layout and glass theme.
5. First-run device picker with a live preview (commit `3a4cfce`, the latest).

### Browser prototype, this week, uncommitted

1. Two more templates, Study OS and Arena. Study OS carries the first **declarative pack**: cursor, display font, dock style and launcher entries. `packs.js` checks the pack against an allow-list, so a template's data can't run code.
2. **Studio window** (`hub.js`): one window holding Dashboard, a theme editor, Discover and Settings.
3. **Discover** (`community.js`): a searchable gallery of desktops. Each opens to a detail page with Apply and Undo. A fresh review led to fixes: status messages announced to screen readers, Undo refuses if the desktop changed since Apply, Home and End keys in radio groups.
4. **Device picker fixes**: the phone frame renders at a true 390×844 and scales to fit. macOS windows get traffic-light buttons on the left, in macOS tab order.
5. **AI assistant as a chat** inside Studio, modelled on the landing page's chat: message log, suggestion chips, Enter to send, Undo that restores the previous look. Also fixed a crash in the offline planner.
6. **Phone mode** for Android and iOS (`phone.js`, `phone.css`), finished by a separate session. Android: home screen, app drawer, Back, Home and Recents. iOS: home bar with swipe-up app switcher. Desktop-only apps don't open on a phone.
7. **Architecture audit** (`docs/architecture-audit.md`). It found that the core loop doesn't work at all yet, ranked eight risks and recommended the next milestone (section 5 below).

### Desktop app

1. **Milestone 1, foundation** (before this week): sidebar of 23 modules with search and collapse, dark and light mode remembered between launches, a Rust `DesktopBridge` trait, and a `system_check` command. Modules without a feature show what they will do and which milestone brings them. They have no fake controls.
2. **Core loop slice, web half** (this session), detailed in section 6.

## 5. The plan: the core loop slice

The audit's recommendation was to build one narrow, real path from editor to Windows and back before building the Studio canvas. The reasoning: the format, the Windows integration and the runtime cost are the riskiest parts, and the Studio sits on top of all three.

Status of every item in the audit's "Done means" list:

| # | Item | Status |
|---|---|---|
| 0a | Put the desktop app into git; commit the prototype's untracked files | **Not done.** Waiting for Shimul and Manuel |
| 0b | Throwaway runtime test: WebView2 windows against a native Rust window, measuring memory over the process tree and CPU over 5 minutes idle and 5 minutes ticking. Proposed budget under 1% CPU and under 150 MB | **Blocked** by SAC |
| 1 | v1 theme file (the contract approved 7 Dec 2026), checked by Zod in the app and serde in Rust against the same JSON files | **Done in TypeScript, verified** (71 tests). Rust rewritten to match, **unverified** |
| 2 | Shared data in `%APPDATA%\CrackedUI\`: `active-theme.json` written atomically, wallpapers copied in | **Not started.** Needs native code |
| 3 | Separate runtime process: draws dock and clock, watches the theme file, single instance, tray icon, crash restart (3 times at most), optional start with Windows | **Blocked** by SAC |
| 4 | Windows behaviour: dock reserves screen space (AppBar), stacking order, clicks pass through empty areas, survives Explorer restarts and scaling changes | **Blocked** by SAC |
| 5 | Pinned apps chosen with a file dialog, icon from Windows, launch on click | **Partly.** The theme format holds pinned apps. The file dialog needs the native app |
| 6 | Apply with backup and rollback of the wallpaper on every monitor (image copy, fit, colour, slideshow or Spotlight state) that survives a reboot | **Blocked** by SAC |
| 7 | Quick Customize editor with live preview and Apply | **Done, except Apply,** which is disabled and says why |

In short: the format and the editor exist. Everything that touches Windows waits on the SAC decision.

## 6. The slice in detail

### Theme file v1

- Schema: `crackedui-desktop/src/schema/theme.ts` (Zod). Fields: `format`, `schemaVersion`, `id`, `name`, `version`, `tokens` (scheme, four hex colours, radius, font preset), `wallpaper` (image file name, fit), `dock` (position, icon size, auto-hide, up to 24 pinned apps), `clock` (on or off, position, 12- or 24-hour).
- It's a subset of the full manifest planned in `crackedui-desktop/docs/ecosystem-plan.md` §5, simplified in places (one clock instead of a widget list, one wallpaper instead of a per-monitor list). Moving to the full manifest later means a v2 with a migration.
- Every object is strict, so an unknown or misspelt key is an error.
- Rules at the trust boundary:
  - The wallpaper must be a bare file name with a jpg, jpeg, png or webp extension. No folders are allowed, so a theme can't point outside the wallpapers folder.
  - Windows device names like `nul.jpg` are refused.
  - A pinned app needs a full Windows path to an `.exe` or `.lnk` file.
  - Colours must be six-digit hex. Names have no control characters and no space at either end.
- Rust mirror: `crackedui-desktop/crates/theme/` (a crate depending only on serde and serde_json), meant to be shared by the app and the future runtime. Comments in both files name the other, because the rules must stay identical.
- Test files, shared by both: `resources/default-themes/` (the six templates), `resources/theme-fixtures/valid/` (2 files) and `resources/theme-fixtures/invalid/` (17 files, each breaking exactly one rule).

### The six templates, ported

Each prototype template became a v1 file that copies its look from `app.js`. The animated wallpaper scenes are not ported (live wallpapers are out of scope), so each template uses a still image, copied to `crackedui-desktop/public/wallpapers/`. The images are 1280×720 and will look soft on large monitors.

### Quick Customize page

- File: `crackedui-desktop/src/customize.tsx`, at `#/customize`, listed in the sidebar under Create.
- Layout follows Windows 11's Personalization page: a big live preview, then rows of settings. No reference board was made for it.
- Controls:
  - template picker
  - accent colour (picker plus hex field, with an error message for bad input)
  - wallpaper strip
  - dock position, icon size and auto-hide
  - clock on or off, position, 12- or 24-hour
- The preview draws a 1280-wide desktop at any size using container query units, so sizes stay in proportion.
- "Apply to Windows" is disabled, with a sentence saying it arrives with the desktop runtime. "Copy theme file" copies the JSON. A "Theme file" panel shows the JSON and whether it passes the v1 check.
- Built from native inputs (radios, switch, select, range), so keyboard and screen readers work without extra code.

## 7. How the work was checked

| Check | Result |
|---|---|
| Desktop app Vitest | 31 of 31 pass: registry, router (every module opens), the schema against all shared files, error messages name the field |
| Desktop app production build (`tsc` + Vite) | Passes |
| Rust `cargo test` | **Not run.** Blocked by SAC on Windows. WSL Ubuntu has no Rust or C compiler |
| Quick Customize in Brave (Claude in Chrome) | 1232 px wide, in dark mode and again in light mode. Template, accent, dock and clock changes all update the preview. Console clean |
| Headless Chrome screenshots | 900 px (stacks into one column) and 1440 px (two columns) |
| Fresh review (separate reviewer that can't edit) | First verdict **FAIL** with 7 findings: 4 places where Zod and Rust disagreed, an invalid hex field with no way out, a stale "copied" message, and Windows device names passing. All 7 fixed, with 5 new test files. Not re-reviewed after the fixes |
| Copy checker on the page text | 5/5 |
| Prototype: phone mode suite | 30 of 30 pass (rerun tonight after the phone session finished) |
| Prototype: desktop modes suite | 10 of 10 pass (rerun tonight) |
| Prototype: AI chat suite | 11 of 11 pass (rerun tonight) |
| Prototype: Discover, Studio, packs, Desk suites | Passed when last run earlier this week, not rerun tonight |

The headless test scripts live in a temporary scratch folder, so they can be lost. They should move into the repo.

## 8. Open risks

1. **No native code has ever run.** The whole value of the product (theme engine, runtime) is untested on this machine.
2. **Two products growing apart.** 21 of the 23 Studio modules exist in both codebases. This week's features (Discover, AI chat, phone mode) went into the prototype, not the desktop app. The audit proposed freezing new product features in the prototype. Not decided.
3. **Runtime cost unknown.** A WebView2 window per widget is a known memory trap. Nothing has been measured.
4. **No backup.** The desktop app has no git. 16 prototype files are untracked.
5. **Platform scope unclear.** Phone mode was finished while the directive says Windows first.
6. **Security before files and plugins.** The desktop app's Content Security Policy is off (`"csp": null`). There's no package verification yet. Nothing is imported from outside today.
7. **Duplicate JSON keys.** Rust refuses a file with a repeated key, but JavaScript's `JSON.parse` keeps the last value. This is harmless until theme import exists. It's marked in the code.

## 9. Decisions waiting on Shimul

1. Smart App Control: switch it off while building, or build native parts on Manuel's PC.
2. Platform scope: Windows first, or four platforms.
3. Where the desktop app lives: a new private repo, or inside Manuel's repo.
4. Whether to freeze new features in the browser prototype.
5. When to commit this week's work.

## 10. After the slice (the directive's order, adjusted by the audit)

Studio MVP (canvas, layers, inspector) → asset manager → install manager with compatibility checks and recovery → live wallpapers and more widgets in the runtime → advanced Studio → community and cloud → AI on the theme format, and a plugin SDK → release (installer, signing, updates).

## 11. Questions for the evaluator

1. Is building the narrow core loop slice before the Studio canvas the right order for this product? What would you do differently?
2. Is the v1 theme format a good base? Are fields missing that will force a painful v2, such as per-monitor wallpapers or a widget list?
3. Keeping identical rules in Zod and in Rust: is that sound, or should one side generate the other (for example JSON Schema generated from the Rust types)?
4. Runtime choice: WebView2 windows that reuse the web components, or a native Rust window? Is the proposed budget (under 1% CPU, under 150 MB) realistic?
5. Was finishing phone mode a good use of time, given the directive says Windows first?
6. Should the browser prototype be frozen now?
7. Given a beginner lead and one PC blocked by Smart App Control, what's the fastest safe way to get native code running?
8. Anything in sections 5 to 7 that looks overstated, or checked too weakly?

## How to check this yourself

- Desktop app tests: `cd crackedui-desktop`, then `npm test` and `npm run build`.
- Desktop app UI: `npm run dev`, then open http://localhost:1420/#/customize
- Browser prototype: `cd crackedui`, then `npm start`, then open http://localhost:4433/app
- Rust (needs a machine without SAC): `cd crackedui-desktop/crates/theme`, then `cargo test`.
