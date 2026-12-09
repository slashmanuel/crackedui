# CrackedUI desktop UI: accessibility re-audit (WCAG 2.2 AA)

Date: 8 Dec 2026. Scope: `crackedui-desktop/src` at http://localhost:1420, after Polish passes 2 and 3. No project file was edited.
Result: **FAIL.** The morning report is mostly fixed (8 of 11 numbered issues closed). Pass 3 adds one A/AA failure of its own: the colour swatches.

## How it was tested

- Headless Chrome over CDP (own scripts, real key and mouse events, focus emulation on). Dark and light.
- DOM scan on 25 routes x 2 themes: accessible names, titles, headings, target size, label in name.
- Pass-3 pieces driven by keyboard and mouse: swatches, change toast, Undo, Save, Ctrl+Z. A MutationObserver counted live-region writes.
- `prefers-reduced-motion: reduce` and `forced-colors: active` emulated with CDP `Emulation.setEmulatedMedia`.
- Ratios computed in code from the computed colours (`scratchpad\audit-a11y\c.mjs`). Scripts and screenshots are in `scratchpad\audit-a11y\`.
- **axe-core: not run.** It is not in `crackedui-desktop\node_modules` or `crackedui\node_modules`, and nothing was downloaded. My own scan replaces part of it.
- No screen reader, no Tauri window, no 200%/400% zoom, nothing at 375 px for the toast.

## The morning issues

| # | Issue | Status | Evidence |
|---|---|---|---|
| 1 | Switches vanish in forced colors | Fixed | `App.css:214-226` has a forced-colors block. Emulated: switch track Canvas, thumb white, checked uses Highlight |
| 2 | No page title, no route announcement | Fixed | `App.tsx:192-197`. 25 of 25 routes have "Name · CrackedUI" and focus lands on the `h1` after a route change |
| 3 | Name does not contain visible label | Changed | The four switches now start with the visible text (`customize.tsx:295`, `shell-parts.tsx:128,130`). Two number fields still fail, see new issue 4 |
| 4 | Trial bar secondary text 3.7:1 | Fixed | `trial.tsx:59,69`: bar `bg-black/70`, text `white/80`. Worst case over a pure white wallpaper is 6.2:1 |
| 5 | Countdown pauses only for keyboard focus | Fixed | A "Stop the countdown" button now exists (`trial.tsx:71-72`). Read in code, not driven |
| 6 | Text-field focus is a 1 px border change | Still there | `outline-none focus:border-accent` in 9 files, now also `save-theme.tsx:71`. Measured border 8.8:1 dark, 6.3:1 light, so it passes, thinly |
| 7 | Hit areas under 24 px | Changed | Switch is now `h-6` and the "Ctrl K" button `h-6`. Range inputs are still 16 px high, links such as "Open Themes" are 15 px (likely inline, not checked) |
| 8 | Sidebar h2s before the page h1 | Fixed | `App.tsx:121` now `<p aria-hidden>`. 0 headings in the sidebar, exactly one `h1` per page on 25 routes |
| 9 | Cloud chat repeats a reply silently | Fixed | `assistant.tsx:288` keys the span by `msgs.length` |
| 10 | Preview exposes a fake clock as text | Still there | `customize.tsx:89-103`: the `figure` has an `aria-label`, but the clock and date inside are not hidden |
| 11 | "Not built yet" only in a tooltip | Fixed | `nav-tip.tsx` opens on keyboard focus and hover, Escape closes it, and the link has `aria-describedby`. Read in code, not driven |
| 12 | Disabled buttons look faint | Changed | `App.css:160` is now `opacity: .4` (it was lower contrast before, not higher). Disabled controls are exempt, so this passes, but it is still hard to read |

## What works in pass 3

- **Toast does not steal focus.** After a swatch click and after Enter, `document.activeElement` is still the swatch.
- **Announced once.** Click on a swatch: one live-region write ("Accent colour changed"). Ctrl+Z: one write ("Undid: accent colour changed"). Save: one write ("Saved My Midnight City to your library."). The app-level "Undone." region stays silent on edit pages.
- **Swatches by keyboard.** Tab reaches each one, Enter sets it, `aria-pressed` flips to true, focus stays. Names are plain words ("Neon violet"). Size is 28x28.
- **Undo reachable.** Toast "Undo accent colour changed" holds while hovered or focused and shows its name. The bar's Undo button and Ctrl+Z do the same job.
- **Scrub labels have a keyboard path.** Each sits beside a number field (`Num`, native input). Sliders are native range inputs; the value bubble is `aria-hidden`.
- **Reduced motion.** Toast transition 0 s, switch transition 0 s, `glass-word` 0 ms. What still runs is opacity only: toast fade 200 ms and ring pulse 450 ms. No transform animations. The keyboard path runs no animation at all.
- **Focus rings.** Swatch, toast Undo and bar buttons show a 2 px accent outline (8.9:1 dark, 6.3:1 light).
- **Text contrast.** Toast text 16.2:1 dark and 18.2:1 light. Accent "Undo" 8.9:1 and 6.3:1. Slider bubble 17:1. "Passes the theme check" 8.0:1 and 4.7:1.
- **Not covered by the toast.** Tabbing 14 stops with the toast open, at 1280 and 800 px: no focused control sat under it.

## New issues, ranked

### 1. Serious: colour swatches become identical black circles in forced colors
- WCAG 1.4.11 Non-text Contrast (AA), 1.4.1 Use of Color (A). Where: `swatches.tsx:26-28`, and the studio copy (`studio.tsx:204`).
- What fails: the fill is an inline `background`. In Windows High Contrast the browser replaces it. Emulated: all five buttons compute `rgb(0,0,0)` with a white border (`scratchpad\audit-a11y\fc-customize.jpg`). Sighted users cannot tell the colours apart and only the chosen one has a thicker ring. The names still read fine.
- Fix: in the `forced-colors` block add `button[aria-pressed] { forced-color-adjust: none; border: 2px solid ButtonText; }` and `button[aria-pressed="true"] { outline: 2px solid Highlight; }`. The inline colour then stays.
- Done when: with forced-colors emulated, the five swatches compute five different backgrounds and the pressed one has a Highlight ring.

### 2. Moderate: swatch edges fall under 3:1 on the panel
- WCAG 1.4.11 Non-text Contrast (AA). Where: `swatches.tsx:28` (`border-line` is 11% alpha, so it adds nothing).
- Measured fill against the panel. Light app mode: Pale green 1.07, Mint white 1.08, Acid green 1.25, Amber 1.42, Ice blue 1.53, Cyan 1.73 (15 of 30 swatches under 3:1). Dark app mode: Ink black 1.28, Indigo 2.56. The swatch is the only cue to what the button does.
- Fix: `border-control` (3.5:1 light, about 4:1 dark) on every swatch.
- Done when: every swatch edge measures 3:1 or more against the panel in both themes.

### 3. Moderate: the toast's live region lives in a box that goes from hidden to visible with the text
- WCAG 4.1.3 Status Messages (AA). Where: `change-toast.tsx:51-54` (`visibility: hidden` on the box, `role="status"` inside it).
- What I saw: the DOM gets exactly one write per change, and the box is `hidden` between toasts. Screen readers often ignore a region that appears in the accessibility tree in the same frame as its text. I could not test NVDA or Narrator here.
- Fix: keep one `role="status"` sr-only element outside the box, always mounted, and write the sentence there. Hide the drawn text from the tree.
- Done when: NVDA reads each of three quick changes once, the first one included.

### 4. Moderate: two number fields do not carry their visible label
- WCAG 2.5.3 Label in Name (A). Where: `studio.tsx:125` (visible "Gap from the edge", name "Dock gap from the screen edge") and `studio.tsx:134-135` (visible "Corners", name "Dock corner radius in px"). Also seen on `#/dock`.
- Fix: names that start with the visible text: "Gap from the edge, dock" and "Corners, dock, px".
- Done when: a scan of every Row label against its control name finds 0 mismatches (today 2).

