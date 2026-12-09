# CrackedUI desktop UI: accessibility audit (WCAG 2.2 AA)

Date: 2026-12-08. Scope: `C:\Users\user\Documents\crackedui-desktop` (React + TS + Tailwind), served at http://localhost:1420. No project file was edited.
Result: **FAIL.** Three A/AA failures and several smaller issues. The base is strong: names, landmarks, headings, dialogs, live regions and reduced motion are all in good shape.

## How it was tested

- Automated DOM pass (headless Chrome over CDP, own script) on 19 routes x dark and light at 1280x800, plus dashboard, customize, themes and studio at 800 and 375 px wide. It checked accessible names, `alt`, headings, landmarks, duplicate ids, target size, and contrast from computed styles.
- Contrast was composited over the real panel colours. Image backgrounds are not modelled, so the pass also ran with a black and a white wallpaper behind the blurred veil.
- Real key presses sent over CDP with focus emulation on: Tab order and focus ring on dashboard, studio, customize and settings (70-90 stops each), Ctrl+K, `?`, Escape, and the 15 s trial from the welcome card. Live-region changes were counted with a MutationObserver. Forced-colors was emulated for one page.
- Code read: `App.tsx`, `palette.tsx`, `shortcuts.tsx`, `trial.tsx`, `welcome.tsx`, `assistant.tsx`, `glass-switch.tsx`, `App.css`, and grep over the rest.
- Another session was editing `src/` while this ran (`App.tsx` gained lazy routes mid-audit), so line numbers may drift.
- Scripts and screenshots: `C:\Users\user\AppData\Local\Temp\claude\s\184600503655\scratchpad\a11y\` (`audit.js`, `out-*.txt`) and `...\scratchpad\kb.mjs`.

## Findings, ranked by impact

### 1. Serious: switches vanish in Windows High Contrast (forced colors)
- WCAG 1.4.11 Non-text Contrast (AA), 1.4.1 Use of Color (A). Where: `customize.tsx:125-128` (`Switch`), used on customize, studio, taskbar, launcher, start, tray, windows, widgets, dock pages.
- What fails: with `forced-colors: active`, the checkbox is `appearance-none` and its thumb is a `before:` pseudo-element drawn with a background colour. The browser drops that background, so the switch shows as an empty pill and on and off look the same (screenshot `a11y/fc-customize.jpg`). `grep forced-colors src` finds no rules anywhere, and this is a Windows-first app.
- Fix: add `@media (forced-colors: active)` rules. Use `forced-color-adjust: none` on the switch with `Highlight` / `ButtonText` / `Canvas` system colours (thumb `ButtonText`, checked track `Highlight`), or draw the thumb with `border` instead of `background`. Re-check the radio-style `Segmented` control, which shows selection only through bold weight.

### 2. Serious: pages have no title and no route-change announcement
- WCAG 2.4.2 Page Titled (A), 4.1.3 Status Messages (AA). Where: `index.html:6` (`<title>CrackedUI</title>`), `App.tsx` Shell (no `document.title`, no focus move).
- What fails: `document.title` is "CrackedUI" on every route, measured on all 19. Picking a module in the sidebar leaves focus on the sidebar link and nothing is announced, so a screen reader user does not hear that the page changed. `grep` finds no `document.title` and no `focus()` on navigation in `App.tsx` or `pages.tsx`. Not confirmed with a real screen reader.
- Fix: in `Shell`, use `useLocation()` to set `document.title = \`${module.name} · CrackedUI\``. After navigation, move focus to the page `h1` (`tabIndex={-1}`), or add a `role="status"` region saying "Studio". Skip the first load.

### 3. Serious: three switches have an accessible name that does not contain the visible label
- WCAG 2.5.3 Label in Name (A). Where: `customize.tsx:246` and `studio.tsx:120` (visible "Hide until pointed at", name "Hide the dock until pointed at"), `shell-parts.tsx:108` (visible "Centre the icons", name "Centre the taskbar icons"), `shell-parts.tsx:110` (visible "Hide until pointed at", name "Hide the taskbar until pointed at").
- What fails: speech-control users who say "click Hide until pointed at" get no match. The visible text in `Row` (`customize.tsx:105-110`) is a plain `div`, not tied to the control.
- Fix: give the `Row` label an `id` and use `aria-labelledby` on the `Switch` and range inputs, or change each `aria-label` to start with the visible text. The other switches already match.

### 4. Moderate: the trial bar's secondary line is 3.7:1 on light templates
- WCAG 1.4.3 Contrast (Minimum) (AA). Where: `trial.tsx:125` (bar `bg-black/55`) and `trial.tsx:135` (`text-white/70`, 13 px).
- Measured: with Ink & Paper (a light template) running full size, the text "Goes back to ... in N s" and "Paused. Goes back to ..." sits at **3.7:1** (white/70 about rgb(209,209,209) on about rgb(101,100,98), sampled from a screenshot) on the right half of the line. Over the darker left it is 5.8:1. With Study OS (dark) it is 9.8:1, so only bright wallpapers fail. The same bar text on `trial.tsx:144` ("At the size of this window...") has the same exposure.
- Fix: make the bar `bg-black/80` (or opaque), or raise the text to `text-white/90`. Re-measure on Cloud Nine and Ink & Paper.

