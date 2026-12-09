# CrackedUI first-run walkthrough

Date: 8 Dec 2026. Build: localhost:1420, branch app-os-picker.

Read this first. This is a qualitative simulation by one reviewer using screenshots, not user research. Persona thoughts are simulated and labelled as such. They are hypotheses to test with real people, not findings. Everything was checked in a headless Chrome at 1280x800 and 720x900, dark and light. No console errors and no sideways overflow on any page checked.

Not verified: the Ctrl+K palette (the screenshot tool cannot send real key presses; clicking the search box only showed a focus ring), typing free text into the AI assistant (my scripted input did not change anything, may be a tool limit), the Studio drag behaviour, and the "Your pictures" upload flow (it showed "Opening your pictures..." in a plain browser). Sidebar pages Dock, Launcher, Shortcuts, Cursor, Windows, Start, Tray, Typography, Sounds and Widgets were not opened; I assume they are placeholders like Desktop and Taskbar.

Screenshot folder: `C:\Users\user\AppData\Local\Temp\claude\s\184600503655\scratchpad\walk\` (called `walk\` below).

---

## 1. Verdicts

### Aisha (20, student, nervous about breaking Windows)

Would she keep using it? Maybe, for ten minutes, then she leaves without a result.

Why. The Dashboard is calm and the Midnight City preview is attractive, so motivation starts medium. The honest line "nothing here touches Windows" is a real relief for her fear. But the one thing she came for, making her laptop calmer, cannot happen. The main button is dashed and says "Apply to Windows" with "arrives with the desktop runtime", which she cannot decode. She picked the wrong template first (Midnight City is neon and busy; Study OS sits last in the grid and says nothing about studying). Several sidebar items lead to "Not built yet" pages. By the third dead end she concludes the app is unfinished, and she has no way to be told when it works. Fogg: motivation is fine, ability drops (jargon, wrong default), and the prompt that matters (a clear next step to a finished result) never appears.

Simulated thought, step by step:
- Dashboard, first 10 seconds: "Pretty. Is this a wallpaper app? What does 'Apply to Windows' do and why can't I press it?"
- Template grid: "Which one is for studying? They only have names."
- Quick Customize: "OK, I can change colours. Where do I keep it? There is no save here." (Save lives elsewhere.)
- Dead page: "Milestone 3? I do not know what that means. Is this broken?"

### Marco (24, Wallpaper Engine and Rainmeter user, keyboard first)

Would he keep using it? Not today. He might bookmark it.

Why. He sees "Ctrl K", a theme as a JSON file, undo and redo on every page, "Developer tools" showing the raw theme file with a byte count, and a settings page that lists keyboard shortcuts. That reads as a serious tool, so his first 10 seconds go well. Then the signals flip. He wants to know RAM and CPU cost and finds nothing. The "This computer" panel says to open the desktop app. Half the customization sections are "Not built yet". No Apply, no live wallpapers, no per-monitor wallpapers ("come with the desktop runtime"). Compared with Wallpaper Engine's Workshop and Rainmeter's skin library, the app currently offers six templates. Loss aversion works against it: he has no reason to move his setup here yet. Fogg: ability is high (he is skilled), motivation is low (nothing he cannot already do), so there is no spark.

Simulated thought:
- Dashboard: "Ctrl K, JSON, schema check. Okay, someone thought about this."
- Sidebar: "Twenty-four pages. Why can I click eight that do nothing?"
- Looking for resource use: "Where is the performance number? Rainmeter tells me."
- Studio: "Nice canvas. Can I do anything with it, though? There is no Apply."

---

## 2. Top 10 problems, ranked

### 1. The main goal (Apply) is a dashed, unexplained dead button, repeated on three pages
- Page: Dashboard, Quick Customize (also Wallpaper).
- Saw: `walk\dash-d.jpg`, `walk\customize-d.jpg`. A dashed "Apply to Windows" button, and below it "Apply arrives with the desktop runtime."
- Hurts because: the persona's whole goal sits behind a control that looks broken, and "desktop runtime" means nothing to Aisha (Fogg: ability drops to zero at the exact moment motivation peaks).
- Fix: replace the dashed button with a normal-looking disabled state plus one plain line: "Preview only for now. Windows apply is coming. Nothing on your PC changes." Add a one-line "Get notified" or "Follow progress" link target. Same wording everywhere via one shared component.
- Accept: the same label and sentence appear on every page that shows Apply; no sentence contains the word "runtime"; a tester can say in one sentence what Apply will do and why it is off.

### 2. Placeholder pages look identical to working pages in the sidebar and speak in internal milestones
- Page: Desktop, Taskbar, Marketplace, Plugins, Profile and the other not-built pages.
- Saw: `walk\desktop-d.jpg`, `walk\market-d.jpg`. "Not built yet. This page gets its controls in milestone 3." Nothing in the sidebar tells you before you click.
- Hurts because: every dead click costs trust and adds cognitive load (24 items, roughly 8 of them empty). "Milestone 3" is team language; users read "unfinished product".
- Fix: add a small "Soon" tag to placeholder items in the sidebar and command palette, dim them slightly, and group them under a collapsed "Coming later" heading. On the page, replace "milestone N" with what the person will be able to do plus a rough order ("Next up", "Later"), no numbers.
- Accept: no working page and no placeholder page share the same sidebar style; the string "milestone" does not appear in the UI; a first-time visitor can list which sections work without clicking them.

### 3. No performance or safety answer anywhere, which is the first question for both personas
- Page: Dashboard and Settings.
- Saw: `walk\dash-bottom.jpg` ("What works today" lists features; "This computer" is an empty card). Settings has a data statement but nothing about CPU, RAM, restore, or uninstall.
- Hurts because: Aisha fears breaking Windows and Marco counts megabytes; the uncertainty is the main anxiety (LIFT: Anxiety). An honest "we can not measure this yet" would still beat silence.
- Fix: add a "Safe by design" card on Dashboard with three plain, true statements (for example "Nothing changes Windows until you press Apply", "One click restores your old look", "No account needed") and, once measured, a live "Uses about X MB / Y% CPU" line. Only state what is true today; mark the rest "Planned".
- Accept: the Dashboard has a visible safety statement in the first two screens; every claim in it is true in the current build; a resource-use line exists or says "not measured yet".

### 4. Templates have names only, so a goal like "calm for studying" cannot be matched
- Page: Dashboard template grid, Quick Customize "Start from".
- Saw: `walk\dash-bottom.jpg`. Six thumbnails with names. "Study OS" is the last tile. The default, Midnight City, is the busiest one.
- Hurts because: people choose by purpose, not by title; a wrong default plus no labels forces trial and error (cognitive load, and Aisha's first pick fits her goal worst).
- Fix: add a one-line mood tag under each name ("Calm, low contrast", "Neon, busy", "Bright, minimal") and a "Good for: studying, gaming, writing" line. Put a "Best for studying" pick first or highlight it. Keep the real theme data unchanged.
- Accept: every template tile shows a 3 to 6 word purpose line; a tester asked to "pick the calm one" succeeds on the first click.

### 5. "Save" is missing from the main path and named inconsistently
- Page: Quick Customize vs Studio, AI assistant, Themes.
- Saw: `walk\customize-d.jpg` (buttons: Apply, Back to Midnight City, Copy theme file; no save) versus `walk\studio-d.jpg` (Save to library).
- Hurts because: the path the Dashboard pushes first ("Customize") is the one place where saving is not offered, and changes are held only as a draft. Loss aversion: people fear losing work they just made. "Copy theme file" is not a normal user action.
- Fix: add the same "Save to library" button with its undo and redo bar to Quick Customize, in the same place as in Studio. Confirm with a short toast ("Saved to your library").
- Accept: Save to library is reachable from every page that edits the theme; after saving, the Themes page lists it (count changes from 0 to 1).

### 6. Naming collisions: Customize, Quick Customize, Studio, AI assistant, Themes all sound like "the editor"
- Page: Dashboard buttons, sidebar, URL.
- Saw: `walk\dash-d.jpg`. A "Customize" button opens a page called "Quick Customize"; the sidebar has a section named CUSTOMIZE that holds other pages; "Open in Studio" sits beside it. The route is `#/customize`.
- Hurts because: three overlapping entry points to editing add decision cost (Hick's law) and make people unsure which one is the real one.
- Fix: one primary button on the Dashboard ("Make it yours" opening Quick Customize), one quieter text link ("Advanced: open in Studio"). Rename the sidebar section so it does not repeat the page name (for example "Parts of your desktop"). Add one line on the Quick Customize and Studio headers saying who each is for.
- Accept: in a five-person hallway test, at least four say which of the two editors to start with without hesitation.

### 7. Jargon in the most visible places: "Passes the v1 check", "Needs", "Shared styles", "Sits", "desktop runtime"
- Page: Dashboard, Studio, Quick Customize.
- Saw: `walk\dash-d.jpg` ("Needs: Still wallpaper, Dock, Clock", "File: Passes the v1 check"), `walk\studio-d.jpg` ("Uses the shared surface style", "Sits: Above windows").
- Hurts because: unclear words raise load and look like the app is talking to developers (Aisha stops reading). Marco may like the precision, so keep it available.
- Fix: plain wording by default ("Ready to use" with a check, instead of "Passes the v1 check"; "Parts this look uses" instead of "Needs"), and move the technical text to a tooltip or to Developer tools.
- Accept: Dashboard and Quick Customize contain none of: "v1", "runtime", "schema", "token"; the technical wording is still reachable in Developer tools.

### 8. The "AI assistant" name promises more than the keyword helper delivers
- Page: AI assistant.
- Saw: `walk\ai-d.jpg`. The placeholder is "Arena, dock on the left, pink", and the page admits it only knows short phrases. The page title says "AI". The honest line is in small grey text.
- Hurts because: a long natural sentence ("make it calm and quiet for studying") is exactly what Aisha will type. If it fails or does nothing, the label damages trust (expectation gap). I could not confirm this behaviour in the test run, so verify it by hand.
- Fix: rename to "Describe it" or "Quick phrases" until real AI ships. When input is not understood, answer with the three closest phrases ("I did not get that. Try: Study, Dock on the left, 12-hour clock") rather than silence.
- Accept: typing a sentence the helper does not know produces a visible reply within one second that names at least two phrases that work.

### 9. At 720 px the sidebar stays full width and the "Appearance" control looks broken
- Page: every page at 720 px; sidebar bottom.
- Saw: `walk\dash-720-l.jpg`, `walk\cust-720-l.jpg`, `walk\studio-720-d.jpg`. The sidebar takes a third of the width, so the preview shrinks and buttons wrap. The Dark and Light switch looks like a pill with an oversized knob covering the label. The cloud mascot floats over content at the bottom right, and on the Dashboard it overlaps the end of the template grid. The sidebar bottom is also cut at "COMMUNITY" in the 720x900 shot, which hides the last sections until you scroll.
- Hurts because: laptop windows are often half-screen, and a squeezed preview reduces the one thing the app does well. A control that looks off makes the whole app look unpolished.
- Fix: auto-collapse the sidebar to icons below about 900 px; redraw the appearance switch so the knob does not cover its label; give the mascot a safe margin or make it dismissible and remember that.
- Accept: at 720 px the preview is at least 60 percent of the content width; the appearance label is fully readable in both themes; the mascot never covers a button or card.

### 10. The Dashboard hero wastes space and the next step is unclear after Customize
- Page: Dashboard.
- Saw: `walk\dash-d.jpg`. The preview image sits top-left with a large empty block below it, and the right column starts with two buttons plus a dashed third one. "This computer" at the bottom is mostly an apology.
- Hurts because: the eye has nowhere to land (Aisha) and there is no single next step (Fogg prompt missing). The empty "This computer" card also says "plain browser has no access", which only a developer would care about.
- Fix: put a short "Start here" strip at the top with three steps (Pick a look, Tweak it, Save it) with a check beside finished ones. Hide "This computer" unless it has content, or show a one-line "System check runs in the desktop app".
- Accept: on a fresh profile, the Dashboard shows one clearly primary action and a three-step progress strip; no card on the page is mostly empty.

---

## 3. What already works and must not be lost

- Honest limits. "Apply arrives with the desktop runtime. Until then, nothing here touches Windows." and the Taskbar page ("this app will not inject into Explorer") read as a promise of safety, not as an excuse. Keep the tone, shorten the words.
- The live preview. The wallpaper, dock and clock update instantly in Quick Customize and Studio (`walk\customize-d.jpg`, `walk\studio-d.jpg`). It makes changes feel real before anything is applied.
- Undo and redo on every editing page, and the "Passes the v1 check" idea itself (keep the check, change the words). It lowers fear of breaking things.
- Studio's click-a-part-to-edit canvas, with plain controls (position, icon size, gap) in the inspector.
- Six strong, well-matched templates with real wallpapers. They are the best asset in the app (`walk\dash-bottom.jpg`).
- Data promise on Settings: "Your themes stay on this computer. The app does not send them anywhere." This is the best trust line in the product; surface it earlier.
- Keyboard thinking for Marco: Ctrl K, a shortcuts list in Settings, arrow-key nudging in Studio, and a Developer tools page with the raw theme file and size.
- The Themes empty state ("Nothing saved yet", drop a .crackedui.json file) tells you exactly what to do (`walk\themes-d.jpg`).
- Light and dark both render cleanly with no console errors or overflow at 1280 and 720 px.
