# Progress

## Waiting on Shimul

- **Marketplace, Plugins and Profile.** They need accounts and a server, which is paid infrastructure. Not started.
- **Native apply plan, waiting on Manuel.** Shimul approved the three-layer plan on 10 Dec 2026 ([plans/native-apply.md](plans/native-apply.md)). Manuel's yes is still needed before native code. Decisions 2 to 8 in the plan are still open, and signing costs money.

## The island, clock, widgets and launcher go on the real screen, 10 Dec 2026

Apply in the app now also puts these on the Windows screen, each in its own see-through window drawn by the preview's code:
- The island sits at the top. It takes the pointer only over its resting pill, so title bars under the rest of its strip still work.
- The clock and widgets sit on the desktop, under every window. They never take the pointer, so desktop icons still work.
- The launcher opens on the theme's hotkey. It finds the apps in your Start menu as you type, opens the one you pick, and searches the web with Bing when the theme turns that on.

None of these windows can do more than its job. The island and desk windows can call nothing in the app. The launcher can only list Start menu apps, open one from that list and search on one fixed page.

Checked:
- The Windows build on GitHub compiles the island and desk. It runs the Rust tests for the launcher's hotkeys and for keeping typed words inside the search.
- 1,058 web tests pass, including the island's window for each anchor and its pointer area. The island shrinks back when the pointer leaves, tested by running the exact script the Rust side sends. Launcher matching, keys, web search and failures are covered, and so is the weather staying in step between two windows.
- In Brave: the island at the top grew on hover with the real battery level. The clock and widgets drew at full size, and the launcher found and highlighted apps.

Known limits:
- The island can't read music or volume from Windows yet.
- A PC with no battery reports 100% and charging, so the island shows that.
- The clock and widgets use the bottom-most window (decision 3, the safer choice), so Win+D hides them.
- All of it shows only while CrackedUI is open. The real windows haven't been seen on a screen yet, which needs a signed build.

## The dock goes on the real screen, 10 Dec 2026

Apply in the app now puts the theme's dock on the Windows screen: a see-through window that stays on top, where the theme puts it, with magnification. Clicking a tile opens that app. Put my old look back takes it away, and it comes back when CrackedUI starts again.

- The dock window can do one thing: open an app from the list the main window handed over. A theme file someone else made brings no apps.
- Clicks go through the window everywhere except over the dock and the room its icons grow into.
- This is the app's own window, not the native helper the plan describes, so it only shows while CrackedUI is open. docs/plans/native-apply.md lists what's different.

Checked:
- The Windows build on GitHub compiles it and runs the app's Rust tests, including the check that only full paths to .exe and .lnk files can be pinned.
- 1,043 web tests pass, including the window's size and place for bottom, top and side docks, the pointer area, opening an app, a failure said out loud, and a lock screen failure that still puts the new dock up.
- In Brave, the dock page drew over a wallpaper at the size Apply gives its window, and the icons grew under the pointer inside that box.
- Not seen yet: the real window on a Windows screen. That needs a signed build (decisions 5 and 6).

## The app's own theme checker catches up with the website, 10 Dec 2026

The app has a second copy of the theme rules, written in Rust, for the day it reads theme files without the website. That copy still knew only the first theme format, so it would have refused every template the app ships. It now reads formats 1 to 7 by the same rules: every part the app draws, widgets, desktop shortcuts, the screen edge, motion, window layouts and Windows' own look. 18 test files cover formats 6 and 7. One of them is the date 0000-02-29: the website refuses it because its date check reads year 0 as 1900, so the Rust copy refuses it too.

A fresh review found one real gap: the Rust copy took a list where the website needs an object, like "motion": ["spring", "normal"]. It now refuses those. The comparison test used to replay only the hand-made test files, so it couldn't have caught that. Now it also makes about 5,900 broken copies of the richest themes (every value swapped for a wrong one, every object turned into a list, every key taken out) and both checkers must agree on each. 24 more test files cover the other gaps the review listed.

Checked:
- On GitHub's Windows machine, 9 Rust tests pass, and both checkers agree on every shared theme file.
- The comparison fails, instead of skipping quietly, if the Rust tool wasn't built. This was broken on purpose and failed.
- The web schema tests pass, including a check that each new broken file fails for its own reason.

## Apply to my PC gets its own page; the app sets the accent and lock screen too, 10 Dec 2026

