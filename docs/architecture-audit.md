# CrackedUI: architecture and product audit

Milestone 0 of the master product directive. Written 7 December 2026 for Shimul and Manuel, then corrected after a fresh review the same day. Nothing in this file has been built. It describes what exists and what to build next. Words in *italics* are explained in the glossary at the end.

## The short version

- We have two codebases. The **browser prototype** (this repo) shows the look and the ideas: a full simulated desktop, six themed templates, and a Studio window that holds Discover and an AI chat. The **desktop app** (`crackedui-desktop`, *Tauri* 2 + React) is the real product's skeleton: a sidebar of 23 modules (Dashboard and Settings work, the other 21 are placeholders) and a Rust bridge that only reads the Windows version.
- **The core loop doesn't work yet.** You can't design something, apply it to Windows, close the app and keep using it. Every customization today lives inside a browser tab.
- **Rust builds are blocked on this PC.** Smart App Control stops every build script (`cargo check`, 7 Dec 2026: os error 4551), and it would also block the unsigned app those builds produce.
- **Recommendation:** first a short throwaway test to measure what the runtime costs. Then one thin, real slice of the loop: a v1 theme file, a separate runtime that draws a dock and a clock, a real wallpaper change with a rollback that survives a reboot, and a small editor. The full Figma-style Studio comes after, on a format that has been proven to work.

## 1. What exists

| | Browser prototype (`crackedui`) | Desktop app (`crackedui-desktop`) |
|---|---|---|
| Stack | Plain HTML, CSS and JS, no build. Node server for `/api/ai` | Tauri 2, Rust, React 19, TypeScript, Zustand, *Zod*, Tailwind |
| Size | About 4,800 lines of JS (app.js alone 1,457) | About 440 lines of TS and 70 lines of Rust |
| Git | Manuel's private repo, branch `app-os-picker`. This week's work is uncommitted, and 16 files (hub.js, community.js, packs.js, studio.js and others) aren't tracked at all | **Not a git repository.** No history, no backup |
| Runs | Yes, at localhost:4433 | UI only, in a browser (`npm run dev`). The real window has never started on this PC |
| Tests | Headless Chrome scripts, kept outside the repo (scratchpad) | Vitest, 3 tests. `cargo test` never ran |

### Built in the browser prototype (all inside a browser tab)

- A desktop shell: tiling window manager with spring physics, four workspaces, a dock, a launcher (Ctrl+Space), a top bar, quick settings and a calendar.
- Six complete templates (Midnight, Cloud, Lo-fi, Ink, Study, Arena). Every one has a live, animated wallpaper scene. Each sets the colours and bar, and the layout, and picks which apps open.
- Study OS, the first **declarative package**: cursor, display font, window dimming, a dock focus ring, launcher entries and shortcuts. `packs.js` checks it against an allow-list, so data can't run code.
- Studio (one window, 23 modules): Dashboard, theme editor, AI chat, Discover (search, categories, detail pages, Apply and Undo), Settings. Most other modules say "not built yet".
- An AI planner. It works offline by default with keyword rules, and uses Claude when the server runs with `TESSERA_AI=live`. It sends only validated actions, never code. One action sets a theme, and the other seven move, open or close windows.
- A device picker (Windows, macOS, Android, iOS), a phone frame, and phone-mode rules (another session is finishing these).
- The landing page, with its cloud chat answering from the FAQ.

### Built in the desktop app

- An app shell with a sidebar of 23 modules, search, collapse, dark and light mode remembered between visits.
- `DesktopBridge`, a Rust trait meant to be the only door to the operating system. Today it has one method: the Windows version.
- A written architecture with a SQLite schema, a theme manifest type, Windows API limits and a milestone map (`crackedui-desktop/docs/ecosystem-plan.md`).
- The *Content Security Policy* is off (`"csp": null`). The plan says to set it before files are handled.

## 2. Against the core loop

The directive's test: *design in Studio, apply to Windows, close the main app, keep using the customized desktop without wasting resources.*

| Step | Today |
|---|---|
| Design | Possible only in the browser prototype, and only by picking templates and sliders. There's no canvas, no layers, no saved project |
| Save as a theme file | No. A "theme" exists in four shapes: `WALLPAPERS` in app.js (with packs nested inside), `THEMES` in landing.js with different fields, AI-made themes (colours only, no image), and the planned manifest. None of them is a file |
| Check compatibility | No |
| Apply to Windows | No. Nothing touches the real wallpaper, cursor or startup |
| Close the app, keep the desktop | No. There's no runtime process |
| Roll back | Only inside the browser (Undo in Discover and in the AI chat) |
| Low resource use | Measured only for the browser page (frame timings), not for a desktop runtime |

So the parts we are best at, the look and the creative ideas, sit furthest from the parts that make the product real.

## 3. Risks, most serious first