### 5. Moderate: the 15 s countdown pauses only for pointer hover or keyboard focus
- WCAG 2.2.1 Timing Adjustable (A). Where: `trial.tsx:113-115` and `trial.tsx:123-124`.
- Verified: keyboard focus in the bar pauses the timer ("Paused. Goes back to Midnight City when you leave this bar"). Escape returns focus to the button that started it. Page behind is `inert`. That is good.
- Gap: the focus pause uses `:has(:focus-visible)`. When the trial is started by a click or by assistive tech that does not count as keyboard use, focus lands on "Keep it" but `:focus-visible` is false, so the timer keeps running and the user cannot extend it. The safety revert is arguably an essential exception, but this is untested with a screen reader or switch device. The remaining time is also never announced (only the start message), so a screen reader user does not know how long is left.
- Fix: pause on any `focusin` inside the bar (drop the `:focus-visible` test), or add a "Stop the timer" button. Optionally announce "Paused" and "Resumed".

### 6. Moderate: text-field focus is only a 1 px border-colour change in several places
- WCAG 2.4.7 Focus Visible (AA, passes but weak), 1.4.11 (AA). Where: `ai.tsx:59`, `assistant.tsx:214`, `customize.tsx:232`, `devtools.tsx:126`, `save-theme.tsx:33`, `studio.tsx:91`, `themes.tsx:82`, `App.tsx:73` (via `focus-within`). `palette.tsx:122` and `shortcuts.tsx:103` have `outline-none` and no indicator on the field itself (the dialog frame and caret are all there is).
- Measured: border goes from `--control` (3.87:1 dark, 3.42:1 light) to `--accent` (8.67:1 dark, 6.59:1 light), so the change is visible, just thin. Every button, link and radio tested showed a 2 px accent ring (global `:focus-visible` in `App.css:144`), 0 missing in about 300 stops.
- Fix: add `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent` to those inputs, or a `ring-2`. Not urgent.

### 7. Minor: switch and slider hit areas are under 24 px, no spacing guarantee
- WCAG 2.5.8 Target Size (Minimum) (AA). Where: `customize.tsx:126` (switch 36x20), `customize.tsx:244` and `shell-parts.tsx:106` (range inputs 144-160 x 16), `App.tsx:83` ("Ctrl K" button 35x20), settings links "Open Themes" 80x17 and "SIL Open Font License" 142x20 (`settings.tsx:85`, `:110`).
- Measured in the DOM. Each sits in a row with 24 px or more of clear space around it, so the spacing exception most likely covers them, but I did not verify every case geometrically. The collapsed-sidebar icons and all other buttons are 24 px or more.
- Fix: `h-6` on the switch, `h-6` on range inputs, `py-1` on the "Ctrl K" button. Cheap and removes the doubt.

### 8. Minor: sidebar section names are h2 and come before the page h1
- WCAG 1.3.1 Info and Relationships (A, advisory), 2.4.6 Headings and Labels (AA). Where: `App.tsx:93`.
- Measured: on all 19 pages the document order is h2 HOME, h2 CREATE, ..., h1 page title, then the page's h2s. There is exactly one `h1` per page, one `main`, one `nav`, one `aside`, and no skipped levels inside the page.
- Fix: render those labels as `<p>` (each list already has `aria-label={s}`), or `role="presentation"`.

### 9. Minor: the cloud chat repeats an identical reply silently
- WCAG 4.1.3 Status Messages (AA). Where: `assistant.tsx:208`. The live region text is not keyed, so two identical consecutive cloud replies (for example the same "I didn't catch that") change nothing and the second is not announced. Other regions use the `key={said.n}` pattern correctly.
- Fix: `<p aria-live="polite" className="sr-only"><span key={msgs.length}>...</span></p>`.

### 10. Minor: theme previews expose their fake clock as page text
- WCAG 1.3.1 / 1.4.3 (advisory). Where: `customize.tsx:65` (`Preview`, a `figure` with an `aria-label`). The mock clock and date inside are not hidden, so screen readers read "05:06 Tuesday, December 8" as if real. At 800 and 375 px the miniature text is 2.5 to 7 px, and my script flagged it at 1:1 because the picture is under it. It is part of an illustration, so I do not count it as a contrast failure.
- Fix: `role="img"` with the existing `aria-label` (which hides the children), or `aria-hidden` on the inner mock.

### 11. Minor: collapsed sidebar shows "not built yet" only in a tooltip
- Where: `App.tsx:99-100`. Below 900 px the "Soon" tag is gone. The screen reader still gets "Desktop, Soon" through `aria-label`, but sighted keyboard users see no cue.
- Fix: a small dot on unbuilt icons, or accept it.

