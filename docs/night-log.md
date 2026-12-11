# Night log, 8 to 9 December 2026

Written by the "CrackedUI night shift" session while Shimul was away. One entry per piece of work: when, what changed, how it was checked, and what is still unchecked.

## How tonight is set up

- **Builder:** the session "CrackedUI repository setup" keeps building the desktop app (`crackedui-desktop`), one module at a time.
- **Night shift (this session):** researches real user problems, ranks the next modules, sends the builder one brief at a time, checks each result, and writes this log.
- **Rules:** local only (no commits, pushes or deploys), no security setting changes, no paid services, no renaming.
- **Agent file** for future nights: `C:\Users\user\.claude\agents\crackedui-night-shift.md`.

## Starting point (02:35)

| Check | Result |
|---|---|
| Backup of both codebases | `C:\Users\user\Documents\crackedui-backups\2026-12-08-night-start\` (history bundle, two archives, SHA256SUMS.txt) |
| Desktop app tests (`npx vitest run`) | 128 passed, 1 skipped, in 15 files |
| Local servers | localhost:4433 (prototype) and localhost:1420 (desktop app UI) both answer |

## Research behind tonight's order

- [user-pain-points.md](research/user-pain-points.md): 14 problems people report with Windows customization tools, from GitHub issues, Reddit and Steam. Two cited Seelen UI issues (#1968, #1978) were checked with `gh` and are real.
- [product-references.md](research/product-references.md): 16 products and 12 patterns worth borrowing, each with a check a developer can run.

## Tonight's order (sent to the builder at 02:50)

None of these need theme format 2 or native code.

| # | Module | The user problem it answers |
|---|---|---|
| 1 | Try a theme for 15 seconds with Keep / Revert | No clean undo, and fear of breaking the PC |
| 2 | First run in under a minute (three questions, then a trial) | Setup is slow and scattered |
| 3 | Arrow keys change the preview only, Enter starts the trial | Can't see a theme before committing |
| 4 | "What's inside" for every theme | "Is this safe, or is it malware?" |
| 5 | Compare two saved versions, then restore | No way back to a look you liked |
| 6 | Every action shows its key; `?` lists the real shortcuts | Power users judge speed fast |
| 7 | Copy diagnostics with no personal paths | Silent failures nobody can report |

## Waiting on Shimul

- ~~Theme format 2~~: you approved it in the builder's chat, and it was built by 03:11.
- Marketplace, Plugins and Profile need a paid backend. Not started yet.
- **Sharing a theme with its pictures**: needs a new file type (theme plus files in one archive). Say yes, no, or change the sketch in `crackedui-desktop/docs/progress.md`.

## Entries

### 09:47 · Polish piece 2 (builder)

- **What:** the preview has a frame with a caption bar. Themes, Assets, Cursor and Sounds have designed empty states. Light mode is flatter, and Quick edit uses the shared toolbar. The fresh review found 2 bugs: invisible save messages and a stale hex box after Undo. Both are fixed with a test.
- **Checked by night shift:** 219 tests pass (4 workers), build clean. Quick edit at 1280 light shows the framed preview, with no console errors.

### 10:05 · Sharing approved, the cloud moves (builder)

- You said yes to sharing in the builder's chat. It runs in its own session, "Theme sharing with pictures, cursors, sounds".
- You asked the builder for a cloud change: the cloud waits in its corner on every page and flies into "Describe it". It's in review now.
- Living wallpapers come next. A recorder for real-GPU screen recordings is ready, so you'll get a video, not a log line.

### 09:55 · Change of direction: make it feel alive

You said the work wasn't impressive enough. Last night went into trust and plumbing, which nobody sees, while the preview still showed a still picture and empty dashed dock boxes. Next three modules, in order:
1. Living wallpapers in every preview (sent to the builder).
2. Real-looking app icons in the dock.
3. A theme-switch animation.

### 09:05 · One look across every page (builder)

- **What:** every page now sits in one 1120 px frame with the same left edge and header. The icon tiles are gone, Undo and Redo are icon buttons, and the theme check is a small pill. Settings has two columns. A fresh review found 5 issues: two filled buttons, faint button edges, a fading "Saved", High Contrast gaps and hand-styled buttons. All five are fixed.
- **Checked by night shift:** 218 tests pass (1 skipped), build clean. Settings at 1280 dark and Studio at 1280 light both show the new frame, with no console errors.
- **Next:** sharing themes with pictures (you said yes at about 09:00, pending your confirmation in the builder's chat), then polish piece 2.

### ~08:45 · When something goes wrong (builder)

- **What:** every failure now gets one plain line and a way out. If storage is full or blocked, a card says your changes aren't being saved and offers Copy theme file. A missing picture, cursor or sound is named, with what to do. Developer tools no longer fails silently. A fresh review found 5 issues, and all are fixed.
- **Moved to your list:** sharing a theme with its pictures needs a new file type (a zip with the theme and its files). The builder says that's your call, and I agree, since other apps and future versions would have to read it.
- **Checked by night shift:** 218 tests pass (1 skipped).

### 08:40 · Visual polish review (night shift, read-only)

- **What:** 11 pages at 1280 and 720 px, dark and light, compared with Raycast, Linear and Windows 11 Settings. Report: [polish-review.md](research/polish-review.md). Its view: the colours and copy are already good. What still reads as a first product is inconsistent page frames, a preview with no frame around it, and a flat sidebar.
- **Checked by night shift:** the Settings screenshot at 1280 confirms the narrow left column with an empty right side.
- **Sent to the builder** in two pieces. First: one page frame, header, toolbar, radii and buttons. Later: the preview frame, empty states, light mode and the type scale.
- **Note:** the laptop seems to have slept from about 06:00 to 08:30, so this review and the builder's last module took longer than planned. Keep-awake was renewed at 08:33.

### 05:29 · Accessibility fixes (builder)

- **What:** switches and selected states use system colours in Windows High Contrast. The window title names the page ("Studio · CrackedUI"), and focus moves to the page heading on navigation. Switch names start with their visible label. The trial bar is higher contrast and has a "Stop the countdown" button. Search rows show a 2 px focus line, and switches are 24 px tall. The fresh review found 3 more problems, and all are fixed.
- **Checked by night shift:** 210 tests pass (1 skipped), build clean. `document.title` on #/studio reads "Studio · CrackedUI", with no console errors.
- **Still unchecked:** a real screen reader, real High Contrast themes (only emulated), and 200% zoom.

### 05:14 · Faster start (builder)

- **What:** each page now loads only when it's opened.
- **Checked by night shift:** the main JavaScript file went from 650 kB (198 kB gzipped) to 108 kB (33 kB gzipped), and Vite's size warning is gone.

### 05:15 · Accessibility audit (night shift, read-only)

- **What:** a WCAG 2.2 AA audit of the whole desktop app in both modes. Report: [a11y-audit.md](research/a11y-audit.md). Verdict: FAIL, with three serious findings.
  - Switches vanish in Windows High Contrast.
  - The page title never changes, and nothing announces a page change.
  - Three switch names don't match their visible labels.
- **Checked by night shift:** all three confirmed in the code. No `document.title` anywhere, no forced-colors rules, and the label mismatch is at `customize.tsx:246`, `studio.tsx:120` and `shell-parts.tsx:110`.
- **What passes:** every control has a name, focus rings, dialogs trap and return focus, reduced motion, and body text contrast in both modes.
- **Sent to the builder** as the next module.

### 04:49 · Diagnostics, Save in Quick edit, clearer names (builder)

- **What:** Settings has Copy diagnostics, which holds only states and counts, never theme names, file names, folders or pinned apps (a test checks this). Quick edit got Save to library. Renames: Quick Customize is now Quick edit, the Customize section is Parts, AI assistant is Describe it, and Shortcuts is Desktop shortcuts. The review found 3 problems: silent copy failures, two names for one part, and an old promise in a helper reply. All three are fixed.
- **Skipped on purpose:** the Light / Medium / Heavy weight estimate. The builder said a guess from file counts would look like a measurement while Windows can't run themes yet. Fair call.
- **Checked by night shift:** 196 tests pass (1 skipped), build passes. Quick edit at 720 px shows Save to library, with no console errors.

### 04:31 · Compare versions, keyboard shortcuts (builder)

- **What:** each earlier version of a saved theme has a "Changes" button that says in plain words what differs, for example "Dock position bottom to left". Open loads exactly that version. `?` on any page opens a searchable list of only the shortcuts the app really handles. Two fresh reviews ran, and every confirmed finding is fixed.
- **Checked by night shift:** 191 tests pass (1 skipped), build passes. A headless screenshot of Settings shows the shortcuts dialog open over a dimmed page, with no console errors.
- **Still unchecked:** a real screen reader. A theme with two docks pairs them by order (the app never makes such a theme).

### 04:10 · Review fixes, arrow-key preview, "What's inside" (builder)

- **What:** a manual sidebar choice now wins over later resizes, with a test. The 900 px rule uses `(width < 900px)`. The builder showed that the third finding was already covered by tests. Arrow keys now preview templates and Enter starts the trial. "What's inside" shows on the Dashboard and on library cards.
- **Checked by night shift:** 175 tests pass (1 skipped), build passes, and the new media query is in `App.tsx`. A screenshot at 1280 shows the "What's inside" block and the six mood lines, with no console errors.
- **The builder's fresh review** caught three overstatements in the first draft of "What's inside": it said files were stored in the theme, it counted unused files, and it said where pins came from. All three were corrected so each line says only what the format guarantees. A test now fails if the format gains a field the summary doesn't cover.

### 03:47 · First visit, plain labels, narrow sidebar (builder)

- **What:** a first-visit card on the Dashboard asks what the desktop is for, then starts a trial of a matching template. Skip is allowed and it shows once. Each template has a line describing what its wallpaper shows. Labels changed: "Needs" to "Changes", "Shared styles" to "Colours and fonts", "Sits" to "Shows". Below 900 px the sidebar starts as icons.
- **Checked by night shift:** 168 tests pass (1 skipped), build passes. At 720 px light and 1280 px dark the card and the icon sidebar render with no console errors or sideways scroll.
- **Still unchecked:** the mascot overlaps the hero picture's corner at 720 px (minor, sent to the builder).
- **Fresh review (night shift, 04:00): FAIL, 3 small findings, sent to the builder.**
  - A manual sidebar choice resets when the window crosses 900 px. Confirmed in `App.tsx`.
  - The 900 px rule has a gap at fractional widths under Windows scaling.
  - progress.md claims tests the test file doesn't have.
  - Holding up: no old labels remain, collapsed links have names, and no network calls on the "nothing leaves this computer" path.

### 03:25 · Try a theme for 15 seconds (builder)

- **What:** each template card has a Try button, and Ctrl+K has a "Try …" entry. The template fills the window with a countdown, Keep it and Go back. If nobody chooses, it goes back after 15 seconds. The dashed "Apply to Windows" button became a working "View full size". A fresh review found that a reload during a trial could lose the edited theme, and that keyboard users couldn't hold the timer. Both are fixed.
- **Checked by night shift:** 161 tests pass (1 skipped), build passes. A headless click on Try showed the Arena trial with the bar and both buttons, with no console errors.
- **Still unchecked:** a real screen reader reading the countdown messages.

### 03:11 · Theme format 2 and seven new pages (builder)

- **What:** you approved format 2 in the builder's chat. Taskbar, Launcher, Start, Tray, Windows, Cursor and Sounds now each have a page. A file says "format 2" only when it uses one of them, so older files still open. Start pins are dropped on import, like dock pins. A fresh review found 9 issues, and 8 are fixed with tests.
- **Checked by night shift:** 154 tests pass (1 skipped), `npm run build` passes, and Taskbar, Cursor and Start show no console errors or sideways scroll at 1280 (dark) and 720 (light).
- **Still unchecked:** the Rust copy of the theme check is still format 1 (Rust build blocked). Animated .ani cursors don't move in the preview.

### 03:00 · First-run walkthrough (night shift, read-only)

- **What:** two simulated first-time users walked the desktop app: a nervous student who wants a calm study desktop, and a gamer who already uses Wallpaper Engine. Report: [first-run-walkthrough.md](research/first-run-walkthrough.md).
- **Top findings:**
  - The dashed "Apply to Windows" button reads as broken.
  - Placeholder pages look like working ones.
  - Nothing answers "is it safe?" or "how much RAM does it use?".
  - Template names say nothing about mood.
  - Main pages use jargon.
  - The sidebar doesn't collapse at 720 px.
- **Checked by night shift:** a 720 px light mode screenshot confirms the sidebar and mascot problem, with no console errors. One wrong guess was corrected before passing the findings on: the walker guessed that three built pages were placeholders without opening them.
- **Sent to the builder** after its current module.

## 10:45 · Polish pass 2 briefed
Shimul asked to "polish the app, with love and care". I screenshotted 12 pages at 1280 and 3 at 375 and found 7 visible problems, ranked in docs/research/polish-pass-2.md. The worst ones: the cloud covers controls, Studio is cut off at 375, and the preview dock looks like a wireframe. The builder was busy on format 3, so the brief is queued as its next module. Verification follows when it goes idle.

## 11:05 · Theme icon styles researched
Shimul asked for different icons and design per theme, grounded in real problems. Top complaints: icon packs never cover every app, custom icons reset after updates, forced tinting hides app colours, docks show stale or blank icons. The answer is a per-theme icon style that themes every app with no gaps, never touches Windows icon files, and has a per-app "keep own colours" option. Six directions with references are in docs/research/theme-icons.md. It needs a format change, so it waits on Shimul's yes in the builder's chat.

## 11:55 · Details lab, polish pass 3 queued
Shimul asked for more polish with creativity and detail. Three sessions were editing the desktop app's files, so I built the details as a working demo instead: docs/details-lab/index.html, ten details (change locator, template reveal, undo that names the change, tick redraw, drag-to-scrub numbers, colours that suit the wallpaper, save flight, dock names, a check that gives its measured number, per-template icons). The measured check caught a real problem: white icons on Cloud Nine pink were 2.3:1. They are now deep plum, 4.2 to 6.3:1 on every swatch, and theme-icons.md is updated. Queued as polish pass 3 for the polish session after pass 2.

## 12:00 · Details lab review fixed
A fresh review failed the lab with 20-odd findings. Fixed: undo of a template switch now restores the accent, keyboard slider steps are undoable, Ctrl+Z works on sliders, swatches keep focus and have colour names, the hidden toast leaves the Tab order, dock tiles are focusable with names, nothing animates on keyboard actions, durations are trimmed, a quick double template click is handled, double saves are stopped, side docks fit the preview and push the clock left. Every case re-tested headless at 1440 and 375 with no errors. The fixes were sent to the polish session for pass 3.

## 12:25 · Polish pass 2 verified, living wallpapers briefed
Checked pass 2 myself: screenshots at 375 and 1280 match its claims (Studio fits, cursor drawings, soft dock tiles, balanced Dashboard), and vite build is clean. The tests stand at 320 passed and 1 to 3 failed; the failures are pass 3 tests still being written in change-toast and scrub. The builder is waiting on Shimul's A, B or C look choice, so it got living wallpapers meanwhile: port the prototype scenes, a Motion switch, still under reduced motion, Light effects or a hidden window, under 4 ms a frame.

## 12:35 · Polish pass 3 verified
The polish session built 7 details from the lab into the app (change ring, template spread, change note with Undo, tick redraw, scrubbable numbers, named swatches, save flight, sliding sidebar highlight). My checks: Vitest 331 passed; recorded on the real screen in Quick edit, where the notes read "Switched to Cloud Nine", "Accent colour changed", "Dock moved to the right". The build currently fails tsc in live-wall.test.tsx, from the builder's living-wallpaper work in progress (Array.at with an older lib target). Left out for now: names on dock tiles, the side-dock cap, the ink seal accent and wallpaper sampling.

## 12:55 · Every side: audits, landing fixes, copy pass
Shimul asked for polish from every side. Four audits were started that only read and report: the first run again, speed, copy, and accessibility again. The copy audit is done (docs/research/copy-audit.md, deslop 5/5). The copy is honest and calm. The problems are mixed words for one thing, "module" jargon, a few promises written as facts, and error messages that don't say what to do next. The theme-sharing session is applying it as a copy pass, staying out of files the polish session is touching.
Landing page, fixed by me after screenshots at 1280 and 375: it said "Four to start", but there are six templates. "Riced" (forum slang) is now plain words. Dimmed step text measured 1.8:1, so now only the heading dims (3.3:1, large text) and body text stays full strength. The gap before the closing section is 120 px shorter. No console errors and no sideways scroll.

## 13:20 · Audits in, fixes routed
First-run re-check (research/first-run-walkthrough-2.md). Of the 10 morning issues, 4 are fixed and 6 are improved, with no console errors. What's left: the goal still ends in a preview, the templates sit below the fold, the sidebar has no labels at narrow widths, the trial undoes itself if you look away, and there's a stray "Back to Midnight City" button. Sent to the polish session as pass 5. The leftover developer words went to the copy pass.
Accessibility re-check (research/a11y-audit-2.md). It fails, but on new things: 8 of 11 morning issues are closed. The new failures come from pass 3. In Windows high contrast the five swatches all turn black, and many swatch colours sit under 3:1 against the panel. Two number fields have names that don't match their labels. These go first in pass 5.
Landing: the footer Discord link is now tall enough to tap (24 px). My scan found no missing names, no images without alt text, and no dead links.
Still running: the speed audit.

## 13:30 · Landing fixes reviewed and fixed again
A fresh review failed two of my five landing fixes. The checklist in the first step still faded to about 2.5:1, so it now stays at full strength. The phone cloud could get stuck hidden, so the tuck is now cleared when the window gets wider, when the cloud flies, and when the chat opens. With reduced motion on, it tucks at once with no slide, and Tab can still reach it. Each case was re-run in headless Chrome: widen after a tuck, chat open, fly to the closing section and back, and reduced-motion focus. All passed, with no errors.

## 13:45 · Speed audit in, routed
Measured in headless Chrome on a built bundle (research/performance-audit.md). Sliders hold 60 fps and nothing leaks. The worst problem is that the first switch to each living wallpaper freezes for 0.4 to 0.65 s, and Study OS froze for 6.4 s, because shader compile blocks the page. Startup loses 578 ms to a WebGL probe. Both went to the builder, which is working in that code. Wallpapers serve full 1280 px images to tiny thumbnails (892 KB per dashboard load), and customize.tsx loads on every page. Those went to the theme-sharing session as its next module. Shell re-renders (no memo, whole-store reads) wait for the builder's App.tsx.
Copy pass verified: 18 of 39 rows changed, and the 21 rows in the builder's files are queued for it. My run: tsc clean. The full Vitest run had 337 passing and 4 failing in sidebar and swatches, but both files pass alone (9 of 9), so the failures were timing flakes on a machine running three sessions at once.

## 14:00 · Look A and living wallpapers checked
The builder applied Look A, Cloud blue (Figtree, the mascot's blue on buttons, contrast computed for 18 pairs). My screenshots of Dashboard, Quick edit and Studio, dark and light at 1280 and 375, show no console errors and no sideways scroll. The first shots came out blank only because the dev server takes 2 to 4 s to show anything. Living wallpapers: recorded all six scenes on the real graphics card (scratchpad living-wallpapers.mp4). The new contrast check flags Cloud Nine's dock icons at 2.1:1, which is a true finding for pass 4 or 5. The polish session went idle without logging pass 4, and it holds incoming messages, so pass 5 hasn't started.

## 14:10 · Polish pass 4 and copy round 2 verified
Pass 4 (the dock). A side dock stays clear of the screen's ends. A right-hand dock moves the clock left. The theme check now measures dock icons against the real wallpaper. My check: in Studio, moving the dock right moved the clock left, and the note read "Dock moved to the right, clock to the left", with no console errors. The session reports Vitest 354 passing and a failed fresh review whose 6 findings are fixed. Cloud Nine's own pink accent fails its dock at 2.1:1. Its swatches are deeper now, but changing the template colour is Shimul's call. Pass 5 has started, with the accessibility items first.
Copy round 2: grep finds the developer words gone from the screens, apart from the lines handed to the builder (assistant, dashboard, the taskbar part) and to the polish session (customize).

## 14:30 · Moods built (by me)
Shimul asked for the next module. I built Moods from user research item 6, people wanting to say how the theme should feel. It is a card on Describe it with six buttons: Calmer, Cosier, Bolder, Darker, Lighter and Less busy. Each press nudges the whole theme, counts as one undo step, and the note names it ("Made it calmer"). A press at a limit says so under the buttons. It never adds a part or changes the file format. Text never drops under 4.5:1, and the accent keeps 3:1 on the dock.
Three fresh reviews. The first failed: a mood switched on the Desktop grid and changed the format. The second failed: a press at the limit did nothing silently, and Darker checked the wrong colour. All fixed, and the third passed. Recorded on the real screen (scratchpad moods2.mp4). Watching that video caught one more thing: the limit message stayed after Ctrl+Z. It now clears. Vitest 387 passed, tsc clean.

## 14:35 · Living wallpapers no longer freeze (builder)
The builder fixed the worst speed-audit finding. The shader now builds in the background while the still picture shows, and the graphics check waits for idle time after the first paint. It reports the first switch to Study OS at 476 ms, down from 6714 ms. My checks: the wallpaper tests pass (14 of 14), the new code is in live-wall.tsx and prefs.ts, and the built page preloads the real hashed font file, so nothing loads twice. The type check shows one unused name in welcome.tsx. Another session edited that file 4 minutes earlier, so I'll check it again before calling it a problem. The builder has gone on to its next queued job.

## 14:55 · Look check (builder), next up Screen fit
The builder added a Look check card to the Dashboard. It measures the clock and the dock icons against the real wallpaper, counts fonts, and offers wallpaper accents that stand out on the dock. Each problem has a one-press fix. Cloud Nine's pink dock icons now get "Deepen the accent", which takes them from 2.1:1 to 3.0:1. My checks: tsc and the build are clean, 403 tests pass, and screenshots at 1280 dark and 375 light show no errors and no sideways scroll. The one test failure is in trial.test.tsx, which the polish session edited 4 minutes before my run. At 375 the ticks wrap above their sentences, so I sent that fix back.
Next for the builder is Screen fit, from user research item 9. The preview gets a screen picker (16:9, 16:10, 3:2, ultrawide, at 100 to 150% scaling), and the theme check warns when parts collide at a shape. Lighter images: that session is waiting until progress.md and welcome.tsx have been quiet for 20 minutes, then it measures.
A note on me: my edit to change-words.ts briefly broke the build for about a minute at 14:20 (a line break got into a string). The builder spotted it, and it was fixed before anyone else had to act.

## 15:00 · Polish pass 5 verified
Accessibility first: swatches survive Windows high contrast, swatch edges reach 3:1, the change note is always announced, and Gap and Corners say their visible names. Then 8 of 10 first-run rows. Rows 8 and 10 went to the copy and speed work. The fresh review found the chosen template tile jumping while panels above it resized, and that is fixed. At 375 the tile buttons go icons-only and keep their names. My checks: tsc clean, 429 tests passing, and the Dashboard at 375 shows no errors or sideways scroll. One swatch test fails only in the full suite and passes alone. It's the second time I've seen that, so the polish session is making it wait for its result.

## 15:20 · First load lighter (theme-sharing side session)
Every page now imports the shared preview pieces from preview.tsx instead of customize.tsx. Customize has become its own 6.6 kB file that loads only on its page, and the build no longer warns about it. My check: a build to a temp folder shows the separate customize file and no warnings, and the main bundle is 105 kB (34 kB gzipped). The session will add its own entry, with measured numbers, once progress.md has been quiet for 20 minutes. The builder is busy with Screen fit, and the polish session is fixing the flaky swatch test.

## 15:50 · Screen fit, drag to move, Match the wallpaper, Catppuccin Mocha (builder)
Four modules landed while I checked other work. Screen fit lets you preview on 16:10, 3:2 and ultrawide screens at 100 to 150% scaling, with a fix for any part that collides. Drag to move: press the clock, a widget or the dock in the preview and drag it, and it pins to the nearest corner. Match the wallpaper: a new picture brings its own accent in the same undo step. Catppuccin Mocha is the 7th template, with its own painted night lake, a living scene and a Coding answer on the first visit. My checks: tsc clean and 448 tests passing. The Dashboard shows Mocha. On Quick edit at 21:9 and 150% the line reads "Everything fits on a 21:9 ultrawide at 150%, 2293 × 960" and the preview takes the wide shape. No console errors.
Sent back: Mocha's licence credit sits in its tile description, so it moves to the credits, and a guard for a broken scaling value. Next for the builder: the launcher runs actions and finds settings, not only pages (feature-demand item 9). Next for polish: pass 6, ordering and calming the Dashboard and Quick edit now that they hold so much. Dock magnification is the next most wanted, but it needs a theme format change, so it went to Waiting on Shimul.

## 16:00 · Lighter images and first load (theme-sharing side session)
A cold visit to the Dashboard now downloads 568 KB, down from 913 KB, because the template tiles use six 480 px WebP copies instead of full pictures. The session compared them with the old ones and says they look the same (SSIM 0.96 or higher). First-load JS is 205 KB gzipped, still short of the 170 KB goal; the rest of that work is in App.tsx, which goes to the builder after the launcher. My check: progress.md is intact with all entries, and the small copies exist for every template. My build to a temp folder turned up two heavy files: the draft Sakura Line picture (3.2 MB) ships with every build because it sits in public/, and Mocha's picture is 615 KB. Both were sent to their owners.

## 16:35 · Polish pass 6, density and order
The Dashboard and Quick edit had grown long. The polish session wrote its plan first, then cut the Dashboard at 375 from 3,700 to 2,464 px tall and at 1280 from 2,191 to 1,838 px. Look check is one line when there's nothing to fix, This computer is a line at the foot, and What works today moved to How to use. Every control is still reachable. Quick edit got one label size and one row rhythm. The fresh review failed first, and all 5 findings were fixed. My checks: tsc clean, and my own Dashboard shots at 1280 light and 375 dark show no errors and no sideways scroll. At 375 "Catppuccin Mocha" breaks mid-word on the first-visit tiles, so I sent that back.

## 17:10 · Paused, then back on. Ctrl K launcher, Layouts, Edge shell
Shimul paused the night shift for a while and then said go. During the pause the builder shipped the Ctrl K launcher (pages, actions, moods and settings in one search, with the built-in helper for anything else), a Layouts page, and support for theme sharing's Edge shell (a frame around the screen and a side rail). My checks: Ctrl K at 1280 dark and 375 light, where "calm" offers "Make it calmer", the search box is announced as a combobox with a listbox, and there are no console errors. tsc is clean and 570 tests pass. The Sakura Line draft pictures are out of public/, and no build ships them now.
Next for the builder: first-load JS under 170 KB, with lazy loading in App.tsx. The polish session resumes its template-name and loading-bar fixes. Theme sharing asks Shimul whether to build a Rosé Pine Dunes template.

## 17:25 · Template names and the loading bar (polish)
Shimul told me to send the polish session its go. Template names now wrap instead of being cut off with "…", and a template left alone on the last row is centred at the same width as the others. Look check shows a thin pulsing bar only during its first read, and screen readers skip it. The fresh review passed. My checks: 573 tests pass, tsc is clean, and on the Dashboard at 1280 Study OS is centred under the grid, with no errors. Quick edit at 375 light shows no errors. One gap: the first-visit grid, the first thing a new user sees, still leaves Study OS at the left, so the same rule is going there next.

## 17:30 · Smaller first load (builder)
Ctrl K, the first-visit welcome card and the living wallpaper now load only when needed. If Ctrl K is pressed before its code arrives, the search box still opens on the first press with the typed letters kept. The fresh review found 3 bugs, all fixed: keys reaching the page behind, a one-frame gap, and a failed download breaking the Dashboard. My check: in a build, those three are separate files, and index.html loads 206 KB of gzipped scripts by my count. The 170 KB goal isn't met. What's left is mostly React, the router and zod, and a lighter zod changes how theme files are checked, so that waits. Next for the builder: one status chip in place of the repeated "comes with the desktop app" line, then a designed empty Themes page.
Follow-up, 17:35: the first-visit grid now centres Study OS too, from a shared rule in lone-tile.ts, and its pictures line up at the top even when a name takes two lines. My Dashboard shot at 1280 confirms it. The first shot came out blank only because the dev server took a few seconds to load, and a second one after 6 seconds was complete.

## 18:00 · Status chip and the Themes page (builder)
The repeated line saying Apply to Windows comes with the desktop app is now one "Preview only" chip in each page header. The empty Themes page is designed: a preview of the current theme marked "Not saved yet", what saving keeps (ten earlier versions), one Save button, importing a file, and a link to pick a template. My checks: shots at 1280 dark and 375 light with no errors and no sideways scroll, 574 tests passing, tsc clean.
Next for the builder: "Look before you keep", from user research problem 4 (is this file safe?). Opening a theme file will first show what it carries and which checks it passed, and nothing is kept until you press Keep. The checks already run behind the scenes; this makes them visible.

## 21:50 · Faster Dashboard start (me)
Shimul asked me to build what was left. The biggest item was the Dashboard's start-up stall. Profiling showed two things on the main thread each start. The Dark/Light switch built its glass lens on a GPU canvas and then waited for the GPU to hand it back. The "is this computer drawing in software?" check opened WebGL every time. The lens is now drawn on a CPU canvas once per run. The graphics answer is kept for a week, but only a real one: a failed check, or a clock set back, means it checks again on the next start. If the lens can't be drawn, the switch shows plain frosted glass instead of breaking the page. My first version did break the page inside one test's fake canvas; the fix above covers that.
My checks: 621 tests pass and tsc is clean. Two new tests cover the switch building its lens once and the week-long graphics answer. Blocking time on the built app, from a headless Chrome start with an existing profile, dropped from 536 ms to 311 and 365 ms (two sets of 5 runs). Dark and light shots show the lens in place. A fresh review asked for the two cache fixes above, and both are in.
Not fixed: a brand-new profile still pays one GPU start-up, now in the living wallpaper, which needs WebGL anyway. Headless Chrome draws in software, so these numbers say little about a real graphics card. progress.md had been edited minutes earlier by another session, so this entry lives here only for now.

## 22:00 · Look before you keep, control polish (builder) and Parts rhythm (polish, pass 7)
Builder: a theme file now opens in a review sheet that lists what it carries and which checks it passed, and nothing is kept until you press Keep. Pictures are checked against the size limits before they are read. All sliders now share one component with a filled track and a value pill, and each drag is one undo step. The segmented controls have a sliding thumb. One finding in bundle.ts went to the theme-sharing session, since that file is theirs.
Polish: the 13 Parts pages now have Quick edit's spacing. The settings column is the same width everywhere, so the preview stops changing size between pages. On a phone the preview comes first and the settings follow.
My checks: 621 tests pass and tsc is clean. Quick edit shots at 1280 dark and 375 light, Taskbar at 375 and Dock at 1280 light all load with no error page and no sideways scroll. The Dock shot shows the filled slider and the Position thumb. The two dock-fit failures polish reported came from my switch change and were already fixed.
Next for the builder: bigger preview layouts, then the phone bottom bar. Next for polish: a look pass on the new review sheet and sliders.

## 22:15 · Review sheet and slider look pass (polish, pass 8)
The slider's number bubble and the file names in the review sheet go from 11 to 12 px, the app's smallest text size. The "wasn't kept" title now matches a good file's title at 22 px. Two new tests fail if either change is undone, and the fresh review found nothing to fix.
My checks: 638 of 640 tests pass in a full run with tsc clean. The one failure is the builder's phone-bar drawer test: its file was written 3 minutes earlier, and it passes alone. The High Contrast dark shot at 375 shows the slider, focus rings and segmented thumbs clearly.
Polish also found two things for the builder. A broken theme file shows the checker's raw words (for example "metadata.name: Too big", or a JSON column number) instead of plain words. A name over 40 characters rejects the whole file. Separately, wherever a settings row wraps, the slider bubble covers the hint below it. Both went to the builder; bundle.ts belongs to the theme-sharing session, so that part goes through them.

## 22:20 · Bigger previews and the phone bar (builder)
The preview now grows with the window on Studio, Quick edit, every part page and the rest. At 1920 × 1080 it is 1116 px wide, up from about 700. Under 640 px a bottom bar shows Dashboard, Quick edit, Studio, Themes and Menu, and Menu opens the full sidebar as a drawer. Notched phones' bottom safe area waits for the phone app, since it changes index.html's viewport.
My checks: 639 tests pass and tsc is clean. At 375 light the bar sits at the bottom with Quick edit marked, and Menu opens a modal dialog with focus inside. At 1920 the preview is big, but it leaves a 140 px empty strip before the settings column (preview ends at 1388 px, settings start at 1528). That went back to the builder, along with the status line cut off at 375 ("The Midnight City te…").
Next for the builder: that gap, then the two items from polish pass 8 (plain words for a broken file, and the slider bubble covering the hint).

## 22:50 · Gap, name wrap, plain words, slider pill (builder)
The empty strip at 1920 is gone. The preview and settings now sit 20 to 24 px apart, and on very wide screens the spare room goes to the outer edges. The theme name above the preview wraps on a phone instead of being cut off. A broken theme file now gets a plain sentence that ends "Nothing in it was run." A name over 40 characters is shortened with a note, so the file still comes in. Theme sharing switched bundle.ts to the same words. On a wrapped settings row, the slider's value pill sits beside the slider instead of over the hint.
My checks: 658 tests pass and tsc is clean. Measured gaps: Quick edit at 1920 is 24 px, Studio at 2560 is 20 px and centred, and neither scrolls sideways. At 375 light the name reads on two lines with nothing cut. My first measurement came back empty only because the dev server was still reloading after the builder's edits; a retry with a wait was complete.
Next for the builder: the next item on its own open list in progress.md.

## 23:00 · Themes and Settings look pass (polish, pass 9), and the gap goes to the settings
Polish: saved theme cards no longer stretch to the tallest card in their row, so opening one card's details leaves no empty boxes beside it. Small labels on Themes go to 12 px, and the version buttons and licence links are now at least 24 px tall. Every Built with entry in Settings sits between divider lines, spaced like the shortcut list.
Builder: centring the layout had pushed the preview 58 px right of the page title, so the spare width now goes to the settings column. The preview lines up with the title at every size, and the settings column shows three template cards per row at 1920.
My checks: 658 tests pass and tsc is clean. Settings at 1280 light has no text under 12 px in the main area. Themes at 375 dark has none either, apart from the clock inside the small desktop preview, which is drawn to scale. My earlier 2560 shot already showed the preview starting at the title's left edge.
Next for polish: a look pass on Dashboard, How to use, Files and Community. The sidebar labels at 9 to 11 px went to the builder, since App.tsx is theirs.

## 23:10 · Dashboard, How to use, Files and Community look pass (polish, pass 10)
Small labels on How to use, the Community pages and Files go to 12 px. On a phone the How to use cards now line up with the page title. The review found that the Undo button after a delete was about 20 px tall, even though focus lands on it. The same Undo on Themes and Settings had been missed in pass 9. All three are now 24 px tall, with a test that really deletes and undoes. The Dashboard needed nothing.
My checks: 663 tests pass and tsc is clean. How to use at 375 dark shows the cards at the title's left edge with no text under 12 px, and Files at 1280 light has none either. No sideways scroll on either.
Next for polish: Describe it, Widgets, Developer tools and the Studio inspector.

## 23:20 · Template switch no longer waits for the living wallpaper (builder)
I had measured the switch as already fast, but the builder found a real cost my script missed. The living wallpaper's WebGL setup ran before the click's first frame. Now the still picture shows straight away and the moving scene starts 600 ms later, after the colour spread, then fades in as before. On a build, the median from click to first frame went from 134 to 95 ms, and repeat switches from 97 to 50 ms.
My checks: 663 tests pass and tsc is clean. In Quick edit I switched from Midnight City to Arena and counted visible canvases: none at 200 and 900 ms, one again at 1.8 s.
Still open: the Catppuccin Mocha scene blocks for 0.5 to 1 s when it starts in headless Chrome. It now lands after the switch has painted, but only a real graphics card can say how bad it is. The sidebar label sizes are still on the builder's list.

## 23:40 · Describe it, Widgets, Developer tools and the Studio settings (polish, pass 11)
The last 11 px labels on Developer tools and Studio go to 12 px. The gap between preview and settings is now 24 px on Studio, Describe it and Widgets, the same as Quick edit. The phrase box loses the app's only half-pixel text size. In High Contrast the picked widget kind used to look the same as the others; now it gets a system outline.
My checks: 672 tests pass and tsc is clean. Describe it, Widgets and Developer tools at 1280 dark have no text under 12 px, no sideways scroll, and a 24 px gap where there is a preview. prefs.ts changed at 23:24, outside my graphics-check code, which is intact and still tested. I've asked the builder whether the change was theirs.
Next for polish: everything that opens on top of a page. That starts with Ctrl K search and the cloud assistant's chat, then View full size with its 15-second trial, and ends with the change notes and the storage alert.

## 23:55 · Sidebar text at 12 px, and the app window gets a security policy (builder)
Every label in the sidebar is now at least 12 px, and the list came out 3 px shorter, not taller. A test fails if a smaller size comes back. The app window now has a content security policy. Scripts, styles, fonts and sounds may come only from the app itself, and nothing may load frames, workers or plug-ins. Fetches may go out over https, which widget links need. Along the way the builder caught a bug the first policy would have caused: exports would have quietly dropped the user's own pictures. A separate security review found the same bug, plus four smaller points, all fixed. Widget files with a problem now name the wrong part in plain words.
My checks: 673 tests pass and tsc is clean. I read the policy myself. index.html has one inline script, which paints the right theme before the app loads, and the policy allows only the app's own scripts. Tauri's documentation says it adds hashes for its own inline scripts at build time (v2.tauri.app/security/csp), so that script still runs in the app window.
Not checked: the policy in the real app window, since desktop builds are blocked on this computer. When they work again, the first thing to open is the app with this policy, checking for blocked items.

## 01:00 · A start-up idea tried and dropped (builder)
The builder tried telling the browser to skip drawing the template tiles below the fold until they are needed. Chrome skipped only 1 of the 7 tiles, layout passes went from 7 to 15, and no time was saved, so the change was undone and the result written into progress.md so nobody tries it again. The previews don't load fonts of their own either, so that part of the old note was wrong.
Start-up can't be measured right now. The same build gave 1.8 to 4.7 s of blocking, against about 0.5 s earlier tonight, and one run failed because the computer had run out of process slots. Too many sessions are running full test suites and headless browsers at once. I've asked both to run full suites only before reporting, and to leave timing work for a quiet machine.

## 01:15 · Sliders get a 24 px touch target (builder)
An accessibility audit had found the sliders were only 16 to 20 px tall, under the 24 px minimum for something you tap or drag. They are now 24 px, and the track and thumb look the same. A test fails if the height goes back down. The builder also corrected two progress notes that were out of date, and filed my security-policy note under its entry.
My checks: the slider tests pass (15 of 15) and tsc is clean. The Dock page slider measures 24 px. I didn't run the full suite: the builder's run had 10 failures that each took one to five minutes and all passed alone, which is the overload again.

## 01:30 · The builder's list is empty for now
The builder checked every open list (the first-run walkthrough, both accessibility audits and progress.md) and stopped, because everything left needs something we don't have tonight. The polish session is still on pass 12, the things that open on top of a page.
What's left, by what it waits for:
- A quiet computer, for timing: Dashboard start-up, walkthrough row 10, and how long the Catppuccin Mocha scene takes to start.
- The real app window, which can't be built here while Smart App Control blocks it: the security policy in use, the cost of drawing frames on a real graphics card, and real screen readers.
- Shimul's decision, or a change to the theme file format: dock magnification, layouts inside themes, the Cloud Nine accent, a Rosé Pine Dunes template and a per-theme icon style.

## 11:40 · Overlays look pass (polish, pass 12), and a clickable preview starts
Text in Ctrl K search, the cloud chat, the trial countdown and the sidebar hover card now uses whole sizes of 12 px and up. In High Contrast the picked search result gets an outline. The change note used to cover the storage warning; now it sits above it, even while fading out. The review sheet was the only confirm step, and it passed: Start over and removing a theme use Undo instead of a dialog.
My checks: 70 tests pass across pass 12's files. Ctrl K opened with focus in its search box and no text under 12 px. tsc failed on screen-fit-card.tsx, a file saved a minute before my run, so it is most likely the builder's unfinished work. I asked the builder to clear it before reporting.
Shimul asked polish directly to make the full-size preview clickable like a real desktop: Start, the tray, dock icons and the launcher key each open their panel. Polish builds it in its own trial view. The four markers it needs in shell-draw.tsx wait for that file to go quiet or for the builder to add them.

## 11:55 · Taskbar choices, from Shimul (builder)
The builder added the click markers polish needed for the clickable preview, plus a marker on the storage warning, and fixed its own unfinished type error. tsc is clean again. Shimul asked the builder directly for two taskbar features: dragging the taskbar to the top or bottom, and a list on the Taskbar page for picking what it shows and in what order. That needs one optional field, `items`, on the taskbar part. It joins format 4, which Shimul agreed on 8 Dec and which hasn't been released yet, and a file without the field looks the same as before. I checked docs/format-v4-proposal.md, which records both the agreement and the new field.

## 12:15 · The full-size preview can be clicked (polish, for Shimul)
In View full size and the 15-second trial, the drawn desktop now responds. Start opens the Start panel, the tray opens Quick settings, a dock icon or the apps group opens a window with a working close button, and the theme's launcher key opens the launcher. Escape closes the panel first and then the view, and focus goes back to what opened it. The countdown waits while anything is open.
My checks: 24 tests pass across the new and changed files, and tsc is clean. On Midnight City, Dock icon 1 opened a window and Close window appeared. On Catppuccin Mocha, Start reported itself open, Escape closed it and focus came back to Start. One gap went back to polish: the dock icons don't say that their window is open, the way Start does.
For the builder, when shell-draw.tsx is free: a marker on the window's close button, and the Start panel's placeholders, which vanish in High Contrast (older than this change).
Follow-up, 12:30: the dock icons and the apps group now say whether their window is open, and only the one that opened it says yes. 20 tests pass. One test elsewhere, in compare.test.tsx, now fails with an error in compare.ts. It comes from the builder's unfinished taskbar work, so I sent it to the builder to fix before they report.

## 12:35 · Taskbar choices done (builder, for Shimul)
On the Taskbar page and in Studio, the taskbar can be dragged to the top or bottom of the preview. "What's on the taskbar" picks the start button, apps, quick settings, search and clock, and sets their order by dragging a handle or with the arrows. A second list, "Quick settings icons on the taskbar", picks which of ten icons show and in what order. The Quick settings page's list now drags the same way. The compare test failure is fixed, the window's close button has its marker, and the Start panel's placeholders show in High Contrast.
My checks: 27 tests pass across the changed files and tsc is clean. On the Taskbar page I turned the taskbar on and dragged it from the bottom of the preview to the top. Position switched to Top and the caption read "taskbar at the top". Unticking Clock took it off the drawn taskbar, and the change note read "Clock taken off the taskbar" with Undo.

## 12:55 · Studio: click a part to edit it, and snapping (builder)
In the Studio, clicking any part of the drawn desktop opens its settings, now including the taskbar, widgets, desktop shortcuts and the edge shell. The arrow keys move it straight away, one undo step per press. The clock and widgets snap to the screen's centre, to each other, to the dock and to the taskbar when they come within 12 px, with guide lines. Holding Alt places them freely, and Escape cancels a drag.
My checks: 32 Studio and drag tests pass and tsc is clean. Clicking the clock opened its settings with focus on the canvas, and one Left arrow moved it with a "Clock moved" note. Dropped 5 px right of centre, it landed exactly on centre. My script didn't find the guide lines, but it was guessing at how they are marked up, so that part rests on the builder's tests.

## 13:20 · Studio right-click menu (builder)
In the Studio, right-clicking the clock, a widget, the dock or the taskbar opens a short menu. It can centre a part across the screen, duplicate or remove a widget, or move the dock or taskbar to another edge, and each choice is one named undo step. Shift+F10, the menu key and Ctrl+click on a Mac open it too. No change to the theme file format.
My checks: 25 menu and Studio tests pass and tsc is clean. Right-clicking the clock offered "Centre across the screen" with focus in the menu. Picking it put the clock exactly on centre, closed the menu and showed "Centred the clock". With the dock selected, Shift+F10 offered "Move to the left" and "Move to the right", and picking left moved the dock there.

## 13:50 · Mac mode and key names (builder)
The Dashboard asks "Which computer is this for?" and shows the theme drawn both ways. After a pick it folds to a Windows/Mac switch, and the choice stays on this computer, not in the theme. On a Mac the preview draws Apple's menu bar with CrackedUI's bar under it, a Mac-style Dock and the three coloured window buttons. Pages for Mac-less parts such as the Start panel say "Windows only" and explain why. No change to the theme file format.
My checks: 13 tests for the picker and key names pass and tsc is clean. On a fresh start the Dashboard asked the question, picking Mac folded it to the switch with "Drawn as on a Mac" and saved crackedui.computer=mac, and the Midnight City preview showed Apple's menu bar. The Start panel page then said "Windows only. A Mac has no Start menu", with no errors on screen.
Waits for Shimul: whether to add "macos" to the platforms a theme file can list. That is a format change.

## 14:30 · Every page speaks to Mac users (builder)
With Mac picked, How to use, Cursor, Sounds, Typography and Desktop use Mac words, and the font menus name San Francisco. The Desktop page tells a Mac user how to hide the Mac's own desktop items. Pages for parts a Mac doesn't have say "Windows only". No change to the theme file format.
My checks: 77 tests in the six newest test files pass and tsc is clean. With Mac picked I read the five pages in Chrome at 1280 px, and none of them scrolled sideways. The Windows words still showing are correct ones. "Taskbar" is CrackedUI's own bar, which a Mac shows too. "Hold Alt" follows the keyboard of the computer in use, and that's Windows here, so a real Mac reads "Option". The Desktop page's settings path matches Apple's Desktop & Dock help page (mchlp1119) and two independent guides, seen 9 Dec 2026.
Left open: which keys the shortcut hotkey uses on a Mac. Waits for Shimul's yes in the builder's chat: adding "macos" to the theme format.

## 15:05 · Mac screens in the preview (builder)
Screen fit now offers the 13-inch MacBook Air, 14-inch MacBook Pro, 24-inch iMac and 27-inch Studio Display, each drawn at Retina 2×. With Mac picked, the Macs come first in the Screen menu. Picking a computer never swaps the chosen screen on its own. No change to the theme file format.
My checks: 18 screen-fit tests pass and tsc is clean. I read Apple's four spec pages on 9 Dec 2026. The Air lists 2560 × 1664, the MacBook Pro 3024 × 1964, the iMac 4480 × 2520 and the Studio Display 5120 × 2880, and the code uses exactly those.
Left open: a 200% scale saved from "Your screen" still carries over when someone switches to a 16:9 screen. That was already true before this module.

## 15:25 · Leaving Your screen resets its scaling (builder)
Going from Your screen to another screen, a scaling that only Your screen offers, such as 200%, now drops back to 150%. Scalings every screen offers stay as they were, and so does a scale someone picks on purpose.
My checks: 24 screen-fit tests pass and tsc is clean. I read the fix: it's three lines in the screen picker. Mac screens always draw at 2×, whatever scale is saved, so moving from Your screen to a Mac screen still shows Retina. Headless Chrome reports a 1× screen, so the 200% case can't come up there, and the test is the proof.

## 15:45 · Dock drop zones stay off the Mac menu bar (builder)
On a Mac preview, dragging the dock left or right showed its dashed landing zone on top of Apple's menu bar. The zone now starts 8 px under the desktop area. On Windows that area starts at the top, so nothing moves there.
My checks: 40 tests in the computer and drag files pass and tsc is clean. In the code, the side zone's top is the desktop area's offset plus 8 px, and the bottom zone is unchanged. One of the builder's full runs had 6 unrelated tests time out at about 16 s each while the machine was busy, and the next two full runs passed, so that was load and not a bug.

## 16:10 · Premium buttons and Windows/Mac switch (polish)
Shimul asked for buttons and a Windows/Mac switch that feel new and satisfying. The switch is now a recessed track with a raised pill that slides on a soft spring in 300 ms and gives slightly when pressed. Its labels fade between colours and keep one weight, so the pill no longer jumps. Keyboard focus rings the whole track, not one option. Every button now has the same 8 px corners, a small press-down at 120 ms and a calm 150 ms hover that only runs with a mouse. Main buttons get a lit top edge and a soft glow.
My checks: tsc is clean, 12 switch tests pass, and no rule uses "transition: all". The pill moved 94 px when I clicked Windows, with its settings at 300 ms on the spring. With reduce motion on, every transition drops to 0 ms. I looked at the polish session's after shots at 1280 px in dark and light, and its fresh reviewer's 3 findings are fixed. Headless Chrome skips frames, so I couldn't trace the curve frame by frame, and judging the feel needs a real screen.

## 16:40 · "macos" joins the theme format, and a "Made for a Mac too" checkbox (builder)
Shimul typed "Yes, add macos" in the builder's chat. Theme files may now list "macos" next to "windows". A file that does becomes theme format 5, so an older CrackedUI says it was made for a newer version instead of failing. Files that list only Windows keep their format. On the Themes page, the working theme has a "Made for a Mac too" checkbox that undoes in one step, and saved cards say "Made for Windows" or "Made for Windows and Mac". The decision note is docs/format-v5-proposal.md.
My checks: 124 schema tests pass, with the Rust comparison skipped because it can't build here. The 12 Themes page tests pass, including one that ticks the box, sees "Made for Windows and Mac" and undoes it in one step. tsc is clean. The new files are valid/windows-and-mac (format 5), invalid/macos-needs-format-5 and invalid/macos-on-format-1. The checkbox only shows once the library holds a theme, and my fresh test browser had none, so I didn't click it myself.
Old debt, not new: the Rust checker still accepts only format 1, so it already refused the format 2, 3 and 4 example files. It will need catching up to format 5 before the native app can check themes, and that needs a PC where cargo builds.

## 17:05 · Soft click sounds (builder)
Shimul asked for "something like asmr" and picked soft app clicks. The app now makes four small sounds in code, with no audio files: a press for buttons, a tick for options, tabs and lists, and a rising or falling note pair when a switch or checkbox turns on or off. Settings has a "Click sounds" On/Off card, on by default and saved on this computer.
My checks: 4 sound tests pass and tsc is clean. In the code, no sound can go above gain 0.05, about −26 dB, and each lasts a fraction of a second. The audio engine only starts after the first real click, and a click made by a script stays silent. A switch only sounds when its state really changes. I couldn't hear anything: headless Chrome has no speakers, so how it sounds is Shimul's call.

## 17:30 · Windows/Mac switch, second pass (polish)
Shimul asked for a pill that stands out more and a slide that's "smooth but not fast". In dark mode the picked pill is now clearly lighter, sitting on a darker, recessed track. In light mode it's a crisp white pill. The slide takes 520 ms on a soft spring that overshoots by 3.5% and eases back. The pill stretches 6% from its middle as it sets off, and the picked label lights up as the pill arrives. A second click mid-slide turns it around from where it is.
My checks: 3 switch feel tests pass and tsc is clean. I read the curve, a 40-step damped spring, and its fallback for older browsers. I looked at the 8-frame strip from 0 to 425 ms and the stills in dark and light. With reduce motion on, the app's global rule drops every transition to 0 ms. How the motion feels still needs Shimul's hand on a real screen.

## 17:50 · Power use line on the Dashboard (builder)
This goes after pain point 5 in the research: tools that slow the PC or drain the battery. The Dashboard now says roughly how much power the theme uses. A moving wallpaper with glass over it counts as heavier, widgets as some, and everything else as light. The line names the reasons and says it's an estimate. "Hold the wallpaper still" stops the motion and "Let it move again" brings it back.
My checks: 4 tests pass and tsc is clean. On Midnight City at 1280 px the line read "Heavier. Likely to use more battery." I clicked "Hold the wallpaper still" with real mouse events. It saved live-wallpaper=off, changed the line to "Light. Nothing moves on its own." and offered "Let it move again", and the page didn't scroll sideways. It makes no claim in watts or hours, only an estimate from what the theme does.

## 18:10 · Look check spots parts with an odd accent colour (builder)
This covers pain point 12 in the research, a desktop that looks mismatched. Look check now flags a part whose own accent colour is far from every colour in the theme: more than 30° of hue from each tinted palette colour, with greys skipped. One fix sets the flagged parts back to the theme's accent in one undo step. If there's nothing to link to, it says to pick the colour in Studio. All six templates pass, Catppuccin's multi-colour widgets included.
My checks: 34 tests in the look check and trial files pass, and tsc is clean. The trial test that failed in the builder's full run passed when run alone, so that was load. I read the rule: hue distance wraps around the colour wheel, and anything below 12% saturation counts as grey. The builder clicked the fix on a red dock in Chrome. I checked the rule and its tests, not the click.

## 18:35 · A living wallpaper comes back after sleep (builder)
This covers pain point 10 in the research, a moving wallpaper that dies after sleep or a graphics driver reset. When the graphics card drops the scene, the still picture shows at once, and the scene restarts on a fresh canvas a second later, after the window is visible again. More than three drops within a minute leave it still, so a broken driver can't loop forever, while an app left open for weeks keeps recovering.
My checks: 18 live wallpaper tests pass and tsc is clean. In Chrome at 1280 px I dropped the real graphics context four times, three seconds apart. The first three came back on a new canvas and showed, the fourth stayed still, and nothing broke on screen. Left as is: switching themes A to B to A within a second can restart the scene once more than it needs to.

## 19:45 · First-run walkthrough 3 (builder)
After tonight's changes, the builder went through the app as a new user four times: 1280 and 1024 px, dark and light. It covered the Mac picker both ways, click sounds on and off, Power use, the accent check, a keyboard-only pass and a pass with reduce motion on. There were no console errors and no sideways scroll anywhere. The write-up is docs/research/first-run-walkthrough-3.md.
Two fixes: Catppuccin's weather widget covered its "My themes" shortcut, and Screen fit now checks desktop shortcuts too and says which one to drag. The trial bar is wider now, so the theme name and countdown fit on one line.
My checks: 41 tests in the screen fit, trial and desktop drawing files pass, tsc is clean, and the write-up scores 5/5. I tried the landing site's template sync, and it refused Catppuccin and wrote nothing: the sync only reads format 1, and Catppuccin has been format 3 since it was added, so the landing site never had it. Teaching the sync format 3 is open work.
Waits for Shimul: the "Which computer" question and the first-theme quiz sit stacked on the Dashboard, and one has to come first.

## 20:15 · Catppuccin reaches the landing page (builder)
The landing site's template sync now checks each theme with the app's own checker, so it accepts formats 1 to 5. It writes nothing unless every file passes. Catppuccin Mocha is now the seventh template on the landing page, with its own preview of a coding desk after dark. The page says "Seven to start, all free." The old templates.js is backed up in Documents/crackedui-backup.
My checks: templates.js now holds all seven templates. On the landing page at 1280 and 375 px I clicked Catppuccin with real mouse events. Its wallpaper loaded, the preview showed the purple accent, the tiled terminal, notes and music windows and the stats chips, and its tile spans the full row. Neither size scrolled sideways. The web repo has no tests, so the proof is the sync, the build and these screenshots.
Left as is: the prototype app (app.js) still lists six wallpapers. assets/ holds two same-size study pictures, and only one of them is used.

## 20:50 · Landing previews make room for widgets, and the trial pauses when hidden (builder)
In the landing page previews, windows now shrink into the space a widget leaves, so the clock, chips and music card no longer print over them. Study OS's clock used to cover 98% of its columns. The 15-second theme trial in the app now pauses while the window is hidden and says so. The builder also re-checked walkthrough 2's leftovers: six were already fixed, one is fixed now, one needs the native app and one only happens on the dev server.
My checks: 13 trial tests pass, including the new one for the hidden window, and tsc is clean. On the landing page at 1280 px I clicked Study OS, and the big clock sat above its three windows with nothing covered. Its own tile and the Arena and Catppuccin tiles also had their chips clear of the windows. Not checked: the pause inside the real app window, which waits for the native build.
Both sessions are now idle, waiting on Shimul.