1. **Native builds are blocked.** Smart App Control is on (`VerifiedAndReputablePolicyState = 1`). It stops cargo's build scripts and would block the unsigned app too. Since the April 2026 update for Windows 11 it can be switched off and on again without reinstalling [likely, one source: [Neowin](https://www.neowin.net/news/this-windows-11-feature-no-longer-requires-clean-installing-the-system-to-activate-it/)]. An October 2026 update then broke switching it back on. Microsoft's release note says that's fixed on 25H2 and 26H2 by updates from 27 or 28 October 2026 on (KB5127936), but not on 24H2 [likely, two sources quoting the note: [BleepingComputer](https://bleepingcomputer.com/news/microsoft/microsoft-fixes-smart-app-control-broken-by-october-windows-update), [HelpDeskGeek](https://helpdeskgeek.com/microsoft-fixes-smart-app-control-activation-failure-october-windows-update/)]. This PC runs 26H2. It's Shimul's security setting, so it's Shimul's decision. Run Windows Update first. The other option is building and running the native parts on Manuel's PC.
2. **Two products are growing apart.** Studio's module list exists twice: 21 of its 23 entries share the same id in `hub.js` and in `modules.ts`, with near-copies of the same descriptions. Discover, the AI chat and phone mode were all added to the browser prototype this week. Every feature built there is either built twice or thrown away. The directive says "never build a second implementation".
3. **No theme format.** Studio, the theme engine, the runtime, the AI and the community all depend on one file format, and today there are four shapes and no file. Building Studio's canvas first means rework.
4. **Windows shell integration.** This decides whether a dock is usable all day, and it's harder than drawing one:
   - A bottom dock sits on top of the Windows taskbar and covers maximized windows unless it reserves screen space (an *AppBar*) or hides itself.
   - Stacking order: the dock stays above windows, and the clock belongs on the desktop behind them. Win+D and full-screen games need a defined behaviour.
   - Clicks: a transparent window doesn't let clicks pass through its empty pixels, so each surface needs its own window sized exactly to it.
   - When Explorer restarts or the display's size or scaling changes, the runtime has to notice and set itself up again.
5. **Runtime cost is unknown.** The directive points here, and names performance complaints about Seelen UI (not checked by us). A *WebView2* window per widget is the known trap. Nothing has been measured yet.
6. **Code with no backup.** The desktop app has no git at all, and 16 of the prototype's files are untracked. One deleted folder loses them.
7. **Unclear platform scope.** The directive says Windows first, with Linux kept possible. Earlier this week the plan was Windows, macOS, iOS and Android at launch, and phone mode is being built for that. Both can't be the next priority.
8. **Security gaps before files and plugins:** CSP off, no package verification yet, and plugins aren't sandboxed. None of this is exposed yet, because nothing is installed from outside.

## 4. Keep, freeze, port

- **Keep the landing page** as it is (the directive says so). Keep the browser prototype as the public demo and the design lab where ideas get tried quickly.
- **Freeze new product features in the browser prototype.** Bug fixes and demo polish only. New product work goes into the desktop app.
- **Port, don't copy code:**
  - The six templates become six v1 theme files. Their live scenes stay behind for now (see "Not in this milestone"), so each ported template starts as a still image of its scene.
  - The Study pack's allow-list checks move into the Rust and Zod validators.
  - The AI planner's theme action maps onto theme fields. Its seven window actions stay with the browser demo.
  - Discover's layout and its honest empty states carry over.
  - The design language comes along: the glass surfaces and the accent colour system.
- **Reuse rendering if the runtime is web-based.** The dock and the clock could be one set of components used by the Studio preview and by the runtime, so the preview really matches the desktop. That's a strong argument for a web runtime, and the measurement has to beat it.

## 5. Recommended next milestone: the core loop slice

**Goal:** one complete, real path from editor to Windows and back. It stays narrow so it can be finished properly.

### Step 0: before anything else

- Put the desktop app into git, and commit the prototype's untracked files once Manuel agrees.
- **Throwaway runtime test (a few days at most).** Draw a fixed dock of five icons plus a clock in two ways:
  - (A) WebView2 windows sized exactly to the dock and to the clock, reusing web components.
  - (B) a native Rust window.

  Measure each one the same way:
  - Memory: the private working set added up over the runtime's whole process tree (WebView2 runs as several `msedgewebview2.exe` processes).
  - CPU: averaged over 5 minutes idle, then 5 minutes with the clock ticking, logged with `typeperf`.
  - Record which PC it ran on.

  Proposed budget: under 1% CPU and under 150 MB of memory for the whole runtime. That's a target, not a measurement. Pick (A) if it fits, because it means one rendering code path for preview and desktop. Otherwise pick (B). Then throw the test code away.

### Done means