### 12. Informational (not failures)
- **Disabled buttons** (Undo, Redo, "Back to ..."): 3.01:1 dark, 2.31:1 light, 13 px. Disabled controls are exempt from 1.4.3, so this passes, but 2.31 is hard to read. Raising `disabled:opacity-50` to about 60 would give about 3:1 in light.
- **Borderline in worst case only:** the green "passes the theme check" text is 4.76-5.26:1 on the panel in light mode, but 4.49:1 on `surface-2` over a black wallpaper. Muted text `--text-3` on `surface-2` over a pure white wallpaper in dark mode is 4.48:1. Both are 0.02 under 4.5. Real wallpapers are not that extreme.
- **Dev only:** `welcome.tsx:46` focuses the welcome card heading on load because `React.StrictMode` (`main.tsx:7`) runs the effect twice in development. A production build should not do this; I did not test a production build.

## Contrast table (computed from `App.css` tokens, on the panel colour)

| Token | Dark | Light |
|---|---|---|
| `--text` | 16.0:1 | 17.6:1 |
| `--text-2` | 8.4:1 | 7.7:1 |
| `--text-3` (muted, the "Soon" tag) | 6.05:1 | 5.77:1 |
| `--accent` text and focus ring | 8.7:1 | 6.6:1 |
| `--ok` (green) | 10.5:1 | 5.26:1 |
| `--warn` | 11.2:1 | 5.83:1 |
| `--control` border | 3.87:1 | 3.42:1 |
| White on `--accent-fill` | 5.17:1 | 5.17:1 |

Sampled over a black and a white wallpaper as well. The minimum anywhere was 4.48:1 (see above). The real-DOM scan found no body, muted or "Soon" text under 4.5:1 on any of the 19 pages in either mode. The only automated hits were the disabled buttons (exempt) and chips drawn over images ("Try", "Wallpaper now"). Those are white on `bg-black/55` over a picture, which is at least 4.7:1 even over a pure white picture.

## What passes

- **Names:** 0 buttons, links, inputs or switches without an accessible name on 19 routes x 2 themes, and at 800 and 375 px (collapsed sidebar icons are named, with the "not built yet" note included). 0 `img` without `alt`. 0 duplicate ids. The cloud chat is `inert` and `aria-hidden` when closed, so its hidden controls are not reachable.
- **Landmarks and headings:** one `main`, `nav` ("Modules"), `aside`, and one `h1` per page with no skipped levels (see 8 for the order caveat).
- **Dialogs (real key presses):** Ctrl+K palette opens with focus in the field, Tab stays inside, Escape closes and returns focus to the opener. `?` opens the shortcuts list the same way, with a named dialog, a Close button and Escape support. The page behind is `inert` while any dialog is open, and the keyboard shortcuts refuse to stack a second dialog.
- **Trial bar:** named dialog ("Trying Study OS"), focus lands on "Keep it", Tab cycles Keep it / Go back, page behind `inert`, Escape goes back and focus returns to the "Try it full size" button, and the keyboard pause works.
- **Live regions:** 0 live-region changes in 6 s of an active trial countdown, so it does not spam. Start, Keep, Go back, undo/redo, palette replies and "copied" all use the keyed `role="status"` pattern. Status regions sit outside the inert root where needed (`trial.tsx:116-119`).
- **Focus visible:** a 2 px accent ring on every button, link and radio tested (dashboard, studio, customize, settings; 0 missing in 70-90 stops each). Tab order is logical.
- **Not obscured:** over 90 Tab stops each on customize, studio, themes and devtools, no focused control was covered by the fixed cloud button.
- **Motion:** `prefers-reduced-motion: reduce` zeroes all animation and transition durations globally (`App.css:145`). The cloud bob, palette, trial and chat panel animations are in `no-preference` blocks; JS animations (the cloud bounce, glass switch stretch, view transition, eye blink) check `reduced()`. `prefers-reduced-transparency` is handled too.
- **Drag has a keyboard route:** the studio canvas takes arrow keys (`studio.tsx:305`), so the drag moves meet 2.5.7.
- **Reflow:** no horizontal overflow at 375 or 800 px on the pages tested.

## Not tested, say so plainly

- No real screen reader (NVDA, Narrator, JAWS). Every "announced" claim is from reading the ARIA and watching the live-region DOM, not from hearing it.
- No Tauri webview run (Smart App Control blocks native builds). Only Chrome.
- Forced colors was emulated on `#/customize` only, not on other pages or in the real Windows high-contrast themes.
- 200% and 400% browser zoom were not run. Only the 375 and 800 px widths.
- Unbuilt "Soon" module pages: in headless runs `#/marketplace` and an unknown hash both rendered the Dashboard, so the placeholder page itself was not audited.
- Light-mode trial and palette dialogs, and the cloud chat dialog, were read in code but not driven with the keyboard.
- Real user wallpapers behind the glass: only simulated with black and white backdrops.
