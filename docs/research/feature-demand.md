# Which desktop customization features Windows users want most

Date: 8 Dec 2026 (all "seen" dates are this day). Question: which features have the strongest positive demand, so CrackedUI can pick what to build next. Pain points and theme demand are in `user-pain-points.md` and `theme-demand.md`; not repeated here.

Labels: [confirmed] = official data or 2+ independent sources. [likely] = one good source. [unverified] = weak or anecdotal.
"Today" = can ship in the app now. "Native" = needs the Windows desktop build (blocked for now).

## Method and strongest numbers

- Windhawk install counts, the best "what do people actually install" list: [windhawk.net/mods/popular](https://windhawk.net/mods/popular), seen 8 Dec 2026, [confirmed] (official counts). Counts are installs of one mod each, so features split across mods add up to more.
- Microsoft Feedback Hub votes, via press: [BleepingComputer, 14 Jun 2025](https://www.bleepingcomputer.com/news/microsoft/windows-11-users-want-these-five-features-back/), [Neowin, 3 Dec 2021](https://www.neowin.net/news/here-are-the-top-10-changes-that-windows-11-needs-according-to-the-public/), [The Verge, 20 Apr 2023](https://www.theverge.com/2023/4/20/23690960/microsoft-windows-11-taskbar-never-combine-app-icons-labels-features). Votes drift (Neowin's own Dec 2021 follow-up showed swings up to 40%), so treat them as order of magnitude.
- Rainmeter skin statistics (3,338 skins on DeviantArt, data of 3 Apr 2025): [Rainmeter forum, 13 Jun 2025](https://forum.rainmeter.net/viewtopic.php?t=45365), [likely] (one community analyst, but he used real download fields).
- GitHub reactions on feature requests (read with `gh api`, seen 8 Dec 2026). Reaction counts are small everywhere. Seelen's top request has 10 reactions, so I weight comments and repeats across issues more than raw votes.

## 1. Ranked features

### 1. Make the taskbar look different (transparent, blurred, styled)
- Windhawk "Windows 11 Taskbar Styler": 1.1M installs. "Translucent Windows": 185.9K. [confirmed]
- TranslucentTB has 21,118 GitHub stars ([repo](https://github.com/TranslucentTB/TranslucentTB), seen 8 Dec 2026). Rainmeter's "TranslucentTaskbar 1.2" has 1,393,476 DeviantArt downloads (3rd most downloaded skin of all). [confirmed]
- Reddit, May 2025: a Windows setup post with 806 points asks for "border radius and blur strengths" to be customisable ([r/Windows11](https://www.reddit.com/r/Windows11/comments/1kjg34a/windows_can_look_really_good_with_some_effort/)). [likely]
- CrackedUI could ship: **Today** for its own taskbar and dock (blur, opacity, radius, tint sliders in Quick edit). **Native** to restyle the real Windows taskbar.

### 2. Taskbar position, size and behaviour (top or sides, small, never combine, auto-hide)
- Feedback Hub: "move the taskbar to the top and sides" 24,046 votes and 2,086 comments ([BleepingComputer, 14 Jun 2025](https://www.bleepingcomputer.com/news/microsoft/windows-11-users-want-these-five-features-back/)). "Never combine and show labels" 26,000+ votes ([The Verge, 20 Apr 2023](https://www.theverge.com/2023/4/20/23690960/microsoft-windows-11-taskbar-never-combine-app-icons-labels-features)). [confirmed]
- Windhawk: "Taskbar height and icon size" 335.5K, "Taskbar auto-hide when maximized" 126.8K, "Taskbar auto-hide speed" 43.6K, "Taskbar Labels for Windows 11" 38.2K installs. [confirmed]
- Microsoft is now building it: taskbar on any edge plus a smaller taskbar, in the Insider Experimental channel from 15 May 2026 ([Windows Insider blog](https://blogs.windows.com/windows-insider/2026/05/15/improving-windows-quality-making-taskbar-and-start-more-personal/)), and in the Beta build of 31 Jul 2026 ([Microsoft Learn](https://learn.microsoft.com/en-us/windows-insider/release-notes/beta/preview-build-26220-9022)). Auto-hide is not supported in the new positions yet. [confirmed] I did not check whether it reached stable Windows.
- Seelen UI: ungroup apps in the dock (#855), "merge dock with toolbar" (#1469), Task View and show-desktop buttons (#1008). [likely]
- CrackedUI could ship: **Today** position (top, sides), size, ungroup and labels for its own taskbar, plus the Windows-10-style layout as a preset. Watch: once Windows ships this, the pure "move the real taskbar" value drops, and styling plus auto-hide in every position stays open. **Native** to replace the real one.

### 3. Mac-style dock motion and smooth window animations
- Windhawk "Taskbar Dock Animation" (icons zoom on hover like macOS): 563.7K installs; its fork "Taskbar Dock Animation Plus" 53.1K. "Windows Animations" 166K. "Slick Window Arrangement" 77.7K. [confirmed]
- CrackedUI could ship: **Today** magnify, bounce and spring on its own dock, which is its strength (UI and motion). **Native** for window minimize and open animations on other apps.

### 4. Widget suites: clock and date, system monitor, music, weather
- Rainmeter skin genres on DeviantArt: Suites 1,275, Time and Date 491, System Monitoring 381, Music Players 295, Docks and Launchers 249, Weather 129. Total downloads 45,576,399. [likely]
- Top downloads: Omnimo 5.0 suite 2,165,272; "Fountain of Colors" music visualizer 1,652,809; Mond (minimal clock, weather, music) 1,156,757. [likely]
- Windhawk "Taskbar Clock Customization" (custom format, weather, CPU, RAM, GPU, network speed, media info): 127.7K installs. [confirmed]
- Seelen: weather widget (#45, 5 comments), configurable weather location (#919, 4 comments), network speed (#46), VPN status (#826). [likely]
- Reddit, Apr 2026, 56 points: a user says Seelen replaces Rainmeter, a dock app, wallpaper tools and Windhawk in one ([r/desktops](https://www.reddit.com/r/desktops/comments/1svbtxc/windows_desktop_setups/)). [unverified] (one post)
- CrackedUI could ship: **Today** audio-reactive music visualizer, more clock styles, a "suite" bundled per template. **Native** for real CPU, RAM, GPU, network and "now playing" data.

### 5. Colours that follow the wallpaper
- The Rainmeter skin MD3-Windows (Material You colours from the wallpaper) has 2,320 GitHub stars ([repo](https://github.com/runixe786/md3-windows)). Its paid version has 458 sales on [Gumroad](https://maybesahil.gumroad.com/l/MD3-Windows-v5) (seen 8 Dec 2026). A Rainmeter colour plugin skin shows 969 downloads ([Rainmeter forum, 4 Mar 2024](https://forum.rainmeter.net/viewtopic.php?t=43708)). [confirmed]
- Reddit: "wallpaper-based theming" mockup 239 points in 2021 ([r/Windows_Redesign](https://www.reddit.com/r/Windows_Redesign/comments/nlmgjl/multiple_pictures_what_if_windows_had_a/)), and an Apr 2026 wish "tinted based on my desktop wallpaper" ([r/windows](https://www.reddit.com/r/windows/comments/1se81ko/what_are_your_favorite_ways_to_customize_your_pc/)). [likely]
- CrackedUI could ship: **Today**, already in progress. Differentiator: it recolours widgets, taskbar, cursor and sounds together, not only widgets as the Rainmeter skin does.

### 6. Scroll for volume and fast quick controls
- Windhawk "Taskbar Volume Control" 185.7K installs, per-app version 52.4K. [confirmed]
- Seelen: volume mixer (#237, 10 comments), scroll to change volume (#263), more quick-settings options (#329), brightness indicator (#613). [likely]
- Reddit, Apr 2026: wish for a light/dark switch in the quick settings area ([r/windows](https://www.reddit.com/r/windows/comments/1se81ko/what_are_your_favorite_ways_to_customize_your_pc/)). [unverified]
- CrackedUI could ship: **Today** scroll-on-widget behaviour and a theme or dark toggle in its quick settings. **Native** for the real system volume and per-app mixer.

### 7. Control of the system tray (hide, pin, space)
- Windhawk "Taskbar tray system icon tweaks" 89K, "Taskbar tray icon spacing and grid" 49.8K installs. [confirmed]
- Seelen's most-reacted item is a tray question (#1037, 17 reactions, 31 comments); "pin tray apps" #422 (7), #930 (3). YASB's top issue is "System Tray Icons" (#30, 11 reactions). [confirmed] (two independent repos)
- CrackedUI could ship: **Native** only. **Today**, a tray area in its own bar with pin and hide rules, using mock items.

### 8. Window tiling and layouts
- PowerToys: "Full window manager with layouts" 382 and 293 thumbs-up in the two top requests ([#269](https://github.com/microsoft/PowerToys/issues/269), [#4](https://github.com/microsoft/PowerToys/issues/4)); virtual desktops per monitor 339 ([#58](https://github.com/microsoft/PowerToys/issues/58)). PowerToys has 141,920 stars; FancyZones is one of its core utilities ([docs](https://learn.microsoft.com/en-us/windows/powertoys/)). [confirmed]
- Tiling managers: Komorebi 15,455 stars, GlazeWM 13,094 (seen 8 Dec 2026). Seelen: scrollable tiling request #1181. [confirmed]
- CrackedUI could ship: **Native** only. Probably not worth it before the native build exists.

### 9. A better launcher and command palette
- PowerToys: "Launch apps or commands with keyboard shortcuts" 113 ([#3350](https://github.com/microsoft/PowerToys/issues/3350)); "Win+R replacement" 120 ([#44](https://github.com/microsoft/PowerToys/issues/44)). Command Palette now has a dock, with side and pinned sections ([DATA_AND_PRIVACY.md](https://github.com/microsoft/powertoys/blob/main/DATA_AND_PRIVACY.md), seen 8 Dec 2026). [confirmed]
- Flow Launcher: 16,211 stars. A Feb 2026 poll thread has Command Palette as the most-named PowerToy ([r/PowerToys](https://www.reddit.com/r/PowerToys/comments/1rd73ua/guys_which_of_the_powertoys_utilities_do_you_have/), 31 points). [unverified] (anecdote)
- Seelen: users want an Arch/Rofi-style launcher with exact position and layout (#1120), and a Start menu replacement (#873). [likely]
- CrackedUI could ship: **Today** add commands (run themes, toggle widgets, settings search) and positions to its launcher.

### 10. Style the rest of Windows (notifications, File Explorer, Start menu, menus)
- Windhawk: Notification Center Styler 655K, File Explorer Styler 389.4K installs. [confirmed] Start Menu Styler is in the top list, but the page text showed no count I could tie to it.
- Seelen #873 asks to restyle the Windows 11 Start menu "to reduce the search for other customization apps". [likely]
- CrackedUI could ship: **Today** its own Start panel and notification panel get the same theme controls. **Native** to restyle the real ones.

## Also seen (smaller or less certain)
- "Dynamic Island" pill that reacts to media, downloads, battery: Windhawk 99.7K installs. [confirmed] **Today** in-app, real data needs native.
- Share or move a whole setup: Seelen #864 (import/export theme settings) and #817 (config portability). CrackedUI already shares by file, so this is a strength to market.
- Desktop icon grouping (Fences) and lock-screen clock layout were named as wishes in one r/windows thread, Apr 2026. [unverified]
- Wallpaper side: Lively has 20,384 stars; its top open requests are Linux port (78 thumbs-up) and wallpaper playlist with conditions (31, [#137](https://github.com/lively-community/lively/issues/137)). A rule-based playlist (time of day, battery, app) is a gap CrackedUI can fill in the app. [likely]
- What people stack today: Windhawk + Rainmeter + YASB + Komorebi or GlazeWM + FluentFlyout + ExplorerPatcher ([r/desktops, 21 Apr 2026](https://www.reddit.com/r/desktops/comments/1sr6d5s/how/)). ExplorerPatcher has 34,506 stars, YASB 5,910, Windhawk 10,379. The "one tool replaces five" pitch is the demand itself. [likely]

## 2. Gaps (no data found)
- Real usage numbers for PowerToys utilities: Microsoft collects them but publishes none in the sources I found. Only an anecdote thread.
- Current (2026) Feedback Hub vote counts: press figures are from 2021 to Jun 2025 only.
- Windhawk counts for Start Menu Styler, Settings Styler, Invisible Window Borders and the Resource Redirect mod were not readable on the page.
- Whether movable taskbar reached stable Windows 11 (only Experimental and Beta confirmed).
- Wallpaper Engine tag-level download data, and anything on mobile or Mac customization demand (out of scope for this pass).
- Reddit upvote counts are for the posts I found, not a systematic sample. About 25 lookups in total; r/Windhawk and r/Rainmeter were not searched directly.