1. **A v1 theme file**, a subset of the planned manifest: name, colour tokens, wallpaper, dock (position, size, pinned apps) and one clock widget. The same JSON test files pass the Zod check in the app and the *serde* check in Rust.
2. **One agreed place for shared data**, so the app and the runtime never disagree:
   - The active theme lives in `%APPDATA%\CrackedUI\active-theme.json`. It's always written in one step (write a temporary file, then rename), so the runtime never reads half a file.
   - The wallpaper image is copied into `%APPDATA%\CrackedUI\wallpapers\`. The theme points to that copy. The full asset library comes later.
3. **A runtime process** (`crackedui-runtime`), separate from the app:
   - It draws the dock and the clock on the real desktop, using the method Step 0 picked.
   - It watches `active-theme.json` and redraws when it changes. That's how Apply updates it.
   - Only one copy can run at a time.
   - A tray icon offers "Open CrackedUI" and "Quit", so it can be stopped without Task Manager.
   - If it crashes it restarts, at most three times in a row.
   - It can start with Windows. That's off by default, with one switch to turn it on, and the startup entry points to a path that doesn't change between versions.
4. **Windows behaves:**
   - The dock reserves its strip of the screen, so maximized windows stop above it and it doesn't sit on the taskbar.
   - The dock stays on top and the clock sits behind windows.
   - Clicks outside the dock and the clock reach whatever is underneath.
   - The runtime survives an Explorer restart and a change of resolution or scaling on the main display.
5. **Pinned apps, kept simple.** You pick each app with a file dialog (.exe or .lnk). Windows supplies its icon, and a click launches it. Searching the installed apps comes later.
6. **Apply with a safety net:**
   - Check the theme.
   - Back up the current desktop, saved to disk so it survives a reboot:
     - each monitor's wallpaper, with a copy of the image file itself, because Windows overwrites its own wallpaper cache
     - the fit mode and the background colour
     - whether a slideshow or Windows Spotlight was on.
   - Set the wallpaper through Windows.
   - Write `active-theme.json` and check the runtime picked it up.
   - If any step fails, put everything back.

   **Roll back** works from the app afterwards, after a reboot too.
7. **A small editor in the desktop app**, Quick Customize style: pick one of the six ported templates, change the accent, the wallpaper, the dock position and the clock, see a live preview, and press Apply. It edits the same theme file a future Studio will edit.

### Not in this milestone

The canvas Studio, layers, animation editor, community, cloud, plugins, cursors, searching installed apps, and live wallpapers. That means the ported templates lose their animated scenes until live wallpapers are built. The dock and the clock go on the main display only, but wallpaper backup and rollback cover every monitor, because setting a wallpaper changes all of them.

### How it gets checked

- `cargo test`: theme validation, the atomic file write, backup and rollback.
- Vitest: the editor and the schema.
- A manual run on Windows:
  1. Apply a template and close the app. The dock and the clock keep working.
  2. Maximize a window. It stops above the dock.
  3. Restart Explorer. The dock comes back.
  4. Quit from the tray.
  5. Reboot with startup on. The theme returns.
  6. Roll back. The old wallpaper returns.
  7. Repeat the rollback with Spotlight on, with a slideshow, and with two monitors if one is available.
- The runtime's cost measured the same way as Step 0.
- A fresh reviewer reads the result.

**Why this before the Studio:** the riskiest parts are the format, the Windows integration and the runtime cost, and the Studio sits on top of all three. Once this slice works, every later feature fills in a loop that already works, instead of adding more screens that look connected but aren't.

**Rough size:**
- Step 0, as a separate throwaway test.
- A theme module in Rust and in TS.
- A runtime crate with its tray icon, file watcher and single-copy lock.
- About eight Windows bridge functions: back up, set and restore the wallpaper, turn startup on and off, reserve AppBar space, get an app's icon, launch an app.
- An apply-and-rollback service.
- One editor page.

Done in pieces of under about 200 lines, each one runnable.

## 6. Decisions only you can make

1. **Smart App Control:** switch it off on this PC while we build (update Windows first, and it can be turned back on), or build the native parts on Manuel's PC.
2. **Platform scope:** Windows first with Linux kept possible, as the directive says, or the four platforms from earlier this week. This decides whether phone mode keeps going.
3. **Where the desktop app lives:** a new private GitHub repo, or a folder inside Manuel's repo.
4. **Freezing the browser prototype** for new product features, as section 4 proposes.

## Afterwards (the directive's order, adjusted)

Studio MVP with canvas, layers and inspector, on the proven format → asset manager → full install manager with compatibility checks and recovery → live wallpapers and more widgets in the runtime → advanced Studio (tokens, animation, displays) → community and cloud → AI on the theme format and the plugin SDK → release (installer, signing, updates). The design reference matrix (Figma, Linear, Raycast and the others) is the first task of the Studio milestone, where it shapes real screens.

## Glossary

- **Tauri:** a toolkit for desktop apps with a web interface and a Rust core.
- **WebView2:** Microsoft's built-in browser engine that Tauri uses to show web pages inside an app window. Each one runs several processes.
- **Crate:** a Rust package.
- **serde / Zod:** libraries that check a file has the expected shape, serde in Rust and Zod in TypeScript.
- **Content Security Policy (CSP):** rules that limit what a web page may load or run.
- **AppBar:** the Windows feature that lets a bar reserve part of the screen, the way the taskbar does.