### 5. Minor: the toast is semi-transparent, so "Undo" can drop under 4.5:1
- WCAG 1.4.3 Contrast (Minimum) (AA). Where: `change-toast.tsx:52` (`bg-surface` is 74% alpha in dark mode).
- Computed worst case over a pure white picture: accent text 3.7:1. Over the real page it is 8.9:1, so it only bites when the toast covers a bright wallpaper.
- Fix: an opaque `bg-bg`, or a `backdrop-blur` and a 95% surface.

### 6. Minor: scrub labels are drag-only `div`s with no tie to their field
- WCAG 1.3.1 Info and Relationships (A, advisory). Where: `scrub.tsx:33-34`, `customize.tsx:152`.
- It is not a failure, because the number field next to it is the keyboard and typing route (2.5.7 is met). But clicking the label does not focus the field, the hint is a `title` only, and the underline shows on hover only.
- Fix: render the label as `<label htmlFor>` for the field and keep the drag on it.

### 7. Minor: the toast's Undo sits 9 Shift+Tab stops behind the swatches
- WCAG 2.4.3 Focus Order (A, advisory). Where: `change-toast.tsx:55`, mounted at the top of the page through `EditBar`.
- Reaching it from a swatch took 9 stops. It is not a failure: the bar's Undo and Ctrl+Z give the same result.
- Fix: none needed. If you want it, say "Ctrl+Z undoes this" in the toast text.

## Still open from the morning (not repeated above)

- Issue 6 (border-only text focus) and issue 10 (fake clock readable) are unchanged, see the table. Sliders are 16 px high and clear of neighbours, so the spacing rule probably covers them.

## Not tested

- Real screen readers, the Tauri window, 200% and 400% zoom, the toast at 375 px, real wallpapers behind the toast.
- Reduced-motion run of the save flight: the keyboard path already skips it, and the code returns early on `reduced()` (`save-theme.tsx:25`). I did not drive a mouse save with reduce on.
- The trial Stop button and the nav tooltip were read in code, not driven.