Shimul pressed the old button and nothing changed on screen. The website had saved a file that only the unreleased app could open, and the button was hard to find. Apply to my PC now has its own page. You reach it from the sidebar under Home, from a button in the top corner of every page, and from the Windows look page. The page shows your screen after Apply (the theme's wallpaper, a taskbar sketch in light or dark with the accent, and the lock screen in the app), lists what changes, and has one button. On the website it downloads the Windows theme file and walks through three steps: download it, open it, Windows switches. It suggests saving your current look in Windows first, because that is the only way back. In the app it applies at once and offers Put my old look back. On a Mac it says this comes later.

The app's helper now also sets the Windows accent and the lock screen picture.
- The accent has no supported API, so the helper writes the same six registry values and eight-shade palette that Settings writes, and turns off picking the accent from the wallpaper first.
- The lock screen uses Windows' LockScreen call.
- Undo restores every accent value and takes out any that weren't there before. A setting the app can't read stops the apply before anything changes.
- A lock screen picture Windows won't hand over or take back becomes a note instead of blocking undo.

Checked:
- 13 Rust tests pass on GitHub's Windows machine, including a real test that sets the accent, reads all seven values back and restores them.
- On GitHub the lock screen call works from the app for real: it set a picture, read it back and put the old one back. Windows keeps its own re-saved copy, so the test checks the picture changed back, not the exact bytes.
- 987 web tests pass. The new tests were broken on purpose and failed.
- In Brave at 1280 px, the page downloads a theme file and ticks the first step, with no console errors.
- Three fresh reviews (accent, lock screen, page) failed the work; every finding was fixed.

Not checked:
- Whether the accent repaints every window without signing out.
- What Windows returns for the lock screen under Spotlight.
- The page at phone width: Brave wouldn't shrink to 375 px.

## Apply to my laptop, 10 Dec 2026

Shimul chose this setup: CrackedUI stays a website, and a small app installed once does the applying. On the Windows look page, Apply to my laptop saves a .crackedui file. Windows opens it with the CrackedUI app, which lands on a new Apply to this PC page. That page checks the theme with the website's own rules, shows what will change, and changes nothing until you press Apply. Inside the app, the button applies at once. For now it applies the wallpaper and light or dark. Your look from before the first apply is saved, and Put my old look back returns to it. The rest of the theme follows in the next steps of the plan.

The app's Rust code now builds and runs its tests on GitHub's Windows machines, because Smart App Control blocks the build tools on Shimul's laptop. One test changes that machine's real wallpaper and light or dark, reads them back, and puts the old look back. It never runs on a developer's own PC. The theme reader in Rust still accepts only theme format 1 (decision 7), so its job is marked as a known failure.

Checked: all 6 Rust tests pass on GitHub's Windows machine, including the real apply-and-restore test, and the log confirms it ran. The web side has 982 passing tests. The new ones were broken on purpose and failed. In Chrome at 1280 and 500 px, the button downloads a theme file the app's own rules accept, with no console errors.

Not checked: the installed app on a real laptop. It needs an installer, plus signing or Smart App Control turned off (decisions 5 and 6). A second theme file opened while the app is already running may open a second window.

## Save as Windows theme, 10 Dec 2026

The Windows look page has a Save for Windows button. It downloads a .deskthemepack, the file Windows uses to share themes, holding the wallpaper and a .theme file. When you open it on a Windows PC, Windows should unpack it into its own Themes folder and switch to it, with no native app needed. The file sets light or dark and the accent only if the theme sets them. The lock screen isn't in it, because a .theme file can't set the lock screen.

A fresh reviewer failed the first version, and these fixes came from it. A theme's name now can't make Windows look up a file on another computer, since a name starting with @ or holding %NAME% is shown as plain text. The file is written as UTF-16, so names like Café show correctly. WebP wallpapers go in as JPEG. If the pictures are still loading or the wallpaper can't be read, the page now says so instead of failing quietly. Mac users are told to open the file on a Windows PC.

Checked: 978 tests, with each new guard broken on purpose to make its test fail. Windows' own expand tool unpacks a generated pack, and the wallpaper inside matches the original byte for byte. In Chrome, at 1280 and 500 px, the button downloads a cabinet file holding midnight-city.theme, with no console errors.

Not checked: opening the pack in Windows. That changes the real desktop, so Shimul runs it. Open questions: does the relative wallpaper path resolve, does Windows warn about a downloaded theme pack, and does leaving out light or dark keep the current setting? The desktop app may also need its own download handling.

## Windows look and theme format 7, 10 Dec 2026

A theme can now say what Windows draws itself: light or dark, the accent colour and the lock screen picture. The new Windows look page sets them. Light or dark works like Windows Settings, with Custom for a dark taskbar and light apps. The accent starts linked to the theme's own accent. The lock screen starts as the wallpaper, shows a sketch with the time, and can be any picture you have. Any of these makes the file format 7, and turning all of them off puts it back. The desktop app will set them in Windows once it can apply themes (step 1 of [plans/native-apply.md](plans/native-apply.md)). Details: [format-v7-proposal.md](format-v7-proposal.md).

A fresh reviewer found two problems before this was committed. Both are fixed. A lock screen picture missing from this computer now says so, on the page and when you delete it in Files. The copy no longer promises an Apply that isn't built. Picking a new wallpaper, from any page or from the time-of-day schedule, keeps the lock screen's picture, even though every shipped picture has the same id.

Checked: 968 tests pass and the type check is clean. Each new rule was broken on purpose and its test failed. Chrome at 1280 and 500 px (the app's narrowest) showed no console errors and no sideways scroll.

Not checked: Windows itself. Nothing is applied until the native app builds.

## Fixes from a fresh review of the eight new modules, 10 Dec 2026

A reviewer who hadn't seen the work read all of it. Five things it found are fixed. When the launcher opens Start, Quick settings or a window, focus now lands on that panel's button instead of getting lost. While the hidden-icons flyout is open, the dock under it can't be clicked through. The time-of-day wallpaper no longer fades in from blank when a page opens, and no longer flashes the morning picture when you turn it on late in the day. A slot's time field now lets you type through another slot's time and only goes back when you leave the field.

Checked: each fix has a test that failed before the fix and passes after it.

## Notification panel, 9 Dec 2026

The app can now draw its own notification panel. Click the taskbar clock in the full-size view and a panel opens with three sample notifications and a small month calendar, in your theme's colours. Escape, a second click or a click on the desktop closes it. A new Notification panel page turns it on or off and sets its colours. Turning it off takes the theme back to its older format. A Mac keeps its own Notification Centre.

Checked: 15 new tests, three deliberate breaks caught, type check clean, browser at 1280 and 520 px.

## Island, 9 Dec 2026

The island is a small pill at the top of the screen, in your theme's colours. At rest it only shows icons for what it watches: music, volume and battery. It grows for two seconds when you scroll the volume or when charging starts, stops or runs low, and it grows when you point at it. Turn it on from the Island page or the Studio. Turning it off takes it out of the theme, so the file goes back to its older format.

Checked: 22 island tests and the full suite pass, 8 deliberate breaks caught, looked at in a real browser at 1280 and 500 wide, in both colour schemes and with reduced motion on.

## Dock magnification, 9 Dec 2026

Dock icons can now grow under the pointer, like a Mac dock. In View full size, the icon you point at swells to the size you chose, its neighbours swell a little less, and they settle back when you move away. A switch on the Dock page, Grow icons under the pointer, turns it on, and a slider sets how big, from 110 to 200 percent. Keyboard focus grows an icon too, and with reduced motion nothing grows. Turning it off removes the setting, so the file goes back to its older format.

Checked: unit tests for the size curve, the Dock page control and the full-size view; five deliberate breaks, all caught; mouse sweeps in headless Chrome at 1280 and 760 wide with a bottom dock and a side dock, with no frame over 20 ms.

## The first visit asks about the computer first, and Cloud Nine gets a deeper pink, 9 Dec 2026

Shimul agreed to both. On a first visit, "Which computer is this for?" now sits above the theme quiz, so the quiz's previews are drawn for the right system from the start. Cloud Nine's pink went from #ff6fb5 to #ec2f8a, the same hue a few steps darker. Its dock icons were at 2.4:1 against the dock and now reach 3.26:1, measured the way the app draws the dock: its pale surface at 80% over the clouds behind it. The landing page uses the new pink too.

Checked:
- A test fails if the computer question comes after the quiz, and Chrome shows it first on a fresh profile.
- A test works out the dock's contrast the way the edit bar does, with the wallpaper colour measured under the dock. It fails on the old pinks (2.4:1, and 2.9:1 for my first try, #ff2991).
- In Chrome the edit bar says "Passes the theme check" for Cloud Nine.

## A window layout can travel inside a theme, 9 Dec 2026

The Layouts page has a new switch, Save this layout with the theme. When it is on, the layout you picked and the space between windows are saved inside the theme, so anyone who gets the theme gets them too. When it is off, nothing about the layout is in the theme and your pick stays on this computer. A theme that carries a layout shows it as the current pick when you open it.

Checked: 13 new tests, 6 deliberate breaks each caught, a full run of 822 tests, a type check, and real clicks in the browser at wide and narrow widths with the draft read back.

## Clock faces, 9 Dec 2026

The desktop clock can now look four ways. Digital is the one you already had. Stacked puts the hours above the minutes. Analog is a round dial with an hour hand and a minute hand. Ring puts the time inside a thin circle that fills as the hour goes by. Pick one under Clock face in Quick edit or in the Studio, or press Ctrl+K and type clock face. Each face keeps the clock's colour and font and grows with its size. Choosing Digital again puts the file back the way older versions wrote it.

Checked:
- Every face on three templates, on Quick edit and the Dashboard, at 1280 and 375 px wide: no overflow, clean console.
- Picking a face turns the file to format 6 and picking Digital undoes that.
- Seven deliberate breaks, all caught by the tests.

## The wallpaper changes with the time of day, 9 Dec 2026

The Wallpaper page has a new section called "By time of day". It starts off. When you turn it on, you get four slots (Morning, Day, Evening, Night). Each has a start time and a picture, chosen from the pictures that ship with the app and your own. The preview then shows the picture for the current time, and swaps to the next one on the minute a slot begins, with a soft fade. If your system asks for reduced motion, it just changes. The page says which picture is showing and when the next one starts. For now this changes only the preview. Applying it to Windows comes with the desktop app. The setting stays on this computer and is not part of the theme file, so a shared theme never changes someone else's wallpaper. If a slot's own picture has been removed, the theme's own picture shows instead. A living wallpaper follows the slot: a template's picture keeps its rain, clouds or northern lights, and your own pictures stay still.

Checked:
- Tests for the slot times, past midnight, damaged saved data and the timer. Each rule was broken once on purpose and a test caught it.
- Real Chrome at 1280 by 800 and 375 by 812, light and dark: no sideways scroll, every control at least 24 pixels tall, no console errors.
- Real mouse and keyboard: the switch turns on and off, and the picture changed at the minute without a reload.
- With reduced motion on, the picture changes with no fade.

## The launcher answers commands, 9 Dec 2026

People want a launcher that runs commands: PowerToys has 113 thumbs-up for it and Flow Launcher has 16k stars (feature demand item 9). In View full size and the 15-second trial, a theme's launcher is now a real search box. It opens with the theme's hotkey or the taskbar Search spot, and the box is ready to type in.

- **Commands.** Open Start, open Quick settings, turn Night light on or off, turn the sound off or on, and open a window. The list narrows as you type. Up and Down move, Enter or a click runs it, and Escape closes the launcher and puts focus back where it was.
- **Settings, in View full size only.** Type "launcher width" and pick it: the view closes and that page opens with the row selected, the same as Ctrl+K. The trial shows commands only, so nothing in it can leave the trial.
- **Looks like the theme.** Its colours, corners and font come from the theme. Results are plain shapes, never made-up apps or icons. Nothing is smaller than 24 pixels to press.
- **Unchanged.** A Mac still has no launcher. Studio, the cards and the Launcher page still show the launcher as a drawing.

Checked:
- tsc is clean and the 15 new launcher tests pass.
- I broke each new rule once and a test caught it, apart from one gap that I then closed with two more tests.
- In Chrome at 1280 and 760 wide, I typed and clicked with a real keyboard and mouse: Night light, the sound, Quick settings and a setting search all worked, and nothing was under 24 pixels.

## Other apps' tray icons, 9 Dec 2026

The taskbar now has a small spot for other apps' icons, next to the Quick settings icons. For each icon you choose whether it sits on the taskbar, waits behind a chevron button, or stays hidden. You set this on the Quick settings page, under Other apps' icons. For now the icons are plain sample shapes, called Sample app 1 to 4, because the real ones need the native app. Your choices are kept on this computer and are not part of the theme file. In the full-size view, the chevron is a real button that opens a small flyout in the theme's colours. A click on the desktop or Escape closes it and puts focus back on the chevron.

Checked: 18 new tests, 11 deliberate breaks all caught; both taskbar looks, top and bottom, at 1280 and 738 px wide with nothing outside the bar; Quick settings and the volume slider still work; Escape returns focus to the chevron.

## Quick settings buttons turn on and off, 9 Dec 2026

Feature demand item 6 also asks for fast quick controls. Seelen wants more quick-settings options (#329), and an Apr 2026 r/windows post wishes for a light/dark switch there.

- **Real switches.** In View full size and the trial, each Quick settings button is now a button that turns on and off, says so to screen readers, and leaves the panel open, as on Windows. Escape closes the panel and puts focus back on the button that opened it. Language and Power open menus on Windows, so they stay drawn only.
- **A fresh Windows to start.** Five switches start on everywhere a Quick settings panel is drawn (Wi-Fi, Bluetooth, Volume, Brightness, Notifications) and the rest start off. Before, the panel drew every other button as on, a pattern that meant nothing. Each time the view opens, the switches start fresh.
- **Night light** warms the whole desktop, open panels too, with a half-second fade (none with reduced motion).
- **Volume** turns the sound off and keeps the level. The speaker is crossed out on the taskbar and in the panel, the volume icon says "Muted", and a scroll on it turns the sound back on, as Windows does.

Checked:
- tsc is clean, and the play and trial tests pass (32).
- The new tests cover the defaults, that only the pressed switch changes, the panel staying open, Night light, the mute and its icon, two quick scroll notches not muting again, the fresh start, Escape's focus, and Language and Power.
- I broke each rule once and a test caught each break. The breaks were: Wi-Fi off at start, Power as a switch, the tile never drawn on, no way to turn off, no fresh start, no tint, scroll keeping the mute, mute not said, a press closing the panel, the speaker not crossed out, and unmute flipping instead of setting.
- A fresh review found the unmute race and the test gaps, and all are fixed.
- In Chrome at 1280 and 760, real clicks turned Night light on and muted the sound, and no switch button was covered.

The last full run passed all 806 tests. Two earlier full runs had page tests (page title, welcome trial) hit their 15-second limit while other sessions kept the CPU at 62 to 67%. Each passes alone in 3 to 4 seconds.

## Scroll on the volume icon, and the trial bar moves off a top taskbar, 9 Dec 2026

Feature demand item 6 (crackedui/docs/research/feature-demand.md): Windhawk's "Taskbar Volume Control" mod has 185.7K installs, and Seelen has issue #263, "scroll to change volume".

- **Scroll for volume.** In View full size and the trial, scroll over the volume icon on the taskbar. Each wheel notch moves the level by 2, from 0 to 100. Touchpad scrolls add up to a notch, Firefox's line scrolls count the same, and a turn the other way starts fresh. A small panel near the icon shows the level and fades after 1.5 seconds. The icon also works as a slider from the keyboard: the arrow keys, Page Up and Down, Home and End (with Alt or Ctrl held, the keys stay the browser's). A screen reader reads the level and "Muted" at 0. A click or Enter opens Quick settings, as on Windows, and Escape brings focus back to the icon. The control works in both taskbar looks (bar and pills) and only when the taskbar shows a volume icon. Your computer's volume stays as it is; the control says so to screen readers.
- **The bar no longer covers a top taskbar.** Catppuccin's taskbar sits at the top, and the trial and View full size bar covered Start and Open an app at every window size, and the volume icon below 1280. The bar now measures the taskbar and sits 8 px under it when the taskbar is in the top half. While Start, Quick settings or the launcher is open under that taskbar, the bar moves to the bottom, over the dock, which can't be pressed then. At 760 px it covers the clock widget instead, which can't be clicked.

Checked: a fresh review found the Firefox and leftover-scroll bugs, the missing Enter, the bar over open panels and test gaps; all fixed. 803 tests pass, tsc clean. New tests cover wheel steps, keys, limits, the panel fading, a click opening Quick settings, the bar look at the top, no control without the icon, and where the bar sits. I broke each rule once (no limits, wrong wheel direction, panel never fading, click doing nothing, missing icon marks in either look, Firefox lines off by one, no fresh start on a turn, keys taken with Alt, no Enter, bar never or always moving, bar left over an open panel) and a test caught each. In Chrome at 1280, 1024 and 760: real wheel events changed the level, and every control in the preview was the top element under its own centre, and the open Start and Quick settings panels didn't touch the bar.

Not checked: the real system volume needs native code (Rust), which Smart App Control still blocks.

## Widgets keep their own space on the landing page, and a trial waits while you're away, 9 Dec 2026

Two fixes that needed no decision:
- **On the landing page, windows no longer sit under a widget.** Study OS's big clock was drawn across its three columns, the status chips in Arena and Catppuccin landed in a window's title bar, and Lo-fi's music card sat on a floating window. Each widget now keeps its strip. When a window reaches that side of the screen, all the windows shrink together into the space left, so the layout keeps its shape. This applies to the big preview, the template tiles, the fanned cards and the device section's screens.
- **The 15-second trial waits while the window is hidden.** Round 2 found it went back to the old theme if you looked away. It now pauses when the window is minimised and says "Paused while this window is hidden." It picks up with the time that was left.

I also re-checked round 2's other open items in the app. Six are already fixed: Skip goes straight to the templates, the sidebar icons show their names on hover and focus, nothing sits under the cloud on any of the 23 pages at 720 × 480 at the top or the end of the page, no page scrolls sideways, there's one reset button, and the developer words are gone. Two are left: a theme still can't be applied to Windows until the native app builds, and the slow first load only happens on the dev server.

Checked: widget overlap was measured on all 7 templates in the preview, the tiles and the 16:9 device screens, at 1280 and 375. It was 0% everywhere (Study OS was 98% before). Ink & Paper keeps its full-height window. The new trial test failed before the fix. The full run passed 795, and the trial tests passed 13 after the review fixes. A fresh review passed it. I fixed its notes: the thin clock now has its space too, a widget only takes space when a window reaches its side, there's extra margin for the 16:9 screens, there's a guard against a range with no room, and the paused line now says why it paused.

Not checked: the real app window. The test fakes the browser's "hidden" signal. Whether the Windows webview sends it when the window is minimised, or covered by another app, waits for the native build.

## The landing page gets Catppuccin Mocha: template sync reads every theme format, 9 Dec 2026

The web prototype's `scripts/sync-templates.mjs` copied the desktop templates into the landing page, but it only took format 1 files and exactly six of them. It stopped on Catppuccin Mocha (format 3), so the landing page never showed it. Now:
- **The sync checks each file with the app's own schema.** It loads `src/schema/theme.ts` through the app's own Vite, so it takes what the app takes, formats 1 to 5 today and later ones as the app learns them. It still checks each wallpaper's name and checksum. It refuses two files with the same id, and it writes nothing unless every file passes. It works from any folder.
- **The landing page draws Catppuccin.** It has its own entry ("For coding after dark", tiled windows, the small status chips, so nothing covers the windows). The copy now says "Seven to start, all free." With an odd count, the last template tile spans both columns, picture left and name right, instead of sitting alone.
- **Backup:** `templates.js` isn't in git, so a copy from before the sync is in `Documents/crackedui-backup/templates.js.before-sync-v5`.

Checked: the sync ran clean with 7 files. Three breaks in a separate scratch copy were all refused with nothing written: a format 99 file, a wrong checksum, and two files with one id. In Chrome on the landing page at 1280 and 375, picking Catppuccin shows its wallpaper and purple accent, there is no sideways scroll and no console errors, and the arrow keys, Home and End move through all 7 tiles. The production build ships 7 templates and the new wallpaper. The web repo has no test suite. A fresh review passed it. I fixed three of its notes: the paths now come from the repo instead of the folder it runs in, a broken built-in template now gets a plain message, and duplicate ids are refused.

Not changed: the prototype app (`app.js`) keeps its own list of six templates with animated scenes, so it still has no Catppuccin. `assets/` holds both `tpl-study-dawn.jpg` and `tpl-study-os.jpg`. They are the same size, and only the second is used by the sync.

## First-run walkthrough 3, and two fixes from it, 9 Dec 2026

I walked the first run again after tonight's modules, from fresh profiles at 1280 and 1024 in dark and light. That included the Mac picker both ways, click sounds on and off, Power use, the accent finding, the Dark mode switch, one keyboard-only pass and one with reduce motion on. The write-up is crackedui/docs/research/first-run-walkthrough-3.md. There were no console errors and no sideways scroll in any walk. Two problems are fixed:
- **A widget covered a desktop shortcut in Catppuccin Mocha, and Screen fit didn't see it.** Screen fit now checks each shortcut at its grid place, counting a name that wraps to two lines, and offers to move the widget. When a shortcut meets something that can't move, it says to drag the shortcut on the Desktop page. Catppuccin's three shortcuts now sit in one row along the bottom-left. `resources/default-themes` is the source the web prototype's templates are generated from; its sync script wasn't run tonight.
- **The trial bar cut the theme name short.** It was capped at 560 px at every size; it's 720 px now. The longest name and the countdown each fit on one line at 1280, 1024 and 760.

One problem is left for Shimul, under Waiting on Shimul: which first-run question comes first.

Checked: 5 new tests in `src/screen-fit.test.ts`, including every template on the default screen and on every fixed screen shape at 150%. Each rule was broken once on purpose and caught (7 breaks), including putting the template back. The full run passed 792. After the review fixes, the affected files passed 79. In Chrome, Catppuccin's drawn shortcuts and widgets don't overlap. A fresh review failed the first version on five points, all fixed:
- The box was too short for a two-line name.
- There was no hint when a shortcut meets something that can't move.
- It said "shortcut" twice for a label that already ends in it.
- The write-up claimed width and mode pairs I hadn't walked.
- The write-up was missing "not checked" items.

## A living wallpaper comes back after sleep, 9 Dec 2026

Research pain point 10: after sleep, a driver update or a screen change, animated wallpapers go black or freeze until the app restarts. In CrackedUI the moving scene behaved the same way. The graphics chip reset took its WebGL context, and the scene stayed still until you switched themes.
- Now the still picture shows while the chip resets, and the scene starts again on a fresh canvas a second later.
- If the window is still hidden (often the case right after sleep), it waits until the window shows, so nothing is built for nobody.
- If the chip isn't back yet on that try, it tries again.
- More than 3 losses within a minute means the driver keeps failing. The scene then stays on the still picture rather than looping. Only recent losses count, so an app left open for weeks comes back after every sleep.
- Old contexts are given back once their canvas is gone. A lost one is never restored, because a fresh canvas takes over.

Checked: 3 new tests in `src/live-wall.test.tsx` (18 in the file) and the full suite, 789 passed. Each rule was broken once on purpose and caught. In Chrome at 1280 and 1024 px, the browser was made to drop the scene's real WebGL context 4 times in a row: the first 3 came back with a live context within 3 seconds, and the 4th stayed on the still picture, with no console errors. A fresh review failed the first version for 4 reasons, all fixed: old contexts could come back on detached canvases, a restart that found no chip gave up for good, the timer was never cleared, and restarts happened while the window was hidden.

## The Look check spots an accent from outside the theme, 9 Dec 2026

Research pain point 12: mixing parts makes a desktop look "off", and beginners can't say why. In Studio a part can unlink from the theme's colours and take its own, and a file from someone else can arrive that way too. The Look check now names an accent that matches none of the theme's colours, for example "The red accent on the dock matches none of the theme's colours, so it can look out of place." One press links it back to the theme's accent, as one undo step.
- A colour counts as the theme's when it sits within 30 degrees of hue of any palette colour. Greys never count as accents.
- A palette with many colours is left alone: Catppuccin gives each widget its own colour, and that's a choice. Every template passes.
- Only the parts that are off change; the rest keep their colours. A theme with no accent colour to link to gets "Pick its colour in Studio" instead of a button.
- Overlapping parts were already reported by Screen fit, so this check doesn't repeat them.

Checked: 6 new tests in `src/look-check.test.tsx` (22 in the file). Each rule was broken once on purpose and caught. One test helper changed a shared template and leaked into the next test; it works on a copy now. In the full run 783 tests passed; one timing test in `src/trial.test.tsx` missed under load and passes alone (12 of 12). In Chrome at 1280 and 1024 px, a red dock on Midnight City shows the problem, and a real click on the fix clears it, with no overflow and no console errors. A fresh review failed the first version: "quick settings's", fixed colour-name bands that flagged near-identical colours, and no hint when there's no fix. All three are fixed.

## Power use on the Dashboard, 9 Dec 2026

A common reason people drop desktop tools is that they slow the PC or drain the laptop. That's pain point 5 in the research: Wallpaper Engine games dropping frames, and handheld battery reports. The Dashboard's "How <theme> looks" list now has a Power use line.
- A theme with a moving wallpaper reads "Heavier. Likely to use more battery.", with the reason and a "Hold the wallpaper still" button. The button turns the app's Motion setting off, and "Let it move again" turns it back on.
- Widgets count as small jobs ("Light. Small updates now and then."). A still theme with no widgets reads "Light. Nothing moves on its own."
- The line says it's an estimate from what the theme does. The app that draws themes on the real desktop isn't built yet, so nothing is measured.
- It loads after the page, so the living wallpaper code stays out of the first load.

Checked: 4 tests in `src/theme-load.test.tsx` and the whole suite. Each rule was broken once on purpose and caught; one test checked nothing at first (the template had no taskbar) and was fixed. In Chrome at 1280 and 1024 px, a real click on the button holds the wallpaper still, saves that, and the line changes to Light, with no overflow and no console errors. A fresh review failed the first version for naming only the taskbar's blur, counting only the weather widget, and not saying it was an estimate; all three are fixed.

## Soft click sounds, 9 Dec 2026

Shimul asked for "something like asmr", then chose soft app clicks. The app's own controls now make small, warm sounds:
- a soft tap the moment a button goes down
- a light tick when you pick an option, a tab or a menu entry
- a short rising pair of notes when a switch or checkbox turns on, and a falling pair when it turns off.

The app makes them in code with Web Audio, so there are no sound files and nothing is downloaded. They peak between −29 and −35 dBFS and last 26 to 128 ms. One listener in `src/click-sounds.ts` hears every control, so no button needed changing. Settings has a Click sounds choice, on by default, and turning it off is remembered.

A switch only sounds once its state has really changed. That covers the dark mode switch, which changes inside a page transition, and stays quiet when it's released where it was. Enter and Space tap like a press, and a script's click stays quiet.

Checked: 4 tests in `src/click-sounds.test.tsx` and the whole suite. Each rule was broken once on purpose and caught; one test was strengthened when a break slipped through at first. In Chrome at 1280 and 1024 px, a real click on a button plays a tap, picking Off saves it and silences the next click, and the dark mode switch plays the falling notes going to light and the rising notes going back. A fresh review failed the first version on the switch timing, an unchanged switch, the first sound after opening and script clicks; all four are fixed.
Not checked: how it sounds on real speakers. The four sounds are recorded in a sample file for Shimul to listen to.

## A theme can say it was made for a Mac, 9 Dec 2026

Shimul agreed to the format change in the chat ("Yes, add macos"). The details are in `docs/format-v5-proposal.md`.
- A theme file may list `"macos"` next to `"windows"` under platforms. Only a theme that lists it moves to theme format 5, so every other file keeps the version it had. An older CrackedUI refuses a format 5 file with "made for a newer CrackedUI".
- The Themes page has a "Made for a Mac too" checkbox for the theme you're working on, with one undo step. Saved theme cards and the import review say "Made for Windows" or "Made for Windows and Mac".
- The Rust checker in crates/theme is still at format 1, so it refuses every format 2 to 5 file, `windows-and-mac` included. That's old debt and needs a PC where Rust builds. It doesn't know `"macos"` either, so a format 1 file that lists it is refused by both checkers; the new fixture `macos-on-format-1` guards that case.

Checked: new tests in `src/schema/theme.test.ts`, `src/themes.test.tsx` and `src/computer.test.tsx`, and the whole suite. Each new rule was broken once on purpose and caught. In Chrome at 1280 and 1024 px, saving a theme and then ticking the box marks it, with no overflow and no console errors. A fresh review passed and asked for the Rust and fixture changes above.
Not checked: the Rust tests, because Smart App Control blocks Rust builds on this PC.

## Dock drop zones stay off the Mac menu bar, 9 Dec 2026

On a Mac preview, while you drag the dock to the left or right, the zone that shows where it lands started on the menu bar. It now starts 8 px under the desktop area, the same gap it keeps on Windows. The fix is in `src/drag-parts.tsx`.

Checked: a new test in `src/computer.test.tsx` and the whole suite. Putting the old top back makes the test fail. In Chrome with real mouse drags, the left zone starts at the area's top plus 8 px on a Mac at 1280 and 1024 px. On Windows it sits where it did before.

## Leaving Your screen resets its scaling, 9 Dec 2026

On a Retina laptop, Your screen takes 200%. Switching to 16:9 kept the 200% and drew the preview at 960 × 540, so every part looked huge. Now a scaling that only Your screen offers goes back to 150% when you pick another screen. A scaling every screen offers, such as 125%, stays, and so does a 200% you chose yourself.

Checked: a new test in `src/screen-fit.test.ts` and the whole suite. Dropping the reset, or resetting every time, makes the test fail.

## Mac screens in the preview, 9 Dec 2026

The screen under each preview only knew Windows shapes and Windows scaling.
- The Screen menu now has four Macs: the 13-inch MacBook Air, 14-inch MacBook Pro, 24-inch iMac and 27-inch Studio Display. Pixel counts come from Apple's spec pages (apple.com/macbook-air/specs, /macbook-pro/specs, /imac/specs, /studio-display/specs, seen 9 Dec 2026).
- A Mac screen is drawn at 2×, the Retina setting, so a 14-inch MacBook Pro is 1512 × 982. The Scaling menu gives way to "Retina, drawn at 2×". On the 13-inch Air the line adds that its default setting fits a little more on screen.
- With Mac picked, the Macs come first in the menu. Picking a computer never changes the screen you chose. A first version switched it silently, and the review turned that down.

Checked: 2 new tests in `src/computer.test.tsx` and the whole suite. Each change was broken once on purpose and the tests caught it. In Chrome at 1280 and 1024 px, after picking Mac on the Dashboard, each Mac screen gives the preview the right shape (1.54 for the MacBook Pro, 1.78 for the iMac), with no overflow. One run logged a render error while the dev server reloaded files; three reruns came back clean.
Not checked: a real Mac. The 13-inch Air's default size, which Apple's spec page doesn't list.

## Every page speaks to Mac users, 9 Dec 2026

With Mac picked, How to use, Cursor, Sounds, Typography, Desktop and the Preview only note still talked about Windows.
- How to use explains each part the Mac way: Spotlight, Launchpad and Control Center for the Windows-only parts, the macOS tiling keys, and what each reach label means on macOS.
- Cursor says plainly that macOS has no supported way to change the system cursor, so a scheme stays in the preview there. The default is called "Mac default".
- Typography names the system font San Francisco on a Mac, and Sounds and the Desktop labels name the Mac's own.
- Desktop gives the Mac way to hide its own icons: System Settings, Desktop & Dock, then turn off Show Items: On Desktop under Desktop & Stage Manager. Source: Apple Support, "Change Desktop & Dock settings on Mac" (support.apple.com/guide/mac-help/mchlp1119/mac, seen 9 Dec 2026).
- The appearance switch says "Match macOS" on a real Mac. It follows the system the app runs on, whatever the previews are drawn for.
- The guide and sidebar tips mark Launcher, Start panel and Quick settings "Windows only" on a Mac, instead of "Drawn by the app". The Dashboard and Studio name the system font San Francisco there. On a Windows PC, the Typography card says its sample uses Segoe UI in San Francisco's place.

Checked: 5 new tests in `src/computer.test.tsx` and the whole suite. Each change was broken once on purpose and the tests caught it. In Chrome at 1280 and 1024 px with Mac picked, the five pages show no Windows wording other than the "Windows only" notes, with no overflow and no console errors.
Not checked: a real Mac. A fresh review failed the first round on 2 points (a missing font called Segoe UI on a Mac, Windows-only parts also labelled Drawn by the app); both are fixed.

## Pick your computer: Windows or Mac, 9 Dec 2026

Until now every preview was drawn as Windows, so a Mac user saw a taskbar and a Start button their Mac will never have.
- The Dashboard now opens with "Which computer is this for?": two large choices, each showing your theme drawn the way that system draws a desktop. The one you're on is marked "This computer". Once picked, it folds to one line with a Windows/Mac switch, so changing it later is one click. The choice stays on this computer and never goes into the theme file.
- Drawn as on a Mac: Apple's menu bar across the top, CrackedUI's bar sitting under it with no Start button, the Dock in Apple's frosted glass at the size and place your theme sets, and red, yellow and green buttons on the app's windows. A clock at the top moves down to clear both bars. No Apple logo or app icons: plain shapes stand in.
- Pages for parts a Mac doesn't have (Launcher, Start panel, Quick settings) say "Windows only", name what a Mac uses instead (Spotlight, the Dock and Launchpad, Control Center), and draw their preview as Windows. The Dock, Taskbar and Window style pages get Mac notes, and hints say macOS instead of Windows.

- Drawn as on a Mac, every desktop part sits in the area under the two bars, the way macOS keeps that strip clear, and dragging measures from that area, so a part lands where it's dropped. The full-size view offers only the apps there, and the Dock, Cursor, Wallpaper, Typography and Layouts texts use Mac words. Nothing claims CrackedUI changes Apple's Dock or menu bar.

Checked: `src/computer.test.tsx` (11 tests) plus the whole suite. Each check was broken once on purpose and the tests caught it. In Chrome at 1280 and 1024 px with real mouse events, on a Mac preview: the dock is the part under the pointer, a clock dragged 40 px left and 30 px down moves exactly that, a second 5 px drag moves 5 px with no jump, and the dock drops onto the left edge. A first fresh review failed on 5 points (parts under a full-size layer couldn't be dragged, the clock jumped, parts sat under the bars, Windows wording, one Tab stop); all are fixed and a second review passed.
Not checked: a real Mac. Apple's menu bar and Dock are drawn from memory of macOS Sequoia, not measured.

## Keys named the way your keyboard prints them, 9 Dec 2026

On a Mac, the app said "Ctrl+Z" where people press ⌘Z, and the shortcuts list stopped at the clock and dock.
- On a Mac, every key the app names uses Mac symbols: ⌘K on the search button, ⌘Z and ⇧⌘Z in the Undo and Redo tooltips and messages, ⌥ Option in the drag hint. Windows keeps Ctrl and Alt. Screen readers hear "Command", not a symbol.
- The shortcuts list (press ?) now covers today's Studio keys: moving every part, the right-click menu, Alt while dragging, and Escape to put a dragged part back. Rows for a key one system lacks show only there: Windows gets the menu key and Shift+F10, a Mac gets Control-click.
- Searching the list for "cmd z" finds Undo on a Mac.
- On a Mac, the Layouts page gives macOS tiling tips (Fn Control with an arrow key, the green button) instead of the Windows Snap keys. Source: Apple Support, "Mac window tiling icons & keyboard shortcuts", macOS Sequoia 15 and later.

Checked: `src/keys.test.ts` and `src/shortcuts.test.tsx`, run as Windows and as a Mac. Each check was broken once on purpose and the tests caught it. In Chrome with a Mac user agent: the search button reads ⌘K, Undo is ⌘Z and Redo is ⇧⌘Z, and the sheet shows ⌘ and ⇧; as Windows it shows Ctrl. A fresh review failed the first round on 4 points (three messages still said Ctrl, Shift+F10 offered on a Mac, symbols with no spoken name, Windows tips on a Mac); all are fixed.
Not checked: a real Mac, VoiceOver.

## Right-click a part for quick actions, 9 Dec 2026

The common jobs on one part (centre it, copy it, move the dock to another edge) meant finding the right setting first.
- In the Studio, right-click the clock, a widget, the dock or the taskbar. The menu offers what fits that part: centre it across the screen, duplicate or remove a widget, move the dock or taskbar to another edge. Each choice is one undo step with its own Undo note, such as "Duplicated the calendar widget".
- A duplicate lands just below the original and its settings open.
- Keyboard: Shift+F10 or the menu key opens the menu for the picked part. Arrow keys, Home and End move through it, and Escape closes it and returns to the preview.
- Ctrl+click on a Mac opens the menu instead of starting a drag.
- At 8 widgets, Duplicate is greyed out and says why, and a screen reader can still reach it to hear the reason.
- In Windows High Contrast, the focused item gets an outline.

Checked: 14 tests in `src/part-menu.test.tsx` plus a High Contrast check in `src/css-rules.test.ts`; each check was broken once on purpose and the tests caught it. In Chrome at 1280 x 800 and 1024 x 700, right-clicking the calendar opened its menu inside the preview, Duplicate added a fifth widget and opened its settings, the dock's menu offered only the other two edges, Escape returned focus to the preview, and Shift+F10 opened the dock's menu. No console errors. A fresh review failed the first round on 5 points (High Contrast focus, Mac Ctrl+click, an unreachable disabled item, an empty menu left behind, weak tests); all are fixed.
Not checked: the real app window, VoiceOver and Narrator.

## Parts line up as you drag them, 9 Dec 2026

Placing a widget exactly in the middle, or level with the dock, took guesswork.
- While you drag the clock or a widget, it lines up with the screen's centre and with the edges and centres of the other widgets, the clock, the dock and the taskbar. It snaps when it comes within 12 px of a line, and a thin accent line shows what it lined up with.
- Hold Alt (Option on a Mac) to place it freely.
- Escape during a drag puts the part back where it was, with nothing left to undo or redo. Arrow keys wait until the drag ends.
- The Studio's clock and dock now drag through the same code as everything else, so they behave as they do on their own pages.

Checked: 21 tests in `src/drag-parts.test.tsx`; each new check was broken once on purpose and the tests caught it. In Chrome at 1280 x 800 and 1024 x 700, a widget dragged near the dock lined up with its edge and showed the line, Alt turned snapping off, and the clock still moved with the right Undo note. No console errors. A fresh review failed the first round on 5 points (a line left behind after a quick release, no Escape, arrow keys clashing, a redraw every frame, unclear copy); all are fixed.
Not checked: the real app window, Option-drag on a Mac.

## In the Studio, clicking a part opens its settings, 9 Dec 2026

The hint said "Click a part to edit it", but the Studio only had Wallpaper, Dock, Clock and Colours. Clicking the taskbar, a widget or a shortcut did nothing.
- New parts in the Studio: Taskbar, Widgets, Desktop shortcuts and Edge shell. Each uses the same settings as its own page, so nothing is kept twice.
- Click a part on the canvas and its settings open, with the same outline the dock and clock already had. Clicking the side bar opens Edge shell.
- The click also focuses the canvas, so the arrow keys move what you clicked straight away: a widget by 1 px (10 with Shift), a shortcut one place on its grid, the taskbar to the top or bottom. Each press is one undo step, with its name.
- A shortcut moved by the keyboard stops at the last column and row that fit on the screen.
- Removing the widget you're editing says "That widget was removed" and waits for you to pick another. Before, it opened the next widget's settings with its Remove button in the same spot.
- The part tabs wrap onto a second line instead of scrolling sideways.
- Fixed from the drag review: the hint names only parts the theme shows, a shortcut drawn away from its stored place (its row no longer fits) moves from where you see it, one drag at a time, and a widget re-pins as it moves, so letting go is announced once.

Checked: 15 tests in `src/drag-parts.test.tsx`. Each fix was broken once and the tests caught it. In Chrome at 1280 x 800 and 1024 x 700, clicking the calendar, a shortcut and the taskbar opened the right settings, the arrow keys moved them with no extra focus step, and the Undo note named each move, with no console errors. Two fresh reviews failed earlier rounds on 10 points between them; all are fixed.
Not checked: the real app window.

## Everything in the preview drags, in the Studio too, 9 Dec 2026

Asked by Shimul: "inside the Studio I can't move everything inside the preview." Before, the Studio moved only the clock, the dock and the taskbar.
- Widgets now drag anywhere in the Studio, as they already did on the part pages.
- Desktop shortcuts drag on every preview and snap to the nearest place on their grid. A shortcut dropped on another one swaps places with it.
- One shared drag (`src/drag-parts.tsx`) serves the part pages and the Studio, so a part moves the same way wherever you drag it. The Studio's own taskbar drag code is gone.
- The Undo note names the drag: "Moved the calendar widget", "Moved the Studio shortcut". Before, a widget drag said "Widgets changed", because the note was worded the moment the pointer was let go, before the widget landed.
- The hint under each preview lists what drags in that theme: "Drag the clock, a widget, a shortcut, the dock or the taskbar to move it."

Checked: 7 new tests in `src/drag-parts.test.tsx`, covering the grid maths from two corners, a shortcut swap, staying on the grid, the Studio and a part page, and the Undo note's words. Each piece was broken once and the tests caught it, except the selector that skips empty places, which a second check also covers. Real mouse drags in Chrome at 1280 x 800 and 1024 x 700 moved the calendar widget and the Studio shortcut, left the inspector on the part it was on, and showed the right Undo words, with no console errors. The taskbar still drags in the Studio and on its page.
Not checked: the real app window.

## Pick each quick settings icon on the taskbar, 9 Dec 2026

Asked by Shimul: the taskbar showed Wi-Fi, volume and the rest as one fixed group. He wants to choose each icon and its order, inside Quick settings too.
- The Taskbar page has a new list, "Quick settings icons on the taskbar", with all 10 icons. Tick the ones you want and set the order. The list shows while Quick settings is ticked in "What's on the taskbar".
- The Quick settings panel keeps its own buttons. Its Buttons list now drags by a handle too, like the other two lists.
- All three lists share one component, `src/pick-list.tsx`: checkboxes, drag handle, arrows, announcements, and a theme change only when the order really changes.
- Until someone picks, the taskbar shows the panel's buttons as before: the first four on a bar, all of them as pills. The new optional field `trayIcons` is format 4, with a refused file for an icon listed twice.
- Undo and Compare name it: "Bluetooth icon added to the taskbar", "Taskbar icons reordered".

- "Match Quick settings" takes the pick back out of the file, so the icons follow the panel again and the theme can drop back below format 4.
- With no icons ticked, the taskbar still shows the Quick settings button, in both looks.

Checked: 3 new tests plus more checks in `src/taskbar-items.test.tsx`. Each new piece was broken once and the tests caught it. Real mouse drags in Chrome at 1280 x 800 and 1024 x 700 ticked Bluetooth, dragged it to the front of the taskbar, and reordered the panel's buttons, with no console errors. A bar holding search and all 10 icons still fits at 1024 px. A fresh review failed it on 5 points: an empty bar, no way back to the panel's icons, copy that was wrong with the panel off, a second drag starting during the first, and Compare listing icons nobody can see. All 5 are fixed, and Escape now cancels a drag.

Also on 9 Dec, asked by the night shift: the drawn window's close button carries `data-item="close"`, and the drawn Start panel's placeholder shapes get an outline in Windows High Contrast, which drops their background colour. Checked with forced colours emulated in Chrome: 45 shapes outlined.
Not checked: the real app window.

## The taskbar drags to an edge, and you choose what's on it, 9 Dec 2026

Asked by Shimul: the same drag as the dock for the taskbar, and a place to choose what goes on the taskbar and what doesn't.
- Drag the taskbar in any part page's preview or in the Studio. It goes to the top or bottom, whichever half you let go in, with a dashed drop zone while you drag. Start, and Quick settings while it sits by the taskbar, follow it. A top clock moves below a top taskbar, as the Position control already did (that code now lives in `src/taskbar-edge.ts`, shared by all three).
- The Taskbar page has "What's on the taskbar": the start button, search, apps, quick settings and the clock. Tick or untick each one. Reorder with the drag handle or the up and down arrows, which are named for screen readers and keep focus. Each change is announced.
- Both looks draw from the list. Items before the apps sit on the left and items after them on the right. A theme without the list draws exactly as before. The new optional field `items` is format 4 (see docs/format-v4-proposal.md). Two new refused files cover a repeated item and a version 3 file with the list.
- The change note names it: "Taskbar moved to the top", "Search added to the taskbar", "Taskbar items reordered". With Apps unticked, "Centre the icons" and "Show app names" are hidden.
- Each taskbar item carries `data-item` (start, apps, tray, clock, search) for the polish session's clickable preview.

Checked: 9 new tests in `src/taskbar-items.test.tsx`. Each of the 14 pieces they guard was broken once and seen to fail, except a 4 px drag threshold that turned out to be unneeded and was taken out. Real mouse drags in Chrome at 1280 and 375 px moved the taskbar down and up on the Taskbar page and down in the Studio, and moved Clock to the top of the list. A theme without the list draws the same markup as the old build, apart from two wrapper groups, and looks the same in a screenshot. A fresh review failed it on 5 points: rows landing one place too far when dragged down, a look switch named as a reorder, text selection and a second finger in the Studio drag, controls that did nothing with Apps off, and an empty undo step after dragging a row back. All 5 are fixed and tested.
Not checked: the real app window, and the Rust checker (it stays at format 1).

## Sliders are 24 px tall to press, 9 Dec 2026

- Accessibility audit 2 (row 7) found the sliders 20 px tall, under the 24 px a pointer target needs (WCAG 2.5.8). Every slider in the app is the one in `src/scrub.tsx`, so one line in `src/App.css` makes them all 24 px. The track and thumb look the same and stay centred; only the area that answers a press grew.
- `src/css-rules.test.ts` reads the height from the stylesheet and fails under 24 px.

Checked: in Chrome the sliders on Studio, Quick edit and Widgets measure 24 px, and Studio's Dock panel looks as before with rows no taller. The test passes at 24 px and fails when set back to 20.

## Sidebar labels at the 12 px floor, 8 Dec 2026

- The sidebar's section headings (Home, Create, Parts and the rest), the saved-themes count, "Coming soon", Ctrl K, the folded rail's Menu label and its count badge were 9 to 11 px. They're all 12 px now, the app's smallest size. Each heading's line height was set to 16 px, so the sidebar's list got 3 px shorter (932 to 929 px at a 720 px tall window) instead of taller.

Checked: in Chrome at 1280 x 720 no sidebar text is under 12 px, and in the folded rail at 800 px the Menu label fits its button (30 px in 31) and the count badge stays inside the rail. A new test fails if any size under 12 px comes back in App.tsx; it was seen failing with the Menu label at 10 px.

## The app window gets a security policy, 8 Dec 2026

- The plan said to set a Content Security Policy before the app handles files, and it imports them now. `src-tauri/tauri.conf.json` had `"csp": null`. It now allows scripts, styles, fonts and sounds from the app itself only, plus `blob:` pictures and sounds the app makes from your own files and `data:` pictures for the glass effect. No inline styles: the Dashboard tile's one `<style>` tag moved into App.css. Fetches go to the app, `blob:` and `https:`, because a shared widget can come from any https:// link. No frames, plug-ins, workers or form posts. This is a second wall behind the theme format, which already can't hold code: even if something slipped through, a script it injected wouldn't run.
- Zod, the theme checker, used to test once whether it may run generated code. Under the policy that test is blocked and logged, so `src/zod-setup.ts` turns the test off, and every file that makes schemas imports it first. The browser now checks themes the same way the app window will.
- A shared widget file with a problem no longer shows the checker's words ("widget.style.radius: Too big"). It says which part is wrong, for example "It has settings this app can't read, in its colours, corners or font, so it wasn't added. Nothing in it was run."

Checked: a production build with the exact policy from tauri.conf.json opened in headless Chrome on all 24 pages, with no blocked request and no console error. An injected script and a picture from another site were blocked. The first policy blocked reading your own pictures back on export (`fetch` of a `blob:` address, so the export would have left them out); `blob:` was added, and the same fetch was seen failing before and working after. New test: every file that uses zod imports the setup first, and it fails by name when one doesn't. The widget wording test fails when the old text comes back. A security review (Opus) found the export problem independently and four smaller points: inline styles, unused `data:` for sounds and fonts, and a test that missed other ways of importing zod. All are fixed, and all 24 pages were walked again under the stricter policy with nothing blocked. Full suite: 673 pass.
Not checked: the real app window. Tauri can't build on this machine (Smart App Control), so Tauri's own script hashes, its IPC address and the dev policy are untested there.
For later: index.html's inline light/dark script stays allowed only because Tauri adds its hash when it builds (v2.tauri.app/security/csp, read 8 Dec 2026). A browser given the same policy blocks it, so a meta-tag test must add the hash by hand, as the check above did. A library that adds a `<style>` element while running would be blocked in the app, so a new dependency needs the 24-page walk again.

## Picking a template answers faster, 8 Dec 2026

- A living wallpaper now starts 600 ms after a switch, once the new wallpaper has spread out, instead of before the click's first frame. Making its WebGL context and shaders took 50 to 150 ms, and React runs effects before a click paints, so every template pick waited on it. The still picture shows during the wait and the scene fades in over it, as before. A colour or Motion change made during the wait is the one the scene starts with, and a second switch before the wait ends never builds the first scene at all.
- Measured in headless Chrome on a production build, Quick edit, median time from click to first frame (5 runs before, 3 after): all switches 134 to 95 ms, leaving out Catppuccin Mocha 129 to 78 ms, switching back to a template already seen 97 to 50 ms.
- Still slow: starting the Catppuccin Mocha scene blocks for 0.5 to 1 s in headless Chrome. The time moves between creating the context and drawing from run to run, so it looks like the graphics process is busy rather than one slow line of code. It now happens after the switch has painted, but it needs checking on a real graphics card in the app window.

Checked: one new test (no context before the wait ends, a switch during the wait builds nothing, the colour picked during the wait is used), broken twice on purpose (no wait, and the colour from the moment of the click) and failing both times. The 14 existing tests pass with the helper stepping past the wait. In Chrome the scene's canvas stays hidden at 100, 400 and 900 ms and shows at 1.6 s. Fresh review: PASS.

## A broken theme file says what's wrong in plain words, 8 Dec 2026

- A theme file that can't be opened used to show the checker's own words, like "metadata.name: Too big" or a JSON column number. Now it says what's wrong in a sentence, for example "It's empty", "Its text isn't saved as UTF-8, the only kind a theme file can be" or "It has settings this app can't read, in its colours, fonts and sizes". A file saved with a byte-order mark is told how to save it instead. Shared bundles say the same, through the theme-sharing session's change to bundle.ts. Every refusal ends with "Nothing in it was run." A theme made for a newer CrackedUI says to update. Developer tools still shows the exact checker output for theme authors.
- A theme name longer than 40 characters is shortened, and the review sheet says so before you keep it. Before, the long name alone refused the whole file. The check itself is unchanged, so it still matches the Rust checker.
- When a row is too narrow for a slider and its label side by side, the slider's value now shows beside the slider instead of over the label's hint.

Checked: 10 new tests. The name shortening and the beside-the-slider check were each broken once on purpose and seen to fail. In Chrome, with a squeezed row, the value pill sat beside the slider and clear of the hint. A fresh review found a garbled sentence for an unknown setting, inaccurate words for empty files, byte-order marks and other encodings, and the shortened-name note missing for bundles. All are fixed. Full runs: 655 pass. Tests in a11y, trial, widgets and look-pass9 timed out under load in some runs and pass alone.

## A bottom bar on phones, 8 Dec 2026

- Under 640 px wide, the 56 px icon rail is gone. A bar along the bottom holds Dashboard, Quick edit, Studio and Themes (with the saved count), plus Menu. The page you're on has a soft accent pill behind its icon.
- Menu slides the full sidebar in from the left, with its search, folding sections and the Appearance switch. It is a proper dialog: focus moves into it, Escape or a tap beside it closes it, and picking a page closes it and puts focus on the new page's title.
- Pages get room at the bottom so the bar never covers their last line, and the cloud helper sits above the bar. Without the rail, the preview on a 375 px phone is 303 px wide instead of 241.
- With reduced motion, the drawer fades instead of sliding. In High Contrast, the current tab gets an outline.

- The "not being saved" alert and the change notes sit above the bar. The drawer's rows are 44 px tall, as a finger needs. Turning a tablet past 640 px with the menu open no longer brings the menu back by itself, and Ctrl+Z doesn't change the theme behind an open menu.

Checked: 5 new tests (the bar, the drawer and its closing, the page you're on, turning past 640 px). Two were broken on purpose and seen to fail. Screenshots at 375 px in dark (closed and with the menu open) and in light on Themes. Chrome confirmed the drawer is modal, focus lands on its close button, and its rows measure 44 px. A fresh review found the toasts under the bar, the menu reopening after a turn, a Ctrl K button that did nothing in the drawer, the page you're on not closing it, and rows too small to tap. All are fixed. Not done: the safe area at the bottom of notched phones only applies once the page asks for it (viewport-fit), which waits for the phone app.

## The desktop takes the stage on wide windows, 8 Dec 2026

- On Studio and Quick edit, and on every other page that shows your desktop, the preview now grows with the window. Before, every page stopped at 1120 px, so the preview stayed about 700 px wide on any screen. At 1920 × 1080 it is now 1116 px wide on Quick edit and up to about 1260 px on Studio, with the settings in a 360 px column beside it.
- The preview stays pinned while the settings scroll, and its width is held to what the window's height can show. On a short, wide window (1600 × 700 was checked), the whole pinned column, with its screen row and buttons, stays on screen.
- When the window's height holds the preview back (1920 × 1080 is one such window), the width left over widens the settings column, so the preview stays lined up with the page title. It never opens an empty strip between the preview and the settings, which was 140 px wide on Quick edit before this fix. At 375 px the edit bar's theme name now wraps instead of being cut off.
- Text pages (Settings, How to use, Themes, Developer tools) keep 1120 px so their lines stay easy to read. Every page now starts at the same left edge, so moving between them never shifts the page sideways.

Checked: 11 new tests for which pages get the stage (one failed on purpose before the part pages had it). Measured in Chrome at 1280 × 800, 1440 × 900, 1600 × 700, 1920 × 1080 and 2560 × 1080: the preview size, the pinned column's bottom edge after scrolling, no sideways scroll, and the shared left edge (272 px on Settings and Studio). A fresh review found that Quick edit's pinned column could run off a short window and that the page shifted sideways between page types. Both are fixed. The night shift then found the empty strip at 1920, and it's gone: the space between preview and settings is now the normal 20 to 24 px gap at 1440, 1920 and 2560 on all six preview pages, and the preview starts at the same left edge as the title.

## Things that open on top of a page, pass 12, 9 Dec 2026

Seven things: the Ctrl K search (with results, with no match and with a long query), the keyboard shortcuts list, the cloud's chat, View full size, the 15-second trial with its countdown, the change note with Undo, and the storage warning. Walked at 375 and 1280 px in dark, light, High Contrast dark and High Contrast light, and again with reduced motion. For each one the script checks where focus lands, that Escape closes it, where focus goes back to, text size, target size and the phone bar. Findings, before any change:

| What's off | Where | Fix |
|---|---|---|
| The Esc key cap, the group names ("Actions", "Pages") and the hints beside a result ("?", "Built-in helper") are 11 px. Results are 13.5 px and the line at the bottom 12.5, sizes used nowhere else | Ctrl K search | 12 px, results 13 px |
| In High Contrast the picked result has no mark. Its fill is dropped and nothing takes its place, so the arrow keys seem to do nothing | Ctrl K search | The system outline a picked radio gets elsewhere |
| "Built in, no AI yet" is 11 px. Messages and the box you type in are 13.5 px | Cloud chat | 12 px, messages and box 13 px |
| The Undo under a reply is 23 px tall | Cloud chat | 24 px or more |
| The seconds left inside the countdown ring are 11 px | Trial | 12 px |
| The change note lands on the storage warning and hides part of it, at both widths | Change note | The note sits just above the warning while it shows |
| Found by the review: the first fix let the note drop back onto the warning while it faded out, and kept it in place when the warning grew a line ("Copied.") | Change note | It keeps its raised place while it fades, and moves up when the warning grows or the window changes |
| Found by the review: the hover card beside a sidebar link uses 10.5, 11.5 and 12.5 px | Sidebar hover card | 12 px, its description 13 px |
| Kept as is | The one confirm step is the review sheet you see when you import a theme ("Nothing is saved until you keep it"). It passed: focus goes in, Escape closes it and focus comes back, and nothing in it is under 12 px except the clock in its scaled preview. Start over and removing a theme act at once and offer Undo, which pass 10 covered. The "Preview only" pop-up opens, closes on Escape and gives focus back. The Dashboard drawer belongs to the desktop preview and is drawn at its scale. The storage warning itself lives in `App.tsx`, the builder's file. The note finds it by its role and position class, and a `data-` name there would be sturdier. The chat leaves the page usable on purpose, so it holds no focus trap. Escape closes it while focus is in the chat. After a trial the template tile is drawn again, so focus goes back to the new "Try" button with the same name | |
| Checked and fine | Focus moves in and comes back for the search, the shortcuts list, the chat, View full size and the trial. Escape closes each one. Nothing sits on the phone bar at 375. A long query stays on one line and the result shortens with an ellipsis. A query with no match offers "Describe it" instead of an empty list. The shortcuts list says when nothing matches | |

| How it was checked | Result |
|---|---|
| Vitest (`src/look-pass12.test.tsx`, 5 tests): The search with results and with no match, and its picked result as the arrow keys move it. The chat after a reply. The trial. The change note when the warning comes while it shows, when the warning grows and while the note fades. The hover card's sizes | pass |
| Each fix fails a test when it is undone | mutation run, 18 rules, all caught |
| Full suite, types, build | 679 passed, 1 skipped, `tsc -b` clean, build passes |
| Before and after shots at 375 and 1280, dark, light, High Contrast dark and light, and reduced motion, taken one at a time | Headless Chrome, no console errors. Nothing under 12 px and no half sizes in any overlay. In High Contrast the picked search result draws a 2 px system outline inside its row. The change note no longer touches the warning. The hover card did not open on a scripted hover, so its fix rests on the test |
| Fresh review, 9 Dec 2026: FAIL with 2 must-fix and 3 should-fix findings, all fixed: the note dropping while it faded, the review sheet and hover card missing from this entry, the note not following a growing warning, tests that missed those cases, and the missing checks table | |

## Describe it, Widgets, Developer tools and the Studio settings look pass, pass 11, 8 Dec 2026

Describe it, Widgets, Developer tools, and the settings column of the Studio with each of its four parts picked (the canvas is left out). Walked at 375 and 1280 px in dark, light, High Contrast dark and High Contrast light, and again with reduced motion, with the same script as pass 10. Findings, before any change:

| What's off | Where | Fix |
|---|---|---|
| The checks a theme needs ("wallpaper.static", "component.dock") and each file's fingerprint are 11 px, below the 12 px floor | Developer tools | 12 px |
| The "off" beside Clock in the part picker, shown when the clock is turned off, is 11 px | Studio | 12 px |
| The space between the preview and the settings is 20 px, Quick edit's is 24, so the preview changes size from one page to the next | Describe it, Widgets | 24 px, like Quick edit |
| The box you type a phrase into uses 13.5 px text, the only size of its kind in the app. Everything around it is 13 | Describe it | 13 px |
| Found by the review: in High Contrast the picked widget kind looks like the others, because its border colour and fill are dropped and no outline takes their place | Widgets | The system outline a picked radio gets elsewhere |
| Found by the review: the Studio has the same 20 px gap. Only its column width is tied to the canvas, not the gap | Studio | 24 px |
| Kept as is | The Studio's settings column stays 320 px, because the canvas sizes itself from that width in `App.css`, which is the builder's. Developer tools has no preview, so its 340 px column and 16 px gap follow its own layout. In "Colours and fonts" the rows are named by the theme's own token names ("accent", "ui", "md"), since a theme can hold several of each. Under a colour sits its value; under a font or a corner, what it is. The phrase groups in Describe it ("Templates", "Dock") are 12 px labels over their chips, not card headings. On a phone the theme file and the Studio's part picker scroll sideways, as they should. "Manage pictures" is under 24 px but sits in a sentence | |
| Checked and fine | High Contrast: the picked Studio part keeps a system outline. Reduced motion: nothing slides or fades. The preview's clock only changes its digits once a minute. Every card heading on the four pages is the shared 13 px | |

| How it was checked | Result |
|---|---|
| Vitest (`src/look-pass11.test.tsx`, 7 tests): Developer tools' checks and fingerprints. The Studio with the clock off, then each of its four settings columns. The picked widget kind's High Contrast outline, which moves with the pick. The 24 px gap on Describe it, Widgets and the Studio. The phrase box's size, with no half sizes left on the page | pass |
| Each fix fails a test when it is undone | mutation run, 9 rules, all caught |
| Full suite, types, build | 672 passed, 1 skipped, `tsc -b` clean, build passes |
| Before and after shots at 375 and 1280, dark, light, High Contrast dark and light, and reduced motion | Headless Chrome, no console errors. Nothing under 12 px on the four pages or in any Studio settings column. In High Contrast the picked widget kind now draws a 2 px system outline and the others none. In light and dark nothing changes |
| Fresh review, 8 Dec 2026: FAIL with 5 should-fix findings, all fixed: the widget kind in High Contrast, the Studio gap, three lines of this entry that said more than the code shows, the missing checks table, and tests that only looked at the first Studio column | |

## Dashboard, How to use, Files and Community look pass, pass 10, 8 Dec 2026

Four pages: the Dashboard, How to use, Files (with the built-in pictures and an empty "Your pictures"), and the three Community pages, which are all one "coming soon" page (Marketplace stands for them). Walked at 375 and 1280 px in dark, light, High Contrast dark and High Contrast light, and again with reduced motion, with the same script as pass 9. Findings, before any change:

| What's off | Where | Fix |
|---|---|---|
| The labels that say how far a page reaches ("Native", "Drawn by the app", "Preview only", "In the app", "Coming soon") are 11 px, below the 12 px floor | How to use, twice, and the Community pages' badge | 12 px |
| The "Wallpaper now" badge on the current picture is 11 px | Files | 12 px |
| On a phone the page's cards start 16 px from the edge while its title starts 32 px in, so the left edges don't line up. Every other page keeps 32 px | How to use | 32 px, like the other pages |
| The page names in each section list are about 21 px tall and stand alone, and the small page buttons under each step are 22 px | How to use | 24 px tall targets, with the rows' spacing unchanged |
| Found by the review: the Undo that appears after deleting a picture is about 20 px tall, and it is where focus goes. Themes and Settings use the same Undo, missed in pass 9 | Files, Themes, Settings | 24 px tall, with the message line's height unchanged |
| Kept as is | "Your pictures" and "Comes with the app" are 15 px, like "Your library" on Themes: titles over a grid, not card headings. A step's title on How to use is 14 px, a step above the 13 px text under it. "Quick edit", "Studio" and "Settings" in "What works today" are under 24 px, but they sit inside sentences. How to use is capped at about 1,000 px wide at 1280, which keeps its long lines readable. The Community note box has small corners: it is a note, not a card. The Dashboard was looked over in pass 6 and has nothing new | |
| Checked and fine | High Contrast: the badges and the "Wallpaper now" label stay readable, with the browser's solid backing over the pictures. Reduced motion: nothing on these pages moves. Nothing runs past the edge at 375. Nothing on the Dashboard is under 12 px | |

| How it was checked | Result |
|---|---|
| Vitest (`src/look-pass10.test.tsx`, 4 tests): How to use with nothing under 12 px, its body lined up with its title, and every page link a 24 px target that keeps its row's height; a real picture added and deleted on Files, a theme removed on Themes and Start over on Settings, each Undo a 24 px target; the Community badge and "Wallpaper now"; the Dashboard as a guard | pass |
| Each fix fails a test when it is undone | mutation run, 11 rules, all caught |
| Full suite, types, build | 663 passed, 1 skipped, `tsc -b` clean, build passes. Two earlier runs each timed out one test (a live wallpaper test and an accessibility test) while the builder was editing and screenshots ran. Both pass alone and in the clean run |
| Before and after shots at 375 and 1280, dark, light, High Contrast dark and light, and reduced motion | Headless Chrome, no console errors. Nothing under 12 px on any of the four pages, nothing past the edge, and How to use now starts at 32 px like its title |
| Fresh review, 8 Dec 2026: FAIL with 1 must-fix, the small Undo on Files, now fixed on all three pages. Its test notes were taken: the Undo is checked after a real delete, and the page links are checked for keeping their row's height. Left as is: the size check reads sizes written as px, which is how this app writes every text size | |

## Themes and Settings look pass, pass 9, 8 Dec 2026

The Themes page, empty and with three saved themes (one with two earlier versions), and Settings with the diagnostics text open. Walked at 375 and 1280 px in dark, light, High Contrast dark and High Contrast light, and again with reduced motion, with a script that reads every text size, heading, small target and edge. Findings, before any change:

| What's off | Where | Fix |
|---|---|---|
| The theme cards stretch to the tallest card in their row. Open "What's inside" or the earlier versions on one card and the cards beside it turn into tall empty boxes | Themes, library grid at 1280 | Each card as tall as what it holds |
| "Working on it", the note under the earlier versions and the "Not saved yet" badge are 11 px, below the 12 px floor | Themes | 12 px |
| On a phone a long name in "Built with open-source software" wraps, its licence drops to the next line, and entries sit 4 px apart, so one entry runs into the next | Settings, About | A line between entries and the spacing of the shortcut list beside it: 4 px between a name and its wrapped licence, 16 px to the next entry |
| Found by the review: "Show changes" and "Open this version" are bare 12 px text, about 16 px tall, side by side on a phone | Themes, earlier versions | 24 px tall targets with a little room on each side |
| Found by the review: the licence links and "Open Themes" are about 19 px tall and stand on their own, not inside a sentence | Settings | 24 px tall targets, with the rows' spacing unchanged |
| Kept as is | "Your library" is 15 px where card headings are 13: it is the title over the whole grid, not a card's heading. A saved theme's name is 14 px: it names the item, like a file name. The "Pick a template" link is under 24 px tall, but it sits inside a sentence, where the size rule doesn't apply. The two headings inside About are 13 px medium in the main text colour, a step quieter than a card's heading. Page padding is 32 px at 375, the same as the other main pages. This pass covers the page itself. The sidebar's 11 px labels are the builder's | |
| Checked and fine | High Contrast: the picked appearance and effect keep a system outline, and the browser puts a solid backing behind the "Not saved yet" text, so it stays readable over the picture. Reduced motion: nothing on either page moves. Nothing runs past the edge at 375. Settings' cards all use the shared card and its 13 px heading | |

| How it was checked | Result |
|---|---|
| Vitest (`src/look-pass9.test.tsx`, 3 tests): the empty page's badge. Three saved themes with one opened and its versions shown, nothing under 12 px at any size written as px, the grid that doesn't stretch, the two version buttons tall enough. Settings' list spacing, its licence links pointing at their files, and the link sizes | pass |
| Each fix fails a test when it is undone | mutation run, 12 rules, all caught, including a 10.5 px size the first version of the test missed |
| Full suite, types, build | 658 passed, 1 skipped, `tsc -b` clean, build passes. One run timed out a welcome test while screenshots ran beside it. It passes alone and in the next full run |
| Before and after shots at 375 and 1280, dark, light, High Contrast dark and light, and reduced motion | Headless Chrome, no console errors. Nothing under 12 px on either page. With one card open, the others keep their own height. At 375 each open-source entry sits between two lines, its licence 4 px under its name |
| Fresh review, 8 Dec 2026: FAIL with 5 should-fix findings, all fixed: the two version buttons and the Settings links were small targets, the list didn't match the shortcut list's spacing, and two lines of this entry said more than the code shows. Its notes on the tests were taken too: they now catch any px size under 12 and check the licence links | |

## Review sheet and slider look pass, pass 8, 8 Dec 2026

The two new pieces: the sheet a theme file opens in (`src/import-sheet.tsx`) and the shared slider with its value bubble (`src/scrub.tsx`), plus the segmented control's thumb. Walked at 375 and 1280 px in dark, light, High Contrast dark and High Contrast light, with a script that opens a good file and a broken one, focuses the slider at both ends and the segmented control, and reads every text size, heading and edge. Findings, before any change:

| What's off | Where | Fix |
|---|---|---|
| The number in the slider's bubble is 11 px, below the 12 px floor | `scrub.tsx` | 12 px |
| The file names under "What it carries" are 11 px | `import-sheet.tsx` | 12 px. They stay a quieter colour than the part they belong to |
| The theme's name is 22 px on a good file, the "wasn't kept" title is 20 px, so the same sheet has two title sizes | `import-sheet.tsx` | 22 px for both |
| A broken file shows the checker's own words, such as "metadata.name: Too big: expected string to have <=40 characters" or a JSON parser message with a column number | `import-review.ts`, `bundle.ts`, `library.ts` (the builder's) | On the builder's list: say what to change in plain words. A name over 40 characters stops the whole file, where shortening it on keep would let the theme in |
| On one column the slider drops under its label, and its bubble covers the hint above it ("32 px" shows as "32 x") while you drag | the shared row in `preview.tsx` (the builder's) | On the builder's list: more room above a wrapped slider, or no number in a slider's hint, since the bubble shows it. Since the before shots, the builder's new phone layout gives the page more width at 375, so the slider sits beside its label there and the overlap is gone. It comes back wherever the row wraps |
| Checked and fine | High Contrast: the slider turns native with a system focus ring, the picked option keeps an outline, the bubble gets a border. Reduced motion: the sheet doesn't drop in, and the bubble fades instead of rising. The bubble stays inside the card at both ends. Focus lands on the sheet's title. Nothing overflows at 375. The 9 px date and the clock just over 10 px are on the small desktop preview, drawn to scale | |

| How it was checked | Result |
|---|---|
| Vitest (`src/look-pass8.test.tsx`, 2 tests): a real bundle opened on Themes, its carried file name at 12 px, then a broken file in the same sheet with the same 22 px title; the slider's bubble at 12 px | pass |
| Each fix fails a test when it is undone | mutation run, 4 rules, all caught |
| Full suite, types, build | 631 passed, 1 skipped; `tsc -b` clean; build passes |
| Before and after shots at 375 and 1280, dark, light, High Contrast dark and light | Headless Chrome, no console errors. Nothing in the sheet under 12 px apart from the preview. Both titles 22 px. Focus on the title in every mode |
| Reduced motion | With reduce on, the sheet and its dimmed backdrop have no animation, and the bubble uses its fade. With it off, the sheet drops in as before |
| Fresh review, 8 Dec 2026: PASS, no must-fix or should-fix. Kept as is: a refused file's reason stays at 14 px, a step above the 13 px body, because it is the only thing that sheet has to say | |

## Parts pages get pass 6's rhythm, pass 7, 8 Dec 2026

The thirteen Parts pages, walked at 375, 720 and 1280 px in dark and light, with a script that reads every heading, label, card edge and text size. Nine of them share one template (`PartPage` in `src/parts.tsx`): Desktop, Desktop shortcuts, Taskbar, Dock, Launcher, Start panel, Quick settings, Window style and Wallpaper. Cursor, Sounds, Layouts and Typography are built on their own. The shared pages already use one label size (13 px) and one row rhythm, the same as Quick edit. The differences are in the frame around the settings and on the four pages built on their own. Findings, before any change:

| What's inconsistent | Where | Fix |
|---|---|---|
| The settings column is 340 px wide, Quick edit's is 360 px, so the preview changes size from one page to the next. The space between preview and settings is 20 px, Quick edit's is 24 | The nine shared pages, Cursor, Sounds, Layouts | 360 px and 24 px, like Quick edit |
| The settings card stretches to the preview's height, so a page with one switch shows a tall empty box | Taskbar, Launcher, Start panel, Quick settings, Window style, Desktop at 1280 | The card is as tall as its settings |
| On one column (375 and 720) the notes sit between the preview and the settings, so the one switch is a screen further down. Quick edit goes preview, then settings | The nine shared pages, Layouts | Preview, settings, then notes. On two columns the notes sit under the settings |
| Two heading sizes on one page: 13 px in the card, 15 px for "Your cursors" and "Your sounds" | Cursor, Sounds | 13 px semibold, like every card heading |
| Rows are 2 px tighter than the shared row | Cursor, Sounds | The shared row padding |
| "Suits this screen" is 11 px, below the 12 px floor. "Space between windows" is laid out by hand with other spacing | Layouts | 12 px, and the shared row |
| No undo and save bar, though picking a font changes the theme. "In use" is 11 px | Typography | The same bar as the other pages, and 12 px. The font names stay at 14 px: each one is a sample of its font |
| The empty state's corners are 10 px, cards are 12 px | Cursor, Sounds (and Files, which uses the same box) | 12 px |
| Found by the review: a shortcut's hotkey is drawn at 11 px | Desktop shortcuts | 12 px |
| Found by the review: on one column, "Add files" sits under the whole list of shapes or moments, though the page says to bring files in first | Cursor, Sounds | Your files first on one column, back on the right on two |
| Found by the review: 24 px of air under "Space between windows" before the note, where Quick edit has 12 | Layouts | 12 px |
| Kept as is | Desktop shortcuts' "Add a shortcut" panel is a form on a slightly darker surface, and it reads as one step. Layouts has no undo bar because a layout isn't part of the theme. Cursor and Sounds have no preview because the preview can't show cursors or sounds | |

| How it was checked | Result |
|---|---|
| Vitest (`src/parts-rhythm.test.tsx`, 29 tests): each fix above on the pages it belongs to, order of preview, settings and notes on all nine shared pages, the 360 px column and 24 px gap, a real shortcut with a hotkey, Undo after a font pick | pass |
| Each fix fails a test when it is undone | mutation run, 13 rules |
| Every control still reached by Tab | Headless Chrome on all 13 pages at 375 and 1280: nothing missed. Radio groups count as one stop, as they should. The count of controls is unchanged, except Typography, which gains the bar's three buttons |
| Before and after shots, 375, 720 and 1280, dark and light | Headless Chrome, no console errors. On a phone the settings now start 100 to 250 px higher, right under the preview. Taskbar, Launcher, Start panel, Quick settings and Window style lost their tall empty settings card |
| Fresh review, 8 Dec 2026: FAIL with 2 must-fix and 3 should-fix findings, all fixed: Cursor and Sounds order, the 11 px hotkey, this entry wrongly naming Themes, the 20 px gap, the space under the Layouts row. Left as is: on two columns the files on Cursor and Sounds come first in Tab order though they sit on the right, which keeps the order the page asks for. `shell-parts.tsx` was not edited: its pages get these fixes from the shared template, and its own rows already follow Quick edit | |

## Sliders and segmented controls that answer the hand, 8 Dec 2026

- Every slider in the app now fills its track with the accent up to the thumb, and shows its value in a small pill above the thumb while you drag it or move it with the arrow keys. The pill fades in over 140 ms. The thumb grows a little while held.
- The seven sliders on the Taskbar, Launcher, Start panel and Quick settings pages were plain browser sliders. They are now the same slider as the rest of the app: one drag is one undo step, and each arrow-key press is its own step. Before, presses less than a second apart merged into one step there.
- Two drags in a row are two undo steps, even when they come less than a second apart. A right-click on a slider no longer starts a drag.
- Segmented controls (Bottom / Left / Right and the like) have one thumb that slides to the new pick in 180 ms. It sits in place on the first frame, and also when the control was hidden at first and shows later. It measures again when a label changes width, for example when the font arrives.
- With reduced motion turned on, the thumb doesn't slide and the pill only fades. In Windows High Contrast, the picked option gets an outline, sliders use the system's own look with a visible focus ring, and the pill gets a border.

Checked: 590 tests. The new ones cover the thumb's place, the keyboard pill, two quick drags, a right-click, and one undo step for a part page's slider. The two-drags test was broken once on purpose and seen to fail. A full run had 2 timing failures in the trial and diagnostics tests, files this work doesn't touch, and both passed when run alone (16 of 16). I checked in Chrome on Quick edit that the thumb moves 2px→67px over 0.18 s, and took screenshots of the Start panel sliders at 1280 dark and 375 light, plus Quick edit with High Contrast emulated. A fresh review found the High Contrast gaps, the right-click, the two merged drags and the hidden-mount slide, and all are fixed.

## Look before you keep: a theme file opens in a review sheet first, 8 Dec 2026

- Opening or dropping a theme file on the Themes page no longer saves it straight away. Each file opens in a sheet that shows the theme as it would be kept, who made it, what files it carries (wallpaper, cursor, sound, with kind and size), what was checked, and what keeping changes (a dock added, pinned apps left out, shortcuts arriving switched off, pictures this computer doesn't have). Keep saves it. Don't keep or Escape leaves it out. Up to 10 files are looked at one after another.
- Each file is read only when its turn comes, so ten large files are never all in memory together. Escape works while a file is still being read, and focus stays in the sheet the whole time.
- Pictures in a shared theme are measured from their header before anything opens them. One larger than 16384 pixels on a side, or over 100 million pixels, is refused with its size in the sentence.
- A refused file says which file inside it is the problem and why, and the button reads Next file or Close. A full library (50 themes) is refused before the file is read. A file dropped while the sheet is open is ignored.

Checked: 588 tests (587 pass, 1 skipped), with new ones for a swapped picture, a file that isn't the kind it claims, an oversized picture, a full library, Escape and focus while a file is still being read, and a drop while the sheet is open. The oversized-picture and Escape tests were each broken once on purpose and seen to fail. Screenshots at 375 in light and 1280 in dark. Two fresh reviews. The second one found that focus dropped to the page while a file was being read, that Escape didn't work then, and that every unexpected error told you to look for a folder. All three are fixed.

## Preview only chip, and an empty Themes page that starts your library, 8 Dec 2026

- Every page header has a small "Preview only" chip at the top right. Pressing it opens a short note: the theme is saved on this computer, applying it to Windows comes with the desktop app, and View full size shows it at the size of the window. The note has its own View full size button. That sentence used to be repeated under the Dashboard, Quick edit, each part page and Widgets. Now it lives only in the chip.
- An empty Themes page is now one panel, "Start your library". It shows the theme you're working on, marked "Not saved yet", says what saving gives you (it stays as it is now, each save keeps the ten before it, export as a file, drop in a file from someone) and has one main button, Save to library. Import a theme file and Pick a template sit beside and below it. The old card with an icon, the "0 of 50" count and the theme strip shown twice are gone until something is saved.
- The Import button's label had a double space between its words. Fixed.

Checked: 574 tests. One new test opens four pages and finds the sentence exactly once, in the chip, and it failed when an old caption was put back on purpose. Screenshots of the empty Themes page at 375, 720 and 1280 in dark and light, and the chip's note open in both. A fresh review, whose findings are fixed: focus now goes to the library heading when the first save or import swaps the panel out, the naming form wraps at 375 px, a file dropped on the title counts too, and the preview stays small enough at 720 px that Save is in view.

## Template tiles and the look check's loading bar, 8 Dec 2026

Two findings from the luxury audit. Finding 6: template names were cut off with "…" on narrow screens, and the seventh tile sat alone in the first column of its row. Names now wrap onto a second line, with hyphens where a word is too long. That covers the Dashboard tiles, the template picker in Quick edit and the wallpaper picker. The last tile sits in the middle of its row at the same width as the others, and only when it is alone there: on two columns, on three, on both or on neither, worked out from the number of templates (`loneTile` in `src/dashboard.tsx`). With 7 templates it is centred on both. Finding 10: the look check showed only the words "Reading the wallpaper…" on its first read. A thin grey bar now holds the place of the result until the first read ends. It pulses only when the system allows motion, screen readers skip it, and the status line is still read out. It never comes back on later reads, so the card doesn't flicker when the wallpaper changes.

| What | How it was checked |
|---|---|
| No name is cut or runs out of its tile | Vitest (`src/dashboard-order.test.tsx`). Headless Chrome at 375, 720 and 1280, dark and light: "Catppuccin Mocha" takes two lines at 375, one at 720 and 1280, nothing overflows |
| The last tile is centred only where it is alone, at normal width | Vitest for 4 to 13 templates. Headless Chrome: 2 columns at 375 (last tile 93 of 198 px) and 720 (266 of 543), 3 columns at 1280 (298 of 919), each in the middle |
| The loading bar shows on the first read only, hidden from screen readers | Vitest (`src/look-check.test.tsx`) |
| Each rule above fails a test when it is removed | mutation run, 4 rules: the three-column rule swapped, the reset on three columns dropped, a full-width last tile, the bar on every read |
| Fresh review, 8 Dec 2026: PASS, no must-fix, 2 should-fix, both fixed. The tile rule was only tested for today's 7 templates, so it is now a function tested for 4 to 13. Nothing checked that the bar stays away on a second read, so a test does now. Left as is: if the very first read finds problems, the card grows from one line to the full list. The values are kept in refs during render, which is safe here but would need state if the project adopts React's refs lint rule | Vitest 572 passed, tsc, `vite build`. Headless Chrome, no console errors from these pages |
| Follow-up from the night shift's check: the first-visit picker still left Study OS alone at the left. It now uses the same rule (`loneTile` moved to `src/lone-tile.ts`, with the picker's own gap and breakpoint). Its pictures also sat at different heights when a name next door took two lines, because a button centres what's inside it: they now line up | Vitest (`src/welcome.test.tsx`, `src/dashboard-order.test.tsx`), mutation run, 3 rules. Headless Chrome at 375 and 1280: the last tile is as wide as the others with equal space on both sides, and every picture sits 4 px from the top of its tile. Vitest 573 passed, tsc, `vite build` |

Not done: the empty Themes page, which finding 10 also named, is unchanged.

## Smaller first load, 8 Dec 2026

The app now loads three things later, when they are needed, and nothing on screen jumps or waits for them.
- Ctrl+K: its code loads when the browser is idle. A press before that still opens the box on the first try, with whatever was typed straight after it already in the search field.
- The welcome card loads only on a first visit, before the Dashboard draws, so the card is in place on the first frame. Returning visitors never download it.
- The moving wallpaper scenes load after the first paint. The still picture shows until they are ready, as it already did while a scene starts.
- The blurred picture behind the app window uses the small copy of the wallpaper.

First load (gzip, Vite's numbers): 226 KB before, 213 KB after. The 170 KB goal isn't met: React (68 KB), the router (31 KB) and zod (26 KB) are most of what's left. Getting there would mean checking themes with a lighter zod build or later in the start-up, which changes how themes are checked, so it waits.

Checked: 572 tests, including a new one that presses Ctrl+K before the code has arrived and types straight after (broken once on purpose and seen to fail); headless Chrome on the built app, first visit and returning visit, watching every frame for the card and pressing Ctrl+K at once; a fresh review, whose findings are fixed (Enter and Tab reached the page while the code was loading, a one-frame gap at the handover, and a failed download of the card could take the Dashboard down).

## Finish pass: sidebar, titles, light depth, 8 Dec 2026

The second piece of the luxury pass, from the audit's findings 4, 5 and 11.
- Sidebar: Parts and Community fold from their headings, and the choice is kept. Community starts folded, because its three pages are still to come, and a folded heading shows how many pages it holds. The page you're on stays in view when its section is folded, and a search shows every match.
- The current page's pill is an accent-tinted fill with an accent icon, in dark and light, in place of the thin left bar.
- Page titles are 28 px with tighter tracking (were 22 px), so each page opens with a clear title.
- Light mode's panels get a soft second shadow, so they sit above the page instead of lying flat on it.

A fresh review found four things, all fixed. In light mode the current row's own background hid the sliding pill. The arrow keys jumped to the top of the list from a section heading; they now move through headings and links in order. Narrowing the window while a heading had focus dropped focus to the page. And a folded heading read as "Community 3"; it now reads "Community, 3 pages", and an empty folded list is hidden.

Checked: 13 sidebar and tip tests, the folding and arrow fixes each broken on purpose and seen to fail; full suite 569 passed; screenshots at 1280 in dark and light.

## Ctrl K runs things and finds settings, 8 Dec 2026

The first piece of the luxury pass (Shimul asked for an app that feels luxurious in look, feel and function). Ctrl K used to find pages and run a few actions. Now:
- Settings: 30 controls by name ("icon size", "taskbar height", "window corners"). Pick one and its page opens, scrolls to the control, puts focus on it and lights its row for a moment. If the part is off (a theme with no taskbar), focus lands on the switch that turns it on.
- Moods: "Make it calmer" and the other five, each one undo step that names the change.
- Match the accent to the wallpaper, on or off.
- "Preview on a 21:9 ultrawide" and the other screen shapes.
- Results come in groups: Actions, Pages, Settings, Moods, Templates, Your themes, Wallpaper, Describe it.
- Rows carry data-row with their label. A test opens every setting's page, with its part off and on, so the list can't point at a control that moved or was renamed.

Also: the Mocha template's tile reads "Soft pastels on a dark night sky." The Catppuccin credit moved to Settings, Built with, linked to public/licenses/catppuccin-MIT.txt (from github.com/catppuccin/catppuccin, seen 8 Dec 2026). The Mocha picture is 234 KB instead of 615 KB at the same 3840 × 2160, checked by eye at full size and 1280 for banding. A scaling that isn't a number now falls back to 150%.

A fresh review found three ways the jump could land wrong, all fixed. It could focus a row with the same label on the page being left (Quick edit and Taskbar both have Position). It lost focus to the palette closing when the row was already on screen. And an old jump could still grab focus later. It now waits for the target page's heading and for the page to stop being inert, and a newer jump cancels an older one.

Checked: 60 palette tests, one index entry and the page guard each broken on purpose and seen to fail; full suite 561 passed (the one failure is edge-shell.test.ts, in progress in another session); screenshots at 1280 dark and light and at 375, and the jump landing on Quick edit's Icon size.

## Layouts, 8 Dec 2026

A new page under Parts for people who keep several windows open. Pick a layout and the preview fills with sample windows in the theme's own window style, at the screen chosen under the preview.
- Seven layouts, named by what you do with them: Side by side, Main and notes, Main and a stack, Three columns, Wide centre, Grid of four, Focus. Each card has a small drawing at the screen's shape.
- Windows fill the work area: the screen less a taskbar or dock that stays shown. They sit over the clock and widgets and under the dock and taskbar, as real windows do, and they block grabbing a part they hide.
- Each card says when its windows get too narrow (under 500 px) or too short (under 360 px) on the picked screen. "Suits this screen" only shows on a layout that suits the screen's shape and has room on it.
- Space between windows: None, Small or Roomy.
- The page doesn't move real windows. It lists the Windows Snap keys (Win + Z, Win + arrow, drag to the top, the Multitasking setting), from Microsoft's Snap page, seen 8 Dec 2026: https://support.microsoft.com/en-gb/windows/snap-your-windows-885a9b1e-a983-a3b1-16cd-c531795e6241
- The choice is kept on this computer (localStorage "window-layout") and isn't part of the theme file.
- The assistant now knows "catppuccin" and "mocha".

Checked: 29 layout tests (every template's work area, the dock on each edge, a top taskbar, auto-hide, tiling with no overlap, both warnings at once, unknown saved values), each new check broken once on purpose and seen to fail; screenshots at 1280 dark and light, 375, and 21:9; a fresh review, whose findings are fixed (windows covered the dock, both warnings, a doubled screen-reader name, a launch promise in the copy).
Not done: snapping real windows needs the native app, which can't be built on this machine yet (Smart App Control).

## Lighter images and first load, 8 Dec 2026

Items 4 and 7 of the performance audit (docs/research/performance-audit.md in the crackedui repo).
- **Small wallpaper copies.** Every built-in wallpaper has a 480 px wide WebP copy in public/wallpapers/small (72 KB for the first six), made with `ffmpeg -i <file>.jpg -vf scale=480:-2:flags=lanczos -c:v libwebp -quality 78 -compression_level 6 small/<file>.webp`. A new template needs its copy too. Swatches, template cards and the Wallpaper page use the copy. The Files page picks one with srcset. The preview measures its own box and uses the copy only when it is 480 device pixels wide or less, so the big preview stays sharp.
- **Shared code out of Quick edit.** Preview, Stage, Row, Segmented, Switch, the wallpaper picker and the dock and clock helpers moved from src/customize.tsx to src/preview.tsx. Every page now imports them from ./preview (the main session switched assistant, dashboard, settings, shell-parts and widgets). customize.tsx keeps only the Quick edit page and still re-exports preview for the tests. The INEFFECTIVE_DYNAMIC_IMPORT warning is gone, so Quick edit loads only when you open it.
- **Measured** the same way before and after: a built copy in a temp folder, `vite preview`, headless Chrome at 1280x800, median of 5 loads of #/dashboard, each with an empty browser cache. First-load JS is the gzip size of index.html's script plus its modulepreload files.

| | Before (built 13:36) | After (built 15:02) |
|---|---|---|
| #/dashboard transferred | 913 KB, 21 requests | 568 KB, 21 requests |
| Wallpapers on #/dashboard | 6 full JPEGs, 636 KB | the full Midnight City picture for the big preview (214 KB) and 6 small copies (73 KB) |
| First-load JS (gzip) | 200.7 KB, 10 files | 205.1 KB, 7 files |

- First-load JS looks bigger only because other work landed in the entry during the day (11.7 KB: 212.4 KB without the split against 200.7 KB at 13:36). On today's code the split saves 7.3 KB: 212.4 KB with customize still imported directly, 205.1 KB without.
- Neither goal in the audit is met yet: under 250 KB transferred and under 170 KB first-load JS. The full-size picture behind the big preview is 214 KB of the 568. The entry chunk still carries dashboard, assistant, palette, welcome, live-wall and live-scenes, plus the Tauri API, all imported from App.tsx.
- With the browser cache turned off, the full Midnight City picture now downloads three times (996 KB in all): for the new window backdrop, for the preview, and a third time I did not trace (probably the dock check, which reads its pixels). With a normal cache it downloads once.
- Thumbnails checked at 1280 and at 375 (1x and 2x) on Dashboard, Quick edit, Wallpaper and Files, before and after: no picture is shown wider than its file, and side-by-side screenshots look the same (SSIM 0.96 to 0.996; the Dashboard at 375 differs only where its wording changed between builds).

**App.tsx note for the builder:** loading the palette, the welcome card and the living wallpaper only when needed (React.lazy) is the next step toward 170 KB. The window backdrop could use the small copy, since it sits under a blur.

## Density and order, pass 6, 8 Dec 2026

The order chosen, before any change. Dashboard at 375 was 3,700 px tall, 2,191 px at 1280.
1. Dashboard: your theme first (preview, name, Quick edit, Studio, View full size), then the templates. Those are the two things a returning person comes for, and a first-time person gets the questions above them as now.
2. "What's inside" folds behind one line on narrow screens, where it doubled the theme card's height. On wide screens it stays open, because it fills the space under the preview. "How it looks" stays open everywhere: it is the quick read.
3. Look check becomes one line when there's nothing to fix, with the checks one press away. With something to fix it stays a full card above the templates, because a fix matters more than a new template.
4. "This computer" becomes one quiet line at the foot of the page, since in a browser it only says the check needs the desktop app. "What works today" moves to How to use, where a new person looks for what the app can do.
5. Quick edit keeps its order, because it follows the order you edit in. "Colours from this wallpaper" gets the same 13 px label as "Wallpaper", so every card has one title size (13 px semibold) and one label size.

Done as planned. The Dashboard is 2,464 px tall at 375 (was 3,700), 2,300 at 720 (was 3,005) and 1,838 at 1280 (was 2,191). Quick edit keeps its height. Nothing was removed: every check, accent, fact and link is one press away or on How to use.

| What | How it was checked |
|---|---|
| Your theme, then the templates, then "This computer" as one line at the foot. "What works today" is on How to use, with its links | Vitest (`src/dashboard-order.test.tsx`). Headless Chrome, before and after, at 375, 720 and 1280 in dark and light |
| "What's inside" is open where the page has two columns and folded where it has one, decided before the first paint with the same width the layout uses | Vitest with a set width, a pixel either side of 56rem. Headless Chrome from 1190 to 1400 px: folded with one column, open with two |
| Look check is one line with nothing to fix, "Show the 3 checks and the wallpaper's accents" opens the rest. It stays one line, and an opened list stays open, while a new wallpaper is read | Vitest (`src/look-check.test.tsx`) |
| A failed system check shows in a box with the warning colour, so it stands out from the quiet line | Vitest |
| "Colours from this wallpaper" has the same label size and the same rule above it as the rows around it, in Quick edit and the Studio | Headless Chrome screenshot |
| Each rule above fails a test when it is removed | mutation run, 9 rules |
| Night shift check: the first-visit pictures broke "Catppuccin Mocha" mid-word at 375. Names now wrap at spaces, the grid shows two pictures a row on a narrow page, and only a word too wide for its tile (at 320) wraps inside it | Headless Chrome at 320, 375, 720 and 1280: every name inside its tile, "Catppuccin / Mocha" at 375. The page subtitle fits at every width |
| Fresh review, 8 Dec 2026: FAIL with 3 must-fix and 2 should-fix findings, all fixed. "What's inside" was decided after the first paint, so a wide page showed it folded for a moment. The width check counted the page's padding, so between about 900 and 960 px it disagreed with the layout. The tests never tried the wide layout or checked that the fold starts closed. Look check jumped to a full card and back while a wallpaper was read. The failed system check looked like the quiet line | Vitest 561 passed, tsc, `vite build`, no console errors |

## Match the wallpaper, 8 Dec 2026

The first feature taken from Seelen UI and the demand research (`C:/Users/user/Documents/crackedui/docs/research/feature-demand.md`, item 5: colours that follow the wallpaper). Quick edit and the Studio have a "Match the wallpaper" switch under the accent. While it's on, a new wallpaper brings its own accent in the same undo step, and the change note says "Wallpaper changed, accent matched". A template's own picture uses the five colours picked by eye for it. A picture of your own gets up to five colours worked out from its pixels: sorted by hue and lightness, made light or dark enough to read at 3:1 on the dock, and named in words for screen readers. Two that end up with the same name count as one. The accent is the boldest of them. Picking a colour yourself turns the switch off, also while a picture is still being read. Only an edit starts a match: Undo, Redo, picking a template, Reset, Undo reset and opening a saved theme never recolour and never turn the switch off. The store now counts edits (`editCount()` in `src/theme-state.ts`) so it can tell these apart. A picture that doesn't load gives no colours. The switch is a setting of this app, kept on this computer, not part of the theme, so the file format stays as it is. In Describe it, "match my wallpaper" turns it on and "stop matching the wallpaper" turns it off. Code: `src/wall-colours.ts`, `src/match-wall.ts`, `Swatches` in `src/swatches.tsx`.

| What | How it was checked |
|---|---|
| A new wallpaper brings its accent in one undo step, and redo brings both back | Vitest (`src/match-wall.test.ts`). Headless Chrome at 1280 and 375: Arena's picture set acid green, one Ctrl+Z took back the picture and the accent |
| A template's picture uses its own colours, and a picture of your own gets worked-out ones, not the template's | Vitest. Headless Chrome: an uploaded picture showed its own swatches |
| Worked-out colours reach 3:1 on the dock and no two share a name | Vitest (`src/wall-colours-own.test.ts`). A dusky upload first gave two near-black swatches both called "Deep blue". Now it gives Blue and Violet |
| Picking a swatch or a colour turns the switch off, and the choice is kept after a reload | Vitest |
| Switching it on matches at once, as its own undo step, with a line that says what it does | Vitest (`src/swatches-match.test.tsx`) |
| The colour field shows an accent set by the wallpaper or by Undo | Vitest |
| Describe it phrases | Vitest |
| Each rule above fails a test when it is removed | mutation run, 20 rules |
| Fresh review, 8 Dec 2026: FAIL with 2 must-fix and 3 should-fix findings, all fixed. Redo, Reset, Undo reset and opening a saved version could switch the feature off or recolour: only edits count now. A colour picked while a picture was still being read was overwritten: the match now checks again when the colours arrive. A change made during that wait was folded away into the wallpaper's step: it now keeps its own. A picture that failed to load gave the background's colour. The tests leaned on a stand-in for the accent choice: the real choice and the exact 3:1 are tested now. Left as is: the swatches blank for a moment while a new picture of your own is read. At a full undo history (100 steps), each folded match drops one more of the oldest steps | Vitest 448 passed, tsc, `vite build`. Headless Chrome at 1280 and 375, no console errors |

## Drag parts in the preview, and Catppuccin Mocha ships, 8 Dec 2026

Shimul asked to move things right in the preview instead of only with the settings on the right. On every editing page except the Studio (which already had its own canvas), you can press the clock, any widget or the dock in the preview and drag it. The clock and widgets go anywhere and can't leave the screen. When you let go, each one is pinned to the corner, edge or middle nearest to where it landed, so it stays in that spot on other screen sizes. The dock snaps to the left, right or bottom edge, with a dashed outline showing where it will land. Hovering a part shows a ring and a grab cursor. The settings on the right update as you drag, and the whole drag is one undo step. The status line under the preview says what moved, and Screen fit right away flags anything the move now covers. Positions are worked out on the screen size Screen fit has chosen, from each part's drawn box, so an "auto" sized widget moves right too. Code: `grab` in `src/screen-fit-card.tsx`, `frameAt`, `keepOn` and `pinNearest` in `src/screen-fit.ts`, the `.drag-parts` rules in `src/App.css`, and a `data-id` on each drawn widget.

Catppuccin Mocha is now the 7th template, a format 3 theme with every part. Its picture was repainted as a night lake with pines and a lit cabin, and the living scene follows it: the water ripples, the moon path glints, the cabin window flickers, mist drifts along the hills and over the water, and a meteor comes now and then. The first visit has a fifth answer, Coding, which suggests it. Its five swatches are the palette's own accents.

| What | How it was checked |
|---|---|
| A drag follows the pointer at the right scale, stays on screen, lands pinned to the nearest corner, and is one undo step. A press without moving changes nothing. The dock goes to the edge it is dropped near | Vitest (`src/screen-fit.test.tsx`, 22 tests). Removing the on-screen limit failed 1 test, and a wrong scale failed another |
| Dragging the clock, the calendar widget and the dock with a real mouse moves them, and the saved theme has the new places | Headless Chrome on the dev server, mouse events through CDP |
| The drop zone shows while the dock is dragged, and the overlap the move made is flagged with a fix | Headless Chrome screenshots |
| Fits at 375 | Headless Chrome screenshot |
| The Mocha scene compiles, and it looks right on its picture | Headless Chrome |
| Copy scores 5/5 | deslop |
| Fresh review | A read-only reviewer found 5 issues. Fixed: the Dashboard still said "Six templates" (it now counts them), drops were off by the figure's 1 px border (now measured inside it), and a part removed mid-drag (by Ctrl+Z, say) could leave the grab cursor stuck (the drag now listens on the window, ends cleanly, and ignores a second finger). Not fixed: dragging is mouse and touch only. The keyboard way to move a part is still the settings beside the preview (pinned corner and offsets on the Widgets page, presets on Quick edit), and the Studio has arrow keys. The fifth, Rust, is in the next paragraph |

Vitest: 448 passed, 1 skipped. tsc and the build are clean. Not done yet: the Describe it helper doesn't know the word "mocha" yet, because someone else was editing `src/assistant.tsx`. (Done since: "catppuccin" and "mocha" both pick it, rechecked 9 Dec 2026.) `crates/theme` counts 7 templates, but it still reads only format 1, so its template test will reject Mocha (format 3) once Rust can build. Rust has to learn format 3 before then.

## Screen fit, 8 Dec 2026

Under the preview on every editing page except the Studio, two menus pick a screen and its scaling: Your screen, 16:9 widescreen, 16:10 laptop, 3:2 Surface-style or 21:9 ultrawide, at 100%, 125% or 150%. Your screen comes from the window's screen size and its scaling. The preview redraws at that shape the way Windows sizes parts: in pixels divided by the scaling, so a 1920 × 1080 screen at 125% gives the theme 1536 × 864 and every part looks smaller than at 150%. 16:9 at 150% is 1280 × 720, the size every preview used before. The picker starts there, so nothing changes until you pick another screen. A line under the menus says whether everything fits. Parts that overlap or run off the screen are listed, each with a one-press fix where the move is clear: the widget steps off the clock, or the clock off the dock, by the shortest way that leaves it clear on the chosen screen and on 1280 × 720 too. A fix is one undo step. The dock and the taskbar never move. A dock wider than the screen gets advice to use smaller icons. Preview only: the theme format still has one layout for every display. The Studio keeps its 1280 × 720 canvas. Code: `src/screen-fit.ts`, `src/screen-fit-card.tsx`, `px()` in `src/frame.ts` (now a share of a `--u` length the preview sets), and a screen size passed into `dockRect`, `clockRect` and the desktop grid.

| What | How it was checked |
|---|---|
| All 6 templates fit on all 4 shapes at all 3 scalings, with no overlap and nothing off screen. They also fit on a 1024 × 640 screen (a 1280 × 800 laptop at 125%) | Vitest (`src/screen-fit.test.tsx`, 17 tests) and a probe of the same check |
| Overlaps and parts off the edge are found, each fix clears them on the chosen screen and on 1280 × 720, and the theme still passes the theme check. A hidden taskbar doesn't count | Vitest, with made-up layouts that do collide. Breaking the overlap check failed 4 tests; dropping the 1280 × 720 check failed 1 |
| Labelled menus, the preview's shape and scale follow them, the status line says what a fix did, and focus moves to it | Vitest, and headless Chrome on the dev server, where pressing "Move the clock" moved it above the dock |
| Fits at 720 and 1280, dark and light, and at 375 the fix button drops under its sentence | Headless Chrome screenshots |
| Dashboard previews look as before | Headless Chrome screenshot |
| Copy scores 5/5 | deslop |
| Fresh review | A read-only reviewer found 3 issues, all fixed. A pills test compared two NaN values after the `px()` change and so proved nothing: it now compares the drawn position directly. The picker started at Your screen, which changed every preview on most PCs: it now starts at 16:9 and 150%, and picking Your screen brings its scaling. Two "Move it onto the screen" buttons sounded the same to a screen reader: each now names its part. Known limits: an "auto" sized widget is taken as 300 × 160 and an "auto" clock is estimated, not measured. The six templates don't use either |


Vitest: 433 passed, 1 skipped. The 3 failures belong to another session's new Catppuccin Mocha template (saved 15:13), which isn't in the scene, swatch and first-visit lists yet. tsc and the build are clean.

## Look check, 8 Dec 2026

A card on the Dashboard says what makes your theme look "off" and fixes it in one press. This is pain point 12 of the user research: mixing parts gives a messy look, and beginners get no guardrails. Everything is measured against your wallpaper as the preview draws it, at a tenth of the size, not guessed. It checks five things: the clock against the patch of picture behind it (3:1, which 80% of that patch must reach), the dock's icons on the dock (3:1, the same number the edit bar shows), the taskbar text (4.5:1), widget text on its panel (4.5:1), and more than two fonts. Each fix changes as little as it can. A clock fix changes only the clock, not the text colour the other parts share. A dock fix moves the accent's lightness and keeps its hue. Fixes are one undo step with a named change note. Under the checks, up to five accents come from the picture's own colours, each made to stand out on the dock. Before this, only the six template pictures had matching swatches, so your own photo now gets them too. Code: `src/look-check.ts` (the checks), `src/look-check-card.tsx`, `screenPixels()` and `inBox()` in `src/dock-fit.ts`, and one line in `src/dashboard.tsx`.

| What | How it was checked |
|---|---|
| Each check finds its problem, its fix clears it, and the theme still passes the theme check. Fixes stay on the part they name. Fonts go to the most used one (the clock's on a tie), through its token where there is one | Vitest (`src/look-check.test.tsx`, 11 tests, on painted test pictures) |
| On the six templates: Cloud Nine's own accent shows only 2.1:1 on its dock (the edit bar on Quick edit says the same). "Deepen the accent" takes it to 3.0:1. The other five pass | Headless Chrome on the real pictures |
| Pictures with colour give 1 to 4 accents. Arena, mostly dark, gives none. Grey pictures give none | Headless Chrome and Vitest |
| Fits at 720 and 1280, dark and light, with no sideways scroll | Headless Chrome screenshots |
| Copy scores 5/5 | deslop |
| Fresh review | A read-only reviewer found 5 issues, all fixed. A fix said nothing and dropped keyboard focus: the status line now says what changed, and focus returns to the card's heading. "Nothing to fix" showed even when the picture couldn't be read: it now says only panel text and fonts were checked. Rows and fixes showed before the picture was read: they wait for it now. A widget fix could apply a colour that still failed on a mid-grey panel: it now offers no fix and says to change the panel colour. Two swatches could share a name for screen readers: they now add their colour code. The card tests reset modules and so missed the draft they set up: fixed, and they now check the status line and focus too. Vitest 403 passed, 1 skipped |

For a short while `npm run build` stopped on another session's new `src/css-rules.test.ts`. That session fixed it, and tsc and the build are clean again.

## Moods, 8 Dec 2026

Change the whole theme by how it should feel, one press at a time: Calmer, Cosier, Bolder, Darker, Lighter and Less busy, in an "Or pick a mood" card on Describe it. This is item 6 of the user research (docs/research/user-pain-points.md in the crackedui repo): people want to say "calmer" or "less busy" instead of hunting through settings. It also covers the first-run case where "calm and quiet for studying" wasn't understood.
- Calmer softens the accent and rounds the corners. Cosier blends the accent toward honey (cyan goes muted teal, then sage, then sand) and rounds the corners. Bolder strengthens the accent, makes corners crisper and gives the dock bigger icons. Darker and Lighter shift the background and panel colours. Less busy hides the dock until pointed at and drops the date.
- A mood never adds a part and never changes the file format. Darker and Lighter never push text under 4.5:1 or make it worse, and an accent that was 3:1 on the colour the dock shows stays at 3:1. At a limit a press changes nothing, and a line under the buttons says so ("Less busy is already on."). The line clears as soon as the theme changes.
- One press is one undo step. The change note names the mood ("Made it calmer", "Undid: made it calmer"), and saving or renaming the theme keeps the name. The name is tied to the theme before and after the press, so a hand edit is still described as itself.
- Code: `src/moods.ts` (the changes, pure), `src/moods-row.tsx` (the buttons), the card in `src/ai.tsx`, and `nameChange` in `src/change-words.ts`.

| What | How it was checked |
|---|---|
| Every mood, pressed up to 30 times, passes the theme check on all six templates, with the same format and parts | Vitest (`src/moods.test.ts`) |
| Guards and limits hold. Darker then Lighter lands back. Cosier warms instead of turning green. A rename keeps the name | Vitest |
| The page: a labelled group of six named buttons, and the note and Undo | Vitest (`src/moods-row.test.tsx`), headless Chrome at 1280 and 375 (no console errors, no sideways scroll), recorded on the real screen |
| Fresh review | The first review failed: a mood created a Desktop part (format 3, grid switched on), the name was lost on rename, and Darker and Lighter didn't always cancel. The second failed too: a press at the limit did nothing silently, and Darker checked the accent against the panel colour instead of the dock. All fixed, and the third review passed. Known gap: undo a mood, then make the identical change by hand, and the note still uses the mood's name |
| Full suite | Vitest 387 passed, 1 skipped. tsc clean |

## Faster living wallpapers and startup, 8 Dec 2026

The speed audit found two things blocking the page. The first switch to each scene froze it while the graphics driver linked the shader, for 0.4 to 0.65 s and for 6.7 s on Study OS. A graphics check also opened a WebGL context before the first paint. The shader now builds in the background: the still picture shows until the driver reports it is done, polled once a frame through `KHR_parallel_shader_compile`. Without that extension it asks on the next frame, after the switch has painted. The graphics check now runs in idle time within a second of startup, and the app font is preloaded, so the first layout doesn't happen twice. Code: `mount()` in `src/live-wall.tsx`, `gpuSign()` in `src/prefs.ts`, and one preload line in `index.html`.

| What | How it was checked |
|---|---|
| First switch to Study OS: longest task 476 ms, down from 6714 ms. With living wallpapers off, the same switch costs 438 ms, so the shader adds about 40 to 100 ms per switch now | Headless Chrome over CDP, built bundle, 8 template switches on Quick edit with Effects set to Full, longtask observer |
| The graphics check costs 11 to 20 ms and no longer runs before the first paint | Same, with getContext timed |
| Startup blocking time, built: Studio 151 ms and Quick edit 321 ms, both under the 350 ms goal | Same, 5 runs per page, median |
| The scene never draws before both its shader and its picture are in, whichever comes last. Closing the preview or losing the context mid-build stops cleanly | Vitest, 3 new tests. Each one fails when I break the code it guards |
| Tests and build | Vitest 380 passed, 1 skipped. tsc clean, vite build clean |
| Fresh review | A read-only reviewer found no crash or leak. It found gaps in the tests (no test for the path without the extension, for stop mid-build, or for picture order, plus a frame stub that cancelled every frame at once), all now covered. On a first start with a software-only graphics card, light effects could arrive up to 3 s late. That is now capped at 1 s, before the frame timing starts |

### Not done yet

- **Dashboard startup is 553 to 580 ms of blocking, over the 350 ms goal.** Most of it is one first layout of the six template previews, each drawn in its own font. Forcing every font to Arial cuts that layout from about 290 ms to 125 ms. The living wallpaper's first WebGL context adds about 165 ms. Next step: draw the five off-screen previews after the first paint. Tried on 9 Dec 2026 with `content-visibility: auto` on the template tiles, then taken out: Chrome skipped only 1 of the 7 tiles (it draws anything within a wide margin of the screen), and working that out doubled the layout passes (7 to 15) with no layout time saved. The WebGL part is now 600 ms after the first paint ("Picking a template answers faster"). Start-up wasn't re-measured: with other sessions' test runs going, the same build ranged from 1.8 to 4.7 s of blocking.
- **A template switch costs about 300 + 250 ms even with no scene.** Done on 8 Dec 2026: the cost was the living wallpaper starting before the click painted, not React redrawing (see "Picking a template answers faster").
- All of this is SwiftShader on a busy machine. Recheck in the Tauri window once cargo builds.

## Copy pass, part 2, 8 Dec 2026

Words only, from `docs/research/copy-audit.md` in the prototype repo. The sidebar says "page", not "module": the search box is "Find a page", and the list is announced as "Pages". Unbuilt pages say "Coming soon" everywhere, and their tooltip says "Coming soon. It will:" instead of two phrases. An empty search says "Nothing called "x". Try another word." The system check's error says what to do (restart, then copy diagnostics from Settings), and its browser note names the desktop app. Settings now says the two things that go online, and only when used: the weather widget's city lookup and adding a widget from a link. The cloud helper says "desktop app", not "desktop runtime". Turning on the taskbar or window borders now says older versions can't open the theme, instead of "format 2 file". The shared Apply to Windows line was already in place (`APPLY_LATER` in `src/pages.tsx`).

| What | How it was checked |
|---|---|
| New copy scores 5/5 | deslop |
| "Coming soon" fits beside the longest page names | Headless Chrome screenshot of the sidebar at 1280 |
| Tests that quoted the old words now quote the new ones | Vitest, in the 380 above |

The colour hint in `src/customize.tsx` was done in the theme-sharing session's own copy pass. It says "six digits or letters from a to f", which is more exact than the audit's "letters or numbers", since a "g" fails the check.

## Taskbar Pills look, 8 Dec 2026

Shimul showed their own top bar: a date pill on the left, a centre pill, and every quick setting as its own pill on the right. The drawn taskbar now has a Look choice, Bar or Pills, on the Taskbar page. Pills draws the date, a centre pill with the start icon and five app slots, each tray toggle as a separate pill with the language tag on its button, and an accent pill for settings. It's an optional `look` key on the taskbar (format 3), so Bar themes don't change. A taskbar at the top moves a top-anchored clock below it, in the theme itself. Code: `Pills` in `src/shell-draw.tsx`, the Look row and the clock move in `src/shell-parts.tsx`, and the key in `src/schema/theme.ts`.

| What | How it was checked |
|---|---|
| Pills needs format 3; choosing Bar removes the key | Vitest (`src/pills.test.tsx`), plus the format 3 fixture |
| The drawing is hidden from screen readers, and the preview caption says "taskbar at the top as separate pills" | Vitest |
| The clock moves below a top taskbar in the theme data, so Studio drags still work | Vitest |
| Matches the layout of Shimul's bar | Headless Chrome screenshots, dark and light |
| Fresh review | A read-only reviewer found 5 issues. Fixed: moving the clock changed Bar themes and broke dragging in Studio (now done in the data), only 6 of 10 toggles showed (now all), and the drawing wasn't hidden from screen readers. Not changed: widgets placed at the top can overlap the bar (already the case before), and a 6 px gap between shortcuts |

## Sidebar theme switch, sized for the sidebar, 8 Dec 2026

Shimul asked whether the switch at the bottom of the sidebar needed a fix. It did: it was drawn at the size of the hero switch it came from. The knob stood 6 px above and below its rail, and the 15 px bold "Dark" outweighed the "Appearance" label next to it. The rail is now 100 × 32 and the knob 44 × 36, the label is 13 px medium, and the shadow is smaller. The glass, the drag and the flick stay the same. Code: `src/glass-switch.tsx` and the `.glass-*` rules in `src/App.css`. Checked with Vitest (4 tests) and screenshots of the footer in dark and light.

## Look A, Cloud blue, 8 Dec 2026

Shimul handed the design calls to me, so I applied the look I'd recommended from the board (refs/look/board.html). The neutrals now lean toward the cloud mascot's blue. Filled buttons use the mascot's own blue, #2d6bf3. The app's text is Figtree, bundled with the app under the OFL. The icons stay Lucide: swapping to Phosphor would mean a new dependency and touching about 60 files for a small gain. Code: the tokens and motion in `src/App.css`, the font in `src/main.tsx`, the licence in `src/settings.tsx` and `public/licenses/figtree-OFL.txt`, and the scrim in `src/palette.tsx` and `src/shortcuts.tsx`.

| What | How it was checked |
|---|---|
| Every text colour is 4.5:1 or more on its surface, in dark and light. White on the blue buttons is 4.66:1 at rest and 5.4:1 on hover. Control edges are 3.5:1 or more | Contrast computed in code for 18 pairs, then rechecked by the reviewer |
| Figtree loads from the app itself (no network), and the page keeps its layout with no sideways scroll | Headless Chrome at 1280 (dark and light) and 375: `document.fonts` lists Figtree as loaded |
| Buttons dip slightly on pointer-down, switch knobs spring across, and sidebar icons lift a pixel on hover. All transform only, and all off under reduced motion | Read in the CSS. Motion can't be seen in a screenshot |
| The palette and the shortcuts sheet dim the page toward the app's own blue-black, with a light blur that Light effects removes | Headless Chrome, dark and light |
| Tests and build | Vitest 354 passed, 1 skipped. tsc clean, vite build clean |
| Fresh review | A read-only reviewer found 4 issues, all fixed. The switch knob had stopped sliding: Tailwind 4 moves it with `translate`, and my rule only animated `transform`. Primary buttons fell to 4.1:1 on hover, so hover now darkens to 5.4:1. The scrim's blur now goes under reduced transparency too. Control edges were raised to 3.5:1 or more in dark and 3.7:1 or more in light |

## Living wallpapers, 8 Dec 2026

Each template's own picture now moves in the big preview and in View full size: rain and flickering neon on Midnight City, drifting clouds and stars on Cloud Nine, a breeze and floating dust in Lo-fi Room, mist and birds on Ink & Paper, northern lights on Study OS, and a pulse in the accent colour on Arena. The six WebGL scenes are copied unchanged from the browser prototype (`live-wall.js`), which was tuned on the same pictures. The scene is matched by the picture's sha256, so the theme format doesn't change. Your own picture, or a template picture set to anything but Fill, stays still. Code: `src/live-wall.tsx`, `src/live-scenes.ts`, `src/live-wall-row.tsx`, one line in the Preview (`src/customize.tsx`), one in the wallpaper settings (`src/studio.tsx`), and `spread()` in `src/preview-motion.ts`.

| What | How it was checked |
|---|---|
| Only previews at least 360 px wide open a WebGL context. Template cards and the Dashboard grid never do | Vitest (`src/live-wall.test.tsx`), headless Chrome: 1 canvas on the Dashboard, 0 at 375 px |
| 30 frames a second at most. Nothing is drawn while the window is hidden, and drawing starts again when it's shown | Vitest with a stand-in WebGL context |
| A Motion switch on the Wallpaper page is on by default and remembered. The scene fades back to the still picture when Motion is off, the system asks for reduced motion, Light effects is on, or the battery is under 20% and not charging. Each of these takes effect while the app runs. The switch's hint says what moves or why it's still, and screen readers hear it through aria-describedby | Vitest, headless Chrome at 1280 |
| Frame cost on the Dashboard preview is 0.61 ms a frame with motion on and 0.14 ms held still, with no layout while it runs (budget 4 ms) | Headless Chrome over CDP (Performance.getMetrics over 5 s), SwiftShader |
| All six scenes draw correctly at full size | Headless Chrome screenshots of each template's 15-second try |
| A picture that won't load, a shader the driver refuses, or a lost context leaves the still picture. Unmounting never crashes, and the context is given back. React's double mount in dev keeps working | Vitest |
| The template spread draws over the scene and under the clock and the dock. A new accent colour updates the Arena scene without starting it over | Vitest |
| Fresh review | A read-only reviewer found 5 issues, all fixed: removing a canvas that React owns (a crash on the next switch), a context that leaked when a shader failed, thin tests, a hint screen readers couldn't hear, and "Windows" in a message that Mac users also see |

### Not checked yet

- **Frame cost on a real graphics card.** Headless Chrome draws with SwiftShader, so the main-thread number holds but GPU time is unmeasured. Check in the Tauri window once cargo builds.
- **Low battery.** Web pages can't see battery saver itself. `navigator.getBattery` isn't in WebView2's default settings, so this path may never run there.

## Polish pass 5, accessibility and the first run, 8 Dec 2026

The night shift queued the open items from `docs/research/a11y-audit-2.md` first, then rows 2, 5, 6, 4, 3, 9, 7 and 1 of section 2 in `docs/research/first-run-walkthrough-2.md`.

| What | How it was checked |
|---|---|
| Swatches keep their own colours in Windows High Contrast, with a 2 px edge, a Highlight ring on the chosen one and a check mark in black or white, whichever reads better on it. Every swatch edge is now `border-control` | headless Chrome with forced colours: 5 different fills, Highlight ring, check mark. Edge against the panel at least 4.6:1 dark, 4.2:1 light |
| The change note writes its sentence to a status region that is always there, outside the box, and its drawn text is hidden from screen readers. The box is opaque, so "Undo" can't fade over a bright wallpaper | Vitest. headless Chrome: Undo 9.4:1 dark, 5.8:1 light |
| The dock's number fields are named "Gap from the edge, dock" and "Corners, dock, px", so the name starts with the words on screen | Vitest |
| A click on a drag label that doesn't move 4 px changes nothing and puts you in its number field. A hand's wobble no longer changes the number | Vitest |
| Text fields show a 2 px accent ring when focused. The sidebar search rings its whole box. The command palette keeps its underline | headless Chrome: solid 2 px on every visible field at 1280 |
| Row 2: after Skip, the template grid comes up to the top of the view with focus on its heading. The six quiz pictures are buttons named "Arena, try this one", and their names wrap instead of being cut | headless Chrome at 1280x800 and 375: heading 21 px from the top, focus on it |
| Row 5: choosing a template anywhere, or keeping one after a trial, closes the quiz card for good, also after a reload. A trial still running doesn't count | Vitest |
| Row 6: Quick edit has one reset button, "Reset to Ink & Paper", named after the theme you're editing. Right after a reset it reads "Undo reset". The button naming the template you left is gone, because Undo and Ctrl+Z already take a switch back | Vitest. headless Chrome: one button found |
| Row 4: each template tile has "Use this" next to "Try", which switches with no countdown. The trial's pause button shows "Stop the countdown" in words. On a narrow tile the two show as 24 px icons and keep their full names for screen readers | Vitest. headless Chrome: at 375 the pair is 54 px wide inside a 93 px tile |
| The tile you pick stays where it was on screen. The panels above it change height with the template, and the look check settles a moment later, so the page holds the tile still for up to 1.2 s and lets go as soon as you scroll or press a key | Vitest. headless Chrome: a Space pick moved the tile 87 to 106 px before, 0 to 1 px now, at 1280 and 375 |
| Row 3: every page already shows its name at the top at 375 and 720 (25 of 25). The folded sidebar's button now shows "Menu" and is named "Menu, expand sidebar" | headless Chrome on all 25 routes at both widths |
| Row 9: the cloud tucks itself to the screen's edge whenever a line of text or a picture is under it, as it already did for controls | headless Chrome: Dashboard, Quick edit, Settings and Themes scrolled top to bottom, 0 positions where it covered content at 375, 720 and 1280 |
| Row 7: when Describe it can't read a message, it names the nearest phrase it knows and changes nothing. "calm and quiet for studying" gets "The closest I know is “Study”." A swapped pair of letters ("arnea") still finds Arena. Typos only count in words of 5 letters or more, so "lock", "area" and "noon" aren't read as dock, Arena and neon | Vitest |
| Row 1: one sentence, in one place (`APPLY_LATER` in `src/pages.tsx`), under View full size on the Dashboard and in Quick edit: "Your theme is saved on this computer. Apply to Windows comes with the desktop app. Until then, View full size shows it at the size of this window." No date, no promise, no sign-up | Vitest. deslop 5/5 |
| The high-contrast swatch rule, the text-field ring and the palette's exception are read from the stylesheet by a test (`src/css-rules.test.ts`), since jsdom draws no CSS | Vitest |
| Each rule above fails a test when it is removed | mutation run, 31 rules |
| Fresh review, 8 Dec 2026: FAIL with 1 must-fix and 4 should-fix findings. Must-fix: a pick in the grid made the chosen tile jump. It turned out to come from the panels above changing height, not from the quiz card, and the hold above fixes it. Fixed: Describe it suggested phrases for ordinary words, and the stylesheet rules had no test. Left as is: the cloud checks 49 points under its corner on each scroll frame, a cost that was already there. The finding that the tucked cloud is too small to tap didn't hold: about 30 px of the button stays on screen, and a tap opens the chat | Vitest 404 passed, tsc, `vite build`. headless Chrome at 375, 720 and 1280, no console errors |

Not done here: row 8 is the copy pass in the theme-sharing session, and row 10 waits for the speed audit. Rechecked 9 Dec 2026: row 8 is done, none of its four phrases is left in anything the app shows (they survive only in code comments). Row 10 still waits for timing on a quiet machine. The fake clock in the preview was already hidden from screen readers.

## Polish pass 4, the dock, 8 Dec 2026

Three dock details the night shift queued after pass 3. Code: `src/dock-fit.ts`, `moveDock` and the Preview in `src/customize.tsx`, the check in `src/edit-bar.tsx`, `src/change-words.ts`, the Cloud Nine colours in `src/swatches.tsx`.

| What | How it was checked |
|---|---|
| A dock on the left or right draws its icons smaller when they wouldn't fit the screen's height. It stays 16 px clear of the screen's ends and of a top or bottom taskbar, moving only as far as it must from where the theme puts it. The theme keeps the size you set. With 24 apps at 80 px it fits | Vitest (`src/dock-fit.test.tsx`), headless Chrome at 1280 and 375: 24 tiles, 17 px clear at each end |
| Moving the dock to the right sends a clock on the right to the same corner on the left, in the same undo step, from Quick edit, the Studio and the assistant. The note reads "Dock moved to the right, clock to the left" | Vitest, headless Chrome: the clock moved to the top left |
| The theme check measures the dock's icons against the wallpaper really behind the dock. The picture is drawn small, as the theme fits it, the dock's box is averaged, and the dock's surface is laid over it at 80%. Under 3:1 the check reads "Dock icons 2.1:1, they need 3:1". It works this out when the theme changes, and loads each picture once | Vitest, where the same grey passes over a dark picture and fails over a bright one. headless Chrome: Cloud Nine reads 2.1:1, its Deep rose swatch passes |
| The Cloud Nine swatches were too light to pass on their own dock (1.6 to 2.4:1). The new ones are deeper and measure 3.6 to 4.2:1. Every other template's swatches already passed, the lowest being Ink & Paper's Sage at 4.1:1 | headless Chrome, measured on each template's own wallpaper |
| Ink & Paper's open-app mark already takes the accent, so nothing changed there. Picking Indigo turns it from rgb(217, 71, 58) to rgb(63, 90, 122) | headless Chrome |
| Each rule above fails a test when it is removed | mutation run, 14 rules |
| Fresh review, 8 Dec 2026: FAIL with 1 must-fix and 5 should-fix findings, all fixed. A side dock could overlap a taskbar or run off the screen when the theme moved it up or down. Tiled wallpapers were sampled from the wrong corner. An unreadable picture left the last number showing. A failed picture load was kept for good, and old pictures piled up. The check's pill wasn't read out when it changed. Moving the dock to where it already was could move the clock. The assistant didn't say the clock moved | Vitest 354 passed twice in a row, tsc, `vite build`. headless Chrome at 1280 and 375: Cloud Nine reads 2.1:1, Deep rose passes, 24 tiles fit, no console errors |

Waiting on Shimul: Cloud Nine's own accent (#ff6fb5) measures 2.1:1 on its dock, so that template fails the new check as it ships. A deeper pink would fix it, but that changes the template's look. Names on dock tiles wait until the dock holds apps. The change note test failed now and then in full runs under load. Its subscription now starts as the note is drawn, which should close that gap, but a flaky test can't be shown fixed in two runs.

## Polish pass 3, small details, 8 Dec 2026

Eight details from docs/details-lab/index.html (in the crackedui repo). Detail 8 there, an icon style per template, waits for Shimul's yes on iconStyle. Every motion is transform and opacity, and the template reveal is a clip-path. Reduced motion gets a short fade in place of each move. A change made from the keyboard shows no motion at all. Code: `src/motion.ts`, `src/preview-motion.ts`, `src/change-words.ts`, `src/change-toast.tsx`, `src/scrub.tsx`, `src/swatches.tsx`, `src/save-theme.tsx`, `src/edit-bar.tsx`, the Sidebar in `src/App.tsx`, the Preview in `src/customize.tsx`.

| What | How it was checked |
|---|---|
| A ring (450 ms) shows around the part of the preview that changed. A ring for a change made mid-drag waits until you let go | Vitest (`src/preview-motion.test.tsx`), headless Chrome at 1280 with real clicks |
| Picking a template spreads the new one in as a circle from where you pressed (560 ms), and the dock tiles settle one after another (240 ms, 40 ms apart). A second pick finishes the first at once | Vitest |
| A note at the bottom names each change, "Dock moved to the left", with an Undo button whose spoken name says what it undoes. After Ctrl+Z it reads "Undid: dock moved to the left". It hides after 4.5 s and leaves the Tab order. Pointing at it or tabbing to it keeps it up | Vitest (`src/change-toast.test.tsx`), headless Chrome |
| The check mark draws itself (260 ms) when a theme that failed the check passes again | Vitest |
| Number labels can be dragged sideways, 4 px a step, Shift for steps of 10, one undo step per drag. Sliders show their value above the thumb while dragged. Each arrow key press on a slider is its own undo step. A typed number past the limit is put back to the limit in the box | Vitest (`src/scrub.test.tsx`) |
| Five colours that suit each template's wallpaper sit under the accent picker, each with a colour name for screen readers, and focus stays on the one you picked | Vitest (`src/swatches.test.tsx`), headless Chrome: Neon violet set #e05cff |
| Save flies a copy of the preview into Themes in the sidebar (520 ms). The count next to Themes grows when it lands, on the icon too when the sidebar is folded. Save does nothing until it lands. Saving a design that is already in your library says "Already in your library as …" | Vitest, headless Chrome: the count read 1 after saving |
| The sidebar highlight slides to the open page (180 ms) and jumps when you move with the keyboard | Vitest (`src/sidebar.test.tsx`) |
| Each behaviour above fails its test when its fix is removed | mutation run, 3 tests strengthened after their mutation passed |
| Fresh review, 8 Dec 2026: FAIL with 2 must-fix and 6 should-fix findings, all fixed but one. The sidebar's size watcher cut every slide short in a real browser. After Undo on the note, the note never hid. Picking a template you had before could read "Undid". A clock offset the theme kept on screen left the typed number in the box. Pressing Shift mid-drag made the number jump. The count grew before the picture landed and was missing from the folded sidebar. Reduced motion got no fade for the highlight and the note. A drag now gets one note and one ring when you let go. Left as is: the tick draws by its stroke, the one motion here that isn't transform or opacity, on a 12 px mark | Vitest 326 passed, 8 mutations each caught, tsc, `vite build`. headless Chrome at 1280 and 375: the highlight moves frame by frame, the note hides 5 s after its Undo with focus on the bar's Undo, no count while the picture flies, no console errors |

Left out: names on dock tiles (the dock's slots hold no apps yet), the lab's limit on side-dock size and its seal dot for Ink & Paper, and reading the wallpaper's colours for the contrast check.

## Copy pass, 8 Dec 2026

Words only, from the copy audit (crackedui/docs/research/copy-audit.md). 18 of its 39 rows are changed. The other 21 are in files another session owns or changed in the last 20 minutes, so they wait (list below).

Changed: the first visit says "Let's find your first theme", "Relaxing" and "Back". The storage warning is shorter. Quick edit no longer promises a Studio feature, and Taskbar says "modifying Windows itself" instead of "injecting code". Assets is called Files in labels (the route and ids stay "assets"). Marketplace, Plugins and Profile describe what they will do. A page that isn't built, and the guide, say "Coming soon". Describe it says what the AI version will do, in the future tense. Themes has "Show changes" and "Open this version". The two library errors say what to do next. Pictures and themes are removed with "Remove", like shortcuts. The trial bar says "Apply to Windows is coming".

Waiting, with why:
- Sidebar search, the Modules label, "Soon", "No module called", Appearance (App.tsx sidebar) and the Coming soon tooltip (nav-tip.tsx): the main session is editing them.
- Dashboard (6 rows), Settings (2) and the cloud chat (2): the main session's files.
- Command palette "Planned" and Quick edit (3 rows): changed in the last 20 minutes.
- One shared "Apply to Windows" sentence: both pages that show it (Dashboard and Quick edit) are in the lists above.

| What | How it was checked |
|---|---|
| Tests that asserted the old words now assert the new ones (palette, pictures, themes, first visit, guide) | Vitest |
| How to use, Files, Themes, Describe it, Marketplace and Wallpaper at 375 and 1280 px, plus the first visit | headless Chrome, 15 of 15, no console errors |
| The new strings | 5/5 on the copy checker |

Second round, from the first-run re-check: Wallpaper and Developer tools say "desktop app" instead of "desktop runtime". The storage warning's button is "Copy as text". The Desktop page says older versions of CrackedUI can't open a theme that uses the grid, instead of naming a format number. The command palette says "Coming soon" for pages that aren't built. Quick edit says "Copy as text", "Apply to Windows is coming", "1 problem" or "N problems", explains a colour as a # and six digits or letters from a to f, and says apps are pinned in the desktop app. Its copy is done.

Still waiting:
- Dashboard "This computer" card (3 lines), "format 2 file" on the Taskbar and Window style pages, and "desktop runtime" in the cloud chat: the main session's files. It has the exact new words. The Dashboard isn't finished for the copy pass until it lands.

| What | How it was checked |
|---|---|
| Second round | Vitest: palette, error states, desktop, parts and developer tools tests pass |

## How to use, a first version, 8 Dec 2026

A How to use page sits first in the sidebar. It walks through a first theme in four steps (pick a template, make it yours, save it, share it), with a link to each page. It lists the keys to know and what each reach label will mean once the desktop app applies a theme. It also gives one line on how to use every page, by section. Marketplace, Plugins and Profile say "Not built yet" and have no link. Page names and icons come from the module list, so a renamed page stays right. Code: `src/guide.tsx`. Shimul decided on 8 Dec 2026 to keep it showing while the sections get more detail.

| What | How it was checked |
|---|---|
| Every built page has a line, and only built pages do. A new page with no line fails the tests, and so does a line for a page that isn't built | Vitest, and a mutation run that broke it both ways |
| The four steps link to their pages, Search and All shortcuts open the palette and the shortcut list, and a page link opens that page | Vitest; headless Chrome |
| At 375 and 1280 px: no sideways scroll, every section drawn, no console errors | headless Chrome, 6 of 6 |
| A fresh review failed the first version. Fixed since: export makes a .crackedui file only when a theme uses files you added, and only app, folder and web page shortcuts arrive switched off. The Studio line claimed every part. Lines for Shortcuts, Launcher, Wallpaper and Typography now say what is preview only, and the reach labels are in the future tense. Key combinations read with a plus, and "outside text boxes" where that holds | Vitest; the page's text scores 5/5 on the copy checker |

## Tooltips on every sidebar page, 8 Dec 2026

Pointing at a page in the sidebar, or reaching it with the keyboard, opens a tooltip beside it with what the page is for. Pages still to come say "Coming soon" and what they will do. Parts also say how they reach Windows (Native, Drawn by the app, Preview only). Screen readers hear the same words through aria-describedby. Code: `src/nav-tip.tsx`, the Sidebar in `src/App.tsx`.

| What | How it was checked |
|---|---|
| Opens after a short pause on hover, at once on the next link or from the keyboard, never on touch. Escape closes it and it stays closed while the pointer moves inside that link. It stays while the pointer is on it. It closes when its link disappears (search), when the sidebar opens or closes, on a new page, or when you start typing | Vitest (`src/nav-tip.test.tsx`, 5 tests), Brave at 1280: Studio, Marketplace and Widgets by hover, arrow keys and Tab from the search box |
| Escape still reaches an open dialog on the same press | Vitest |
| Kept inside the window on both sides, scrolls if taller than the window | code review |
| Fresh review, 8 Dec 2026: FAIL with 7 findings, all fixed (the four above, plus "not built yet" read twice in the collapsed sidebar) | Vitest 20 passed on the sidebar, tooltip and accessibility tests |

## Widgets by category, shared widgets and five new fonts, 8 Dec 2026

The Widgets page has a tab for each kind: Clock, Weather, Calendar, Countdown, Note, Battery, Music and From a link. Each kind comes in three looks (small, detailed, bold). Picking a look adds the widget, and it shows on the preview at once. Under it sit what it shows, where it sits (9 spots plus pixels), colours, font and corners, each with one line saying what it does. From a link takes an https link (GitHub page links too) or a file, shows the widget, and adds it only when you say so. A widget file holds settings only. Widgets and the new fonts are theme format 3. Code: `src/widgets.tsx`, `src/widgets-draw.tsx`, `src/schema/widgets.ts`, `src/widget-link.ts`, `src/weather.ts`, the format in `src/schema/theme.ts`.

| What | How it was checked |
|---|---|
| A theme with a widget or one of the new fonts becomes version 3 and is refused as version 2. Unknown kinds, extra fields, wrong token links, control characters and a ninth widget are refused | Vitest (`src/schema/widgets.test.ts`) |
| Shared widget files: https only, no cookies sent, reading stops past 64 KB even when the site hides the size, plain-words errors | Vitest (`src/widget-link.test.ts`) |
| Weather from Open-Meteo (no key). The city is kept on this computer, never in the theme. The last forecast stays when the service is down. Same-name towns show their region ("Berlin, New Hampshire, United States") | Vitest, and Brave: searching Berlin listed 5 distinct places, picking one drew the real forecast |
| Tabs work with arrow keys, Home and End. Adding, changing the look, editing a note, placing and removing a widget keep a valid theme | Vitest (`src/widgets.test.tsx`) |
| The look cards show example weather until a city is chosen, so the three looks differ. The desktop never shows example data | Brave at 1280 |
| Fits at 375: nothing wider than the window on the Weather, Countdown, Note and From a link tabs, no console errors | headless Chrome at 375 |
| Five bundled fonts (Playfair Display, Caveat, Oswald, Space Grotesk, Outfit, all OFL 1.1) in Typography and every font menu; each licence link names its font | Vitest, tsc, `vite build` |
| Window style kept its last settings when turned back on in a format 3 theme (bug found by the theme-sharing session) | Vitest, fails without the fix |
| Fresh review, 8 Dec 2026: FAIL with 10 findings, all fixed. Changing city mid-load no longer leaves the weather stuck, and requests time out after 10 s. A broken download always ends with a plain error. A countdown name takes spaces. Redirects to http:// and passwords in links are refused. Impossible dates (2027-02-31) and hidden or right-to-left characters are refused. The weather checks again every 10 minutes. The look cards are one radio group with arrow keys. Two widgets of one kind are both editable | Vitest 302 passed, tsc, `vite build`, headless Chrome at 375 and 1280 with no console errors |

Known limits: Music says nothing is playing until the desktop app can read it. Battery shows only where the browser shares it. Open-Meteo's free tier is for non-commercial use. The Rust theme checker is still at format 1 and hasn't run (Smart App Control blocks cargo builds).

## Polish pass 2, 8 Dec 2026

The seven problems in docs/research/polish-pass-2.md (in the crackedui repo), found from screenshots. Code: `src/assistant.tsx`, `src/dashboard.tsx`, `src/themes.tsx`, `src/welcome.tsx`, `src/cursor-sounds.tsx`, the Preview in `src/customize.tsx`, and the page grids in the six editor pages.

| What | How it was checked |
|---|---|
| The cloud never sits on a control. When a button, switch or field passes under its corner, it slides to the screen's edge with a peek showing. Pointing at the peek or pressing Tab brings it back | headless Chrome: 19 pages scrolled top to bottom at 1280 and 375, 0 controls under the cloud, and Vitest, fails without the fix |
| Editor pages fit at 375. The inspector sits under the preview and only the part tabs scroll sideways. On Cursor and Sounds the menu drops under each name instead of covering it | headless Chrome at 375: the page is as wide as the window on Studio, Quick edit, Describe it, Dock, Widgets, Wallpaper, Cursor and Sounds |
| First-visit questions: one answer per line when two would wrap "Study and focus". Themes: the card shows the full name, and Import sits next to "Your library" (its spoken name is still "Import a theme file") | headless Chrome at 375 and 1280 |
| Dashboard at 1280: What's inside moved under the preview, so both columns end within 21 px of each other | headless Chrome, measured |
| Cursor: every pointer shape square shows a small drawing of its shape until you give it a cursor of your own. An animated cursor keeps the drawing, since it only moves once applied | Vitest, fails without the fix |
| Previews: empty dock slots are soft tiles in the theme's text colour, not dashed boxes, drawn by one function (`dockTile`) so a per-theme icon style can plug in later. The date is a third of the clock's height and never under 9 px. Where the clock is under 15 px on screen, the date is hidden. A date too long for the clock's box ends in an ellipsis | Vitest, fails without the fix, and a headless Chrome zoom on the Dashboard preview |
| The dev server was reloading in a loop since about 10:51: `customize.tsx` imported `studio.tsx` and `trial.tsx`, and both imported it back. The edit bar now lives in `src/edit-bar.tsx` and the trial's state in `src/trial-state.ts`. No import loops are left in `src` | the loop stopped with no restart, and a script finds 0 import cycles |
| Fresh review, 8 Dec 2026: FAIL with 4 should-fix findings and 1 nit. Fixed: a blank square for an animated cursor, a long date cut off mid-word, labels that couldn't wrap at large text sizes. Left as is: on wide screens What's inside sits left of the details, which it follows when read aloud (it has no controls, so Tab order is the same) | Vitest 287 passed (4 workers). The 3 failures and the tsc errors are all in the Widgets page another session is rebuilding right now. `vite build` is clean |

Known limits: the date hides by the preview's width, so a theme with a very small clock loses its date in most previews.

## Desktop and Desktop shortcuts, theme format 3, 8 Dec 2026

Shimul said yes to docs/format-v3-proposal.md. Both pages are built, and the two "Soon" marks are gone from the sidebar. The Desktop page sets an icon grid over the wallpaper: its starting corner, icon size, spacing, label colour and shadow, and a tint. Desktop shortcuts adds shortcuts to apps, folders, https pages and CrackedUI's own pages, each with a name and, if you want them, an icon and a Ctrl+Alt+number hotkey. The preview draws them on every page that shows the desktop, clear of the taskbar and a side dock. Opening them comes with the desktop app. Code: `src/desktop.tsx`, `src/desktop-draw.tsx`, the format in `src/schema/theme.ts`.

| What | How it was checked |
|---|---|
| A theme says version 3 only while it uses the grid, a shortcut or an icon, and goes back to 1 or 2 when they're removed. Version 1 and 2 files still open | Vitest, 1 new valid fixture and 21 new invalid ones, each refused for its own reason |
| A shortcut can't run a script or installer: app paths must end in .exe or .lnk, a folder can't end in a type Windows runs, links must be https:// with a plain host (no login part, no javascript:) | Vitest fixtures and a page test, where `run.bat` as a folder gets "Where it goes should be a folder, not a file Windows would run." |
| App, folder and link shortcuts in a theme from someone else arrive switched off, from a plain theme file and from a .crackedui file. What's inside says how many and that they arrive off | Vitest |
| Icons are checked by their bytes (PNG, WebP or ICO), up to 512 KB and 256 × 256, travel inside a .crackedui file, and stay in the theme only while a shortcut uses them, even when another page edits the theme | Vitest |
| Each rule above fails a test when it is removed | mutation run, 9 rules |
| Both pages at 375 and 1280 px: no sideways scroll, three shortcuts drawn, the form wraps on a narrow window, no console errors | headless Chrome, 6 of 6 |
| A fresh review failed the first build. Fixed since: a folder path ending in a backslash slipped past the script check, device names (nul, com1) and hidden or text-flipping characters were allowed in names and paths, and the list of file types Windows runs was short. Hotkeys are now Ctrl+Alt+Shift+1 to 9, because on German, Polish or French keyboards Ctrl+Alt is AltGr and types a character. A second review found that a trailing space or dot (run.bat .) still got past, as did "nul " with a space and some blank characters. Path names can't end in a space or dot now | Vitest, 8 more invalid fixtures |
| Renaming a shortcut keeps an icon whose file isn't on this computer. With the grid off, Desktop shortcuts says its shortcuts don't show and offers to turn the grid on. A shortcut whose row no longer fits after icons get bigger is drawn in the next free place | Vitest, 3 page tests, and two more mutation runs that caught all 10 new rules |

## One scroll for the whole window, 8 Dec 2026

On some pages the window scrolled twice: once inside the app and once for the whole page, which slid the app up and left an empty band below it. The cause was hidden labels for screen readers in the sidebar and on pages. Their scroll boxes didn't hold them, so they stretched the page. Both scroll boxes in src/App.tsx now hold their contents.

| What | How it was checked |
|---|---|
| Each of the 24 pages is exactly the window's height and width, with no second scroll | Claude in Chrome at 1232 × 545, page height read on every page |
| Sounds scrolled to the bottom keeps the sidebar and the cloud in place | screenshot |

## Quick settings anywhere, and Light effects for slower computers, 8 Dec 2026

Shimul asked for Quick settings that can sit anywhere and be customized fully, and for the app to run smoothly on old PCs. The theme file format did not change: placement uses the frame every part already has. Code: `src/shell-parts.tsx`, `src/shell-draw.tsx`, `src/prefs.ts`, the "Light effects" block in `src/App.css`.

| What | How it was checked |
|---|---|
| Opens: By the taskbar (left, middle or right end) or Anywhere (9 spots on screen, then Move across and Move down in px). The preview follows every change | headless Chrome at 1280 and 375: centred panel measured at the middle of the preview |
| A panel by the taskbar follows it when the taskbar moves, changes height or comes and goes. A panel you placed stays put. A panel switched off comes back where it was, and only in the theme it was switched off in (the taskbar and window style too) | Vitest, each fails with its fix removed |
| Buttons: tick to add (it joins at the end), Move up or down to reorder. Focus stays on the row, and the move is read out ("Focus moved to 3 of 4"). The first four sit in the taskbar's corner | Vitest, and focus checked in headless Chrome |
| Width 280 to 480 px: 2, 3 or 4 buttons per row | Vitest, headless Chrome |
| Settings, Effects: Auto, Full or Light. Light turns off blur everywhere, the blurred wallpaper behind the app, the cloud's bob, and the full-screen wipes; dark panels become solid. Auto picks Light with software drawing (no graphics card helping), 2 processor threads or less, 4 GB of memory or less, or under 22 frames a second a few seconds after start. Auto's finding is remembered, so the next start is light from the first frame | Vitest; headless Chrome: no blur drawn in Light, Light kept after reload and on first paint |
| The Dashboard's Changes row showed "component.tray" for new parts. Every part now has its plain name | new Vitest test, fails without the fix |
| Fresh review, 8 Dec 2026: FAIL with 5 findings, all fixed: switched-off settings leaking into another theme, typing a number flipping the mode, an eager slow-computer check that didn't help the first paint, focus lost on Move, see-through layers left in Light | Vitest 240 passed (4 workers), build clean |

Known limits: typing exactly the taskbar-edge offset in Move down lands 1 px further in, so the panel keeps its Anywhere place (the format has no flag for the mode). Not tried on a real old PC; the slow check is tested by faking its inputs.

## The cloud flies into Describe it, 8 Dec 2026

The cloud now waits in its corner on every page, not only the Dashboard. When you open Describe it, it flies from the corner onto its seat next to "Type a phrase", squashes as it lands, and the page opens in a circle from that spot. When you leave, it pops back into its corner. If you open Describe it directly, the cloud is already in its seat. With reduced motion it just swaps places. Code: `src/assistant.tsx`.

| What | How it was checked |
|---|---|
| The flight lands on the seat, the page opens from it, and no frame shows the page before the cloud arrives | headless Chrome frames at 1280 x 800 and slowed to a quarter speed, no console errors |
| In a narrow window (700 x 560) the seat is below the preview: the page scrolls just enough to show it, then the cloud flies there | headless Chrome frames |
| If the trip can't be made (seat out of sight, tab hidden, an error), the cloud is simply there and the page is never left closed | new Vitest test, which fails with the guard removed |
| A chat reply still on its way when you open Describe it is dropped, so it can't change the theme with the chat closed | the same test |
| A pop-back still running when you come back quickly is stopped before the flight measures the cloud | read in the code, not run |
| Fresh review, 8 Dec 2026: FAIL with 5 findings. Fixed 4 (off-screen seat, quick return, page left closed, reply after closing). Room at the end of each page is back to 112 px, and none on Describe it. The fifth (cloud reachable behind dialogs) was not a bug: every dialog makes the whole app, the cloud included, inert | Vitest 10 of 10 in the cloud file |

## Sharing a theme with its own pictures, cursors and sounds, 8 Dec 2026

Shimul said yes to the sketch. Exporting a theme that uses your own files now makes one `.crackedui` file: a zip holding theme.json plus each picture, cursor and sound, named as the theme names them. A theme that only uses the app's own pictures still exports as the plain .json file any version reads. Code: `src/bundle.ts`.

| What | How it was checked |
|---|---|
| Export Study OS with your own picture, cursor and sound, clear all storage, import the file: the theme file is identical, the preview shows the picture, the cursor and the click sound are the same files | headless Chrome over CDP, 16 of 16 checks |
| Everything inside is checked before anything is kept: total size up to 64 MB, plain names with no folders, only stored or deflate packing, no file the theme doesn't name, each file's size and fingerprint equal to what theme.json says, the size limit for its kind | Vitest, 10 tests, each one failing when its check is removed |
| A file swapped after the theme was made, or a 26 MB picture, is refused with one plain line and nothing is kept | headless Chrome and Vitest |
| A packed file that claims to be small stops unpacking near the size it claimed, so a zip bomb can't fill memory | Vitest measures how much was unpacked |
| The files then go through the same checks as files you add yourself (real type, size, that it opens), so a renamed SVG or script can't get in | the stores' own checks, unchanged |
| A file missing on this computer is left out of the export, and the message names it | read in the code, not run |
| A bundle whose files would unpack to more than 64 MB in all is refused before any unpacking, so 60 small packed files can't fill memory either | Vitest |
| If the picture checks refuse a file (too many pixels, say), the theme still comes in and the message says "It brought 2 of its 3 files along" plus why | Vitest |
| If the library refuses the theme (it's full), the files it brought are taken back, and files you already had stay | Vitest |
| A theme that came as a plain file with names like My_Wall.PNG gets plain names on export, so the bundle it makes can be opened again | Vitest |
| A fresh reviewer (Sonnet) read it. The four items above were its findings, all fixed, and each test fails when its fix is removed | 14 bundle tests, 235 in all, tsc and the build clean, headless Chrome 16 of 16 again |

## Framed preview, designed empty states, flatter light mode, 8 Dec 2026

Piece 2 of the polish review.

| What | How it was checked |
|---|---|
| The preview sits in a frame with a caption bar, "Desktop preview" on the left and View full size on the right, on Studio, Quick edit, the part pages and Describe it. Studio's dragging, keyboard moves and drop guides work as before | screenshots at 1280 and 720, the reviewer read the canvas code |
| Empty lists on Themes, Assets, Cursor and Sounds show an icon, a title, one line and at most one button. Dashed edges only appear while a file is dragged over the page | screenshots |
| Light mode: solid white cards with a faint edge, a near-flat page, a solid sidebar, and the current page as a white pill | screenshots in light mode |
| Quick edit uses the same toolbar as the other editing pages (Undo, Redo, Save, the theme check) | toolbar 145 px from the top on every editing page |
| Save's answer ("Saved", "Give the theme a name", "the library is full") is now on screen in the toolbar, not only read out. On Quick edit, Undo puts the hex box back and clears an old "Theme file copied." | new Vitest test, which fails with either fix removed |
| Fresh review, 8 Dec 2026: FAIL with 2 findings plus a dashed box, all fixed (Save's answer only spoken, the hex box and copy line going stale after Undo, the "Not built yet" note) | Vitest 219 passed |

Known: with Blender and other projects open, the full test run at 16 workers timed out on page loads. It passed with 4 workers (`npx vitest run --maxWorkers=4`). The all-pages test now has 40 s and the page wait 10 s.

## One frame, one header, one button style, 8 Dec 2026

Piece 1 of the night shift's polish review (crackedui/docs/research/polish-review.md). Pages used to pick their own width, title layout and toolbar spot. Now they match.

| What | How it was checked |
|---|---|
| Every page sits in the same 1120 px frame, and its title starts on the same left edge as the content below it | headless Chrome on 10 pages: title and content both at 272 px (1280 wide) and 88 px (720 wide) |
| Page headers lose the icon tile. The title is 22 px, the subtitle is 14 px and at most 2 lines, with room for 2 kept, so the toolbar sits at the same height on every editing page. The Taskbar/Dock reach line moved under the preview | same run: every subtitle 14 px and 2 lines, toolbar top 145 px on Studio, Taskbar and Cursor |
| Editing toolbar: Undo and Redo are icon buttons with names and tooltips, then Save, the theme name (shortened if space runs out) and the theme check as a small pill. It stays on one row at 720 px | screenshots at 1280 and 720 |
| One button style in App.css: primary (filled, one per view), secondary (light fill, a visible edge), ghost (no edge), 32 px high or 28 px in rows. Inputs keep the stronger edge. Disabled = faded with a solid edge, never dashed. "Saved" and "In use" stay readable | screenshots in dark, light and emulated High Contrast (disabled buttons take the system's disabled colour) |
| On the first visit the welcome card's "Try it full size" is the only filled button. The Dashboard's Quick edit steps back while the card is open | headless Chrome: one filled button |
| Settings uses both columns instead of a narrow one with the right half empty | screenshot |
| Fresh review, 8 Dec 2026: FAIL with 5 findings. Fixed: two filled buttons on the first visit, faint secondary edges, "Saved" fading to 40%, no High Contrast rule for buttons, three hand-styled welcome buttons. Kept on purpose: the reserved second subtitle line | Vitest 218 passed, tsc clean, build clean |

Known: a much longer subtitle or a window narrower than 720 px could still make a third line, since nothing cuts it off. Quick edit's buttons under the preview are not the shared toolbar yet.

## When something goes wrong, 8 Dec 2026

Every failure found now gets one plain line and a way out. (The night shift's other idea, sharing a theme with its pictures, needs a new file type, so it waits under "Waiting on Shimul".)

| What | How it was checked |
|---|---|
| Storage full or blocked: edits used to stop saving without a word. Now a card floats at the bottom: your changes aren't being saved and will be lost when the app closes, with Copy theme file. Without a clipboard it points to Developer tools. It goes away once saving works again | Vitest; real Chrome with storage made to fail: the card shows, the page doesn't move |
| A theme whose picture isn't on this computer says so in Quick edit, Studio and What's inside, with what to do: pick another or add the picture | Vitest; real Chrome with a theme naming holiday.jpg |
| A cursor or sound that isn't on this computer names the file on the Cursor and Sounds pages and says what's used instead. It no longer flashes "Missing file" before your files have loaded | Vitest |
| Developer tools: Copy without a clipboard now says so on screen (it was only read to screen readers), a dropped file that can't be read says so, and the page opens when storage can't be read. Changing light or dark no longer fails when storage is blocked | Vitest |
| Already covered and checked again: library save, rename and import messages, the 256 KB cap, picture, cursor and sound checks, storage that won't keep files, and the font-not-installed line | the reviewer read each path |
| Fresh review, 8 Dec 2026: FAIL with 5 findings, all fixed (the hidden Developer tools message, two storage reads that could crash, the unreadable drop, the Cursor and Sounds pages, and the card pushing the page down and keeping an old message) | Vitest 218 passed |

Known: if storage is already blocked when the app opens, the card shows at the first edit, not before.

## Accessibility audit fixes, 8 Dec 2026

The night shift's WCAG 2.2 AA audit (crackedui/docs/research/a11y-audit.md) failed with 3 serious findings. All of them are fixed.

| What | How it was checked |
|---|---|
| Windows High Contrast: switches, selected options, the sidebar's current page and the search fields' focus are drawn in system colours, so on and off, chosen and not chosen, still look different | real Chrome with forced colours emulated: off is a white thumb on black, on is the highlight colour; the current page and the selected Appearance button are outlined |
| Each page names itself in the window title ("Studio · CrackedUI"). Moving to another page puts focus on its heading, so a screen reader says where you are and Tab starts from the top. Opening the app doesn't move focus | Vitest, including opening at / and the jump to the Dashboard; real Chrome: a sidebar click focuses the heading, a launch with no address leaves focus alone |
| Switch names start with the label you see ("Hide until pointed at (dock)"), so speech control finds them | Vitest on 9 pages: every switch in a labelled row starts with that row's label |
| The trial bar is darker and its second line brighter: at least 6:1 even over a white picture, worked out from the colours. A Stop the countdown button holds the trial until you choose, however it was started | Vitest; real Chrome over Ink & Paper |
| Smaller fixes: the palette and shortcuts search rows show a 2 px focus line; the sidebar's section names aren't headings any more, so the page title is the first one; switches and the Ctrl K button are 24 px tall; the clock inside previews isn't read out; the same chat reply twice is announced twice | Vitest 210 passed; Chrome measured the Ctrl K button at 24 px |
| Fresh review, 8 Dec 2026: 3 issues found, all fixed. Launching the app moved focus to the heading (through the jump from / to the Dashboard). High Contrast still hid the selected button-style options, the sidebar's current page and the search fields' focus | Vitest; real Chrome |

Left as is: sliders are 16 px tall, which the spacing exception most likely covers (not measured case by case); the eight bordered text fields already show the 2 px ring on keyboard focus. Not tested: a real screen reader, real Windows High Contrast themes (only emulated), 200% zoom.

## A faster start, 8 Dec 2026

| What | How it was checked |
|---|---|
| Every page except the Dashboard is its own file, fetched the first time it's opened. React, the router and zod get files of their own. The JavaScript the first screen loads went from 652 kB (198 kB gzipped) in one file to 554 kB (172 kB gzipped) in 6, and the build's over-500 kB warning is gone. Most of what's left is React, the router and the theme checker, which the app needs before it can show anything | `vite build`, plus a script that adds up the entry file and everything it imports |
| Clicking to a page keeps the current one up until the next arrives. A thin bar shows only if that takes longer than 150 ms, and the page says it's busy to screen readers. Opening a page straight from its address shows its real header first, so nothing moves when the rest arrives | real Chrome on the built app with the page's file held back: the old page stays, the bar is hidden at 60 ms and showing at 460 ms, the header is in the same place before and after; all 24 sidebar pages open with the right heading and no console errors |
| If a page's file can't be fetched, the page says "Themes didn't load", with Try again and Go to the Dashboard, and the sidebar stays | Vitest (fails without the fix); real Chrome with the file made to fail on purpose |
| Fresh review, 8 Dec 2026: FAIL, fixed. A file that couldn't be fetched showed React Router's developer error screen in place of the whole app, with no way back. The catch-all page was lazy for nothing, because its code is in the startup file anyway | Vitest 197 passed |

Known: pages with their own intro text (Taskbar, Cursor and a few others) can grow by one line when they arrive after a direct first load. In the app that only happens on a reload, because it always starts on the Dashboard.

## Diagnostics, Save in Quick edit, clearer names, 8 Dec 2026

| What | How it was checked |
|---|---|
| Settings > About has Copy diagnostics: the app version, where it runs, appearance, window size, and counts about your theme and library. Never a theme name, file name, folder, pinned app or problem message. See what gets copied shows the exact text first. If copying fails, or there's no clipboard at all, the text opens to copy by hand | Vitest: a theme full of names, paths and file names, and none of them appear; the copied text equals the shown text; no clipboard shows the text. Real Chrome: the text at 1280 px, no console errors |
| Quick edit has Save to library, the same button as the Themes page: a name the first time, new versions after | Vitest; real Chrome: saved "Night work", the button turns to Saved, the library has it |
| Names: the sidebar section is Parts, Quick Customize is Quick edit, Shortcuts is Desktop shortcuts (so it isn't confused with keyboard shortcuts), AI assistant is Describe it, and Windows, Start and Tray are Window style, Start panel and Quick settings, the same names What's inside and version compare use | Vitest; real Chrome: sidebar and page titles |
| Fresh review, 8 Dec 2026: FAIL, all fixed. With no clipboard the Copy buttons (diagnostics and theme file) did nothing; they now fall back. The sidebar said Tray and Start where the rest of the app said Quick settings and Start panel. The helper's reply still said "AI assistant" and promised an API key | Vitest 196 passed |

## Keyboard shortcuts you can find, 8 Dec 2026

| What | How it was checked |
|---|---|
| One list of every shortcut the app really handles, kept in src/shortcuts.tsx. Settings shows it, ? opens it from any page as a searchable dialog, and Ctrl+K offers "Keyboard shortcuts" with its key | Vitest: ? opens, search filters, Escape closes and returns focus, ? in a text box types a ?, nothing opens during a trial; real Chrome at 1280 and 720 px with a real ? key press, no console errors |
| The template keys from the Dashboard are in the list too | Vitest |
| Fresh review, 8 Dec 2026: FAIL, all fixed. Ctrl+K could open the search on top of this dialog, and closing it woke the page behind; Ctrl+K now waits while another dialog is open. Escape stopped working after a click on the list; it now works wherever focus is. Ctrl+Z could change the theme behind any dialog; now it waits. The Enter line was wrong for the template you're on, and the search, Home, End and Esc keys were missing | Vitest 191 passed; real Chrome: ? then Ctrl+K leaves one dialog and the page behind inert, a click on the list then Escape closes it and wakes the page |
| Version compare, second review: a different picture under the same file name, six or more pinned apps, a taskbar move giving extra lines for Start and Quick settings, and a dock in a corner, all fixed with tests. Pinned apps now say what was added, taken out, reordered or pointed elsewhere | Vitest |

## Compare saved versions, 8 Dec 2026

| What | How it was checked |
|---|---|
| Each earlier version in the library has Changes: a plain list of what's different in the newest version, such as "Accent colour #5cd2ff to #ff7a59" or "Dock position bottom to left". A part added or removed is one line. Open loads exactly that version and leaves the library alone | Vitest: Open deep-equals the saved version; real Chrome at 1280 and 720 px, no console errors |
| A test changes every field of the every-part fixture one at a time and fails if any visible change goes unreported. Only ids, file fingerprints, the version number and compatibility are left out on purpose | Vitest |
| Fresh review, 8 Dec 2026: FAIL with 9 findings, all fixed. A new wallpaper read "Wallpaper added"; it now names both pictures. On/off settings read "12-hour off to on"; now "Clock 12-hour time turned on". Raw ids like alt+space and night-light now use the app's own labels. Moving a part gave two lines; now one. A dock moved from the bottom to the top read "bottom" both times. A pinned app pointed at another program under the same name went unreported. Two docks, or a colour named like a part, could hide a change. The Changes button's spoken name didn't contain "Changes". An old version without a dock didn't open exactly as listed | Vitest 188 passed; real Chrome: "Theme accent colour #5cd2ff to #ff7a59", "Dock position bottom to left", "Dock icon size 48 px to 56 px", "Clock 12-hour time turned on" |

## Keyboard preview of templates and What's inside, 8 Dec 2026

| What | How it was checked |
|---|---|
| In the Dashboard template grid, arrow keys, Home and End show a template in the card at the top without switching to it. Enter tries it for 15 seconds, Space or a click switches, Escape ends the preview. A hint under the grid teaches the keys | Vitest; real Chrome at 1280 and 720 px with real key presses: ArrowRight previews Study OS while Midnight City stays chosen, Enter opens "Trying Study OS", no console errors |
| What's inside, on the Dashboard (your theme or the template being previewed) and on every saved or imported theme in the library: parts, files and their types, pinned apps, what it leaves to Windows, plus three statements about what a theme can't do | Vitest against all six templates and every valid fixture |
| The statements are tested, not just written: a web link as a file name, an extra field and a CSS url() are all refused, and an imported file with 2 pinned apps arrives with none. A test fails if the theme format gains a field the summary doesn't cover | Vitest |
| When a launcher has web search on, the summary says so, so "doesn't go online by itself" isn't overstated | Vitest |
| Fresh review, 8 Dec 2026: FAIL with 6 findings, all fixed. "Stored in the theme" was wrong, because a theme file names its pictures and doesn't hold them; it now says "named files, never web links". Files listed but not used made Files contradict Leaves alone; only used files count now. "Added on this computer" wasn't backed by anything; pinned apps now say they open programs, with a neutral icon instead of a tick. The preview wasn't announced; a status line now says it once when a preview starts. After a trial, the template you'd just gone back from stayed on show; a preview now starts only from arrow keys. Focus in the search box was lost when the window narrowed | Vitest 175 passed, 1 skipped; tsc clean; real Chrome at 1280 and 720 px: the grid doesn't shift while arrowing, Escape from a trial leaves the hero on your theme, no console errors |

## Sidebar on narrow windows, 8 Dec 2026

| What | How it was checked |
|---|---|
| Under 900 px the sidebar starts as icons and follows the window across that width, until you open or close it yourself; then your choice stays | Vitest; real Chrome: at 720 px the page gets 664 px instead of 480, at 899 px icons, at 900 px full, no sideways scroll at any width |
| The cloud on the Dashboard doesn't cover content at the top or the bottom of the page; while scrolling it passes over content, like any floating button | Real Chrome at 720, 900 and 1280 px: at 720 x 800 the hero picture ends at y 479 and the cloud starts at y 704 |

## Plain words for three labels, 8 Dec 2026

| Was | Now | Where |
|---|---|---|
| Needs | Changes | Dashboard, what the theme holds |
| Shared styles | Colours and fonts; a linked field says "Follows the theme's accent" | Studio tab and every style field; Developer tools card |
| Sits | Shows (Above windows / On the desktop) | Studio, Dock and Clock |

Checked: Vitest 167 passed, tsc clean, Studio screenshot at 1280 px.

## First visit and template mood lines, 8 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| Each template has a one-line description of what its wallpaper shows and how it feels, kept in the theme file itself | Vitest: every template has one; checked against all six wallpapers |
| A first visit opens with two questions on the Dashboard. The answers pick a template, and Try it full size opens the 15-second trial. Show another and Start over are there; Skip hides it for good | Vitest; real Chrome with a fresh profile at 1280 and 720 px: 3 clicks to a themed trial, the card gone after a reload, no console errors |
| Someone who already has a theme saved never sees it | Vitest |
| The second click of a double-click isn't taken as the next answer, though the next question's buttons appear under the pointer | Vitest; real Chrome: a double-click on Study and focus, then on Work, leaves the pointer over Dark and Either and the card still on question 2 |
| When the card goes, after Keep or Skip, focus moves to Start from a template instead of being lost | Vitest; real Chrome, keyboard Enter on Keep it |
| Fresh review, 8 Dec 2026: 5 findings, all fixed. The mood lines no longer claim a purpose the picture doesn't show, and "new moon" became "crescent moon". Focus after Keep, the double-click, the step 3 heading now reads the mood line, no aria-pressed on buttons that move on, one name per question | Vitest 167 passed, 1 skipped; tsc clean |

## Try a theme for 15 seconds, 8 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| Try on any template card (Dashboard) or from Ctrl+K shows that theme at the size of the window, with Keep it and Go back. With no choice, it goes back after 15 seconds, the way Windows undoes a display change nobody confirms. Pointing at the bar holds the countdown | Vitest, with a fake clock for the timeout and the pause |
| Go back, Escape and the timeout leave the theme and the undo history exactly as they were. Keep leaves one undo step. Changing the theme during a trial counts as Keep | Vitest |
| View full size replaces the dashed Apply to Windows button on the Dashboard and Quick Customize | Vitest; real Chrome at 1280 and 720 px: focus moves to Keep it, the page behind goes inert, no console errors |
| Fresh review | Found 5 issues and 4 smaller ones, all fixed. Closing the window mid-trial could save the trial theme over your work; now what you had is saved. Keyboard users couldn't hold the countdown; now focus in the bar holds it (real Chrome: a mouse click runs the timer, Enter from the keyboard holds it). Escape stopped working after a click on the picture. Messages to screen readers could go unspoken. The countdown showed a wrong number for a moment. Focus didn't come back to the Try button |

### Not checked yet

- Apply to Windows itself. When it comes, it should reuse this bar, so a theme that breaks the desktop can't stay.

## Theme format 2: Taskbar, Launcher, Start, Tray, Windows, Cursor and Sounds, 8 Dec 2026

Shimul agreed to [format 2](format-v2-proposal.md) in the chat on 8 Dec 2026.

### Works and checked

| What | How it was checked |
|---|---|
| The theme format knows four new parts the app draws itself (taskbar, launcher, start panel, quick settings), a frame style for the app's own windows, and cursor and sound files. A file says format 2 only when it uses one of them, so every older file still opens and exports stay format 1 when they can | Vitest: 8 new fixtures that must fail, one that uses every part, and an export test |
| Taskbar, Launcher, Start, Tray and Windows each get a page with a large preview and their own settings. The preview draws the taskbar on every desktop, lifts a bottom dock above it, and shows the launcher, start panel, quick settings or a window as if just opened | Vitest; screenshots at 1280 and 720 px |
| Start and quick settings open just clear of the taskbar and follow it when it moves or changes height | Vitest |
| Turning a part off takes it out of the theme; turning it on again brings back its settings. One Undo removes a part just added | Vitest |
| Cursor and Sounds: add .cur, .ani or .wav files, checked by their first bytes and stored once on this computer, then give each of the 13 pointer shapes or 4 moments one of them. Point at a square to try a cursor, or press Play to hear a sound | Real Chrome with Windows' own aero_arrow.cur, aero_busy.ani and Windows Ding.wav: added, assigned, still there after a reload, no console errors |
| A theme names only the cursor and sound files it uses. Picking a wallpaper used to replace the whole list of files and would have dropped them; it keeps them now | Vitest |
| Importing a format 2 theme names missing cursor and sound files as such, not as missing pictures | Vitest |
| Fresh review | Found 9 issues, 8 fixed with tests. Start-panel pinned apps came in with an imported theme (now left out, like dock pins). A window border could link to a style that doesn't exist. A cursor imported under another name showed as missing. Start and Tray stayed at the top after the taskbar went. The on/off switch lost keyboard focus. Plus a sound blurb that claimed sounds already play, an id clash, and a corner-placed dock drawn over the taskbar |
| The sidebar marks the modules that have no page yet with "Soon", and pages no longer show milestone numbers | Screenshot |

### Not checked yet

- **crates/theme (Rust) is still format 1.** The Rust build is blocked, so it hasn't been updated or tested. The app's checks are in TypeScript, and the Rust copy must catch up before Apply to Windows.
- Nothing here changes Windows yet. The real taskbar, Start menu, cursor and system sounds stay as they are until the desktop app can apply a theme.
- Animated .ani cursors stand still in the preview. They move once applied.
- Sounds are checked by their header, not decoded, so a damaged WAV shows up only when Play fails.
- A switched-off part's settings last until the app closes.
- Picking a template replaces the whole theme, including its cursors and sounds. Ctrl+Z brings it back. This is how templates already worked, so it's left as it is.

## Your own pictures and the command palette, 8 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| Add your own JPEG, PNG or WebP pictures (up to 25 MB), by button or by dropping them on the Assets page. Each is checked by its first bytes, decoded once, and stored once by its hash | Vitest; real Chrome with IndexedDB: a picture set as wallpaper is still there after a reload |
| Use a picture as the wallpaper from Assets, the Studio, Quick Customize or the palette. The preview, Typography and the app's own background all show it | Real Chrome screenshots at 1280 and 720 px |
| Delete a picture with Undo; themes that use it show their background colour until it's back | Vitest |
| Ctrl+K opens one box for pages, actions, templates, saved themes and wallpapers. Text that matches nothing goes to the built-in helper as one undo step | Vitest: keyboard, focus return, save, undo |
| Accented letters no longer split names: "Été" now gives the id "ete", not "e-te" | Vitest |
| Fresh review | Found 4 bugs and 5 smaller issues, all fixed with tests. The file name you gave a picture went into exported themes; now it never does. A full disk could still say Added. Undo got lost when you added another file. A click in the palette took the keyboard away. Plus a pixel limit before decoding, waiting for the first load, grouped results, and the page behind made inert |

### Not checked yet

- IndexedDB inside the real app window (WebView2). It's the same engine as Chrome, but the Rust build is still blocked.
- A theme file you export names its picture but doesn't carry it. Packing pictures into a shared file is still to come.

## Dock, Wallpaper, Widgets, Settings and AI assistant pages, 8 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| Dock, Wallpaper and Widgets (the clock) each get a page with a large preview and only that part's settings, sharing the Studio's editors, undo and save | Vitest and screenshots at 1280 and 720 px |
| Settings: appearance, the keyboard shortcuts the app really handles, what's kept on this computer, Start over with Undo, version, and the open-source licences (Nunito's licence text ships with the app) | Vitest and screenshots |
| AI assistant: the built-in phrase helper on a full page, with every phrase it knows one click away; each message is one undo step. The page says plainly that the AI version isn't built | Vitest checks that every listed phrase is understood |
| Fresh review | 4 issues found, all fixed: focus lost after Undo on Start over, "Show the clock" not understood when the clock was already on, a Ctrl+Z hint that didn't work from the text box, and page subtitles describing features that aren't built |

### Not checked yet

- "Running in" on Settings asks the Rust side for the system details, so it only fills in inside the real app window. The Rust build is still blocked.

## Themes, Developer tools and Typography, 8 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| Save the working theme under a name, save new versions (last 10 kept), open, rename, duplicate, delete with Undo | Vitest, plus a full run in headless Chrome |
| Export a theme as a .crackedui.json file and import it back | headless Chrome: the exported file re-imports as a valid theme |
| Imports are checked like a stranger's file: pinned apps left out, ids kept apart from templates and the open theme, a missing dock added, missing pictures named | Vitest, including the shipped fixture with no components |
| Developer tools: the theme file, what applying it needs, shared styles in use, pictures, and a checker for any pasted or dropped file | Vitest and screenshots |
| Typography: five fonts drawn on your wallpaper, each checked against this computer | Vitest and screenshots; Rounded shows as not installed on this PC |
| Fresh review | 4 serious bugs found in the library (crash on a theme with no dock, rename, ids, import), all fixed with tests |

### Not checked yet

- Saving an exported file to disk inside the real app window. Headless Chrome doesn't save downloads, and the Rust build is still blocked.
- Dropping files on the window in the real app. `dragDropEnabled` is now off in tauri.conf.json so the page gets the drop, but that only shows once the app builds.
- Saved themes live in localStorage behind src/library.ts, so a file store can replace it later without touching the pages.

## Studio, 8 Dec 2026 (first piece of milestone 3)

### Works and checked

| What | How it was checked |
|---|---|
| Pick a part (wallpaper, dock, clock, shared styles) from the row or on the canvas, edit every field the v1 format has | Vitest, plus screenshots at 1280 and 720 px in dark and light |
| Style fields use a shared style or their own value, and the file stays valid either way | Vitest (checkTheme after each change) |
| Undo and redo for every change in the app (Studio, Quick Customize, Dashboard, cloud chat), Ctrl+Z and Ctrl+Y. A slider or drag counts as one step | Vitest (3 store tests, 1 page test) |
| Drag the clock (kept on screen, re-pinned to the nearest third on release) and the dock (dropped on the left, right or bottom edge) | real mouse drags in headless Chrome, then two undos back to the start, with no console errors |
| Arrow keys move the selected part when the canvas has focus | Vitest |

### Not built yet

- Your own pictures: they need the asset library (milestone 2), which needs the Rust side.
- Pinned apps in the dock: they need a native file picker.
- More component types (taskbar, launcher, widgets) arrive with their milestones. The canvas handles the two the v1 format has.

## Milestone 1, 7 Dec 2026

### Works and checked

| What | How it was checked |
|---|---|
| UI type-checks and builds | `npm run build` passes |
| 23 modules, each with its own page; unknown addresses go to the Dashboard | Vitest (3 tests) and a headless Chrome run |
| Sidebar search, empty state, arrow keys and End, collapse (labelled icons, search cleared) | headless Chrome at 1280×800 and 900×700, 13 of 13 checks |
| Dark and light mode, remembered after a reload, applied before first paint | headless Chrome, plus screenshots of both modes |
| No console errors and no sideways scroll | headless Chrome |
| Fresh review | a read-only reviewer found 5 issues, all fixed: the sysinfo signature, search staying active after collapse, an overstated taskbar claim, light accent contrast, and a theme-load race |

### Not checked yet

- **Rust compile, `cargo test` and the real app window.** Windows Smart App Control blocks the build scripts cargo runs (os error 4551). The registry still reads `VerifiedAndReputablePolicyState = 1` (on). Once it reads 0, run `cargo test` in `src-tauri`, then `npm run tauri dev`.
- Saving the theme mode with tauri-plugin-store inside the real app. The browser path, through localStorage, is checked.
- The Windows claims in `src/modules.ts` (borders only on the app's own windows, no system font change, live wallpaper behind apps). Each one gets checked against Microsoft Learn when its milestone starts.

### Proposed milestone map

The milestone shown on each module page is a proposal, not a promise: 2 assets and storage, 3 Studio and the first customization pages, 4 wallpaper, cursor, sounds and widgets, 5 themes, apply and rollback, and the drawn dock, taskbar and launcher, 6 AI assistant, 7 marketplace, plugins and community, 8 developer tools and release.

### Still open from the plan

- The checklist calls for Badge, Dialog and other UI primitives. Milestone 1 uses only what its pages need. The rest come when a page needs them, not as unused code.
- Content Security Policy: set on 8 Dec 2026 (see "The app window gets a security policy"). Checked in Chrome only, not yet in the app window.
- Product name, licence, and whether this lives in its own GitHub repo: not decided.

## New themes from demand research (in progress, 8 Dec 2026)

Research: crackedui/docs/research/theme-demand.md. Pinterest (Pinsearch, Dec 2026) and Google keyword lists agree that anime, pink and nature lead the named styles; the six templates have no anime, green nature, space or winter theme. Order: Sakura Line (anime), Fern Hollow (nature), Low Orbit (space), First Snow (winter).

- Sakura Line wallpaper: public/wallpapers/sakura-line.jpg, 3840x2160 (1.6 MB), and small/sakura-line.webp (18 KB), drawn by resources/wallpaper-src/sakura-line.py (seeded SVG on a 1920x1080 canvas, rendered at 2x by resources/wallpaper-src/render.sh). Redrawn after Shimul said v1 looked like AI slop: real five-petal flowers, bark, signal detail, vending machine, mirror, gravel, asphalt. The big preview will download the 1.6 MB file; a 1280 px copy for the preview would fix that.
- Theme file: resources/theme-drafts/sakura-line.json, a format 3 theme with every part (pills taskbar, launcher, start, quick settings, three widgets, window style, desktop grid, three page shortcuts). It passed the full theme check while in default-themes.
- Waiting on Shimul: bundled templates are kept at format 1 on purpose (test "every template is still a version 1 file"; crates/theme is still v1). A full-ecosystem template needs format 3.
- Once that is decided, these need one line each: swatches.tsx SUITS, welcome.tsx PICK, live-wall SCENE_OF (or the test allows a still template), assistant.tsx names, theme.test count, inside.test's "next template" line, crates/theme count (6), and crackedui/scripts/sync-templates.mjs.
- Not done yet: cursor and sound files (templates can't ship built-in cursor or sound assets yet), a living version of the scene (live-scenes.ts is the builder's).

### Catppuccin Mocha template (8 Dec 2026)
- Why: the most loved desktop themes are palette worlds that match across every app (GitHub stars seen 8 Dec 2026: Dracula 23.6k, Catppuccin 20.0k, Gruvbox 15.9k, Tokyo Night 8.4k, Nord 6.9k). Catppuccin is MIT. The Wallpaper Engine Workshop's most-subscribed list is painted or animated scenes.
- Parked in resources/theme-drafts/catppuccin-mocha.json until it's complete (moved out of default-themes at the night shift's request, so other sessions get green runs). Format 3: Mocha colours, mono font, pill taskbar, calendar, weather, media and battery widgets) and public/wallpapers/catppuccin-mocha.jpg, drawn by resources/wallpaper-src/catppuccin-mocha.py.
- Before shipping it needs: swatches SUITS, a welcome PICK slot + mood line, assistant TPL_WORDS, a live "mocha" scene, then theme.test.ts and crates/theme counts 6→7. Its description credits the Catppuccin palette (MIT).
- Sakura Line v3 (ink woodblock) was rejected; draft stays in resources/theme-drafts.
