# What goes wrong when people customize Windows

Seen: 8 Dec 2026. Method: about 22 searches (Exa and WebSearch). Sources: GitHub issues (Seelen UI, Lively, Windhawk mods, ExplorerPatcher, TranslucentTB), Reddit (r/Windows11, r/Windhawk, r/desktops, r/wallpaperengine, r/Rainmeter), Steam discussions, Stardock forums, Rainmeter forum, and press (Neowin, The Register, Tom's Hardware, Securelist, BleepingComputer).

Labels: [confirmed] = 2+ independent sources. [likely] = one good source. [unverified] = weak or old.
Frequency is a rough read of how often it showed up in what I found. It is not a measured number.

---

## 1. Ranked pain points

### 1. A Windows update breaks the tool
- **What goes wrong:** After a Patch Tuesday or feature update, the taskbar tweak, theme or blur silently stops working, or the shell loops. Users find out when the desktop looks stock again.
- **Who:** Anyone using taskbar, Start or Explorer tweaks (ExplorerPatcher, StartAllBack, Start11, Windhawk, TranslucentTB, Seelen UI).
- **How often:** Many.
- **Human need:** Stability. "My setup should still be there tomorrow."
- **Evidence:**
  - Microsoft told users to uninstall ExplorerPatcher and StartAllBack before a 2023 update. [The Register, 1 Mar 2023](https://www.theregister.com/software/2023/03/01/microsoft-11-update-breaks-pcs-running-custom-ui/1421852)
  - Windows 11 24H2 blocked StartAllBack and ExplorerPatcher by file name. A rename got around it. [Neowin, 5 Apr 2024](https://www.neowin.net/news/microsoft-blocks-even-more-customization-apps-in-windows-11-version-24h2/)
  - TranslucentTB stopped working on Windows 11 26H2 builds until release 2026.4. [TranslucentTB #1402, 15 Nov 2026](https://github.com/TranslucentTB/TranslucentTB/issues/1402)
  - Press reports that a November 2026 update (KB5132061) broke Windhawk mods, with a workaround from the developer. [Windows Report, Nov 2026](https://windowsreport.com/windows-11-kb5132061-breaks-windhawk-mods-but-a-temporary-fix-is-available/) (I read only the search summary, not the full page.)
  - Seelen UI users: "Nothing works anymore" after a Windows update, fixed by a restart. [Seelen UI #1091, 28 Jul 2025](https://github.com/eythaann/Seelen-UI/issues/1091)
- **Label:** [confirmed]

### 2. The tool crashes, or takes Explorer down with it
- **What goes wrong:** Crash and restart loops, flashing widgets, taskbar vanishing, Win key falling back to the stock Start menu, Explorer crashing again every time it restarts.
- **Who:** Seelen UI, Start11, WindowBlinds, ExplorerPatcher users. Worse on multi-monitor and mixed-DPI setups.
- **How often:** Many.
- **Human need:** Trust that a pretty desktop will not cost a working PC.
- **Evidence:**
  - Seelen UI hid the native taskbar in a loop, about 2 to 3 requests per second by the reporter's log count, and Explorer crashed on Windows 10. [Seelen UI #1968, 11 Nov 2026](https://github.com/eythaann/Seelen-UI/issues/1968)
  - Crash and restart loop on Windows 11 25H2, sometimes every 5 seconds, widgets flashing. [Seelen UI #1477, 21 Mar 2026](https://github.com/eythaann/Seelen-UI/issues/1477)
  - Start11 taskbar crashed Explorer after the 25H2 update; rolling back 25H2 fixed it for one user. [Stardock forum, 4 Nov 2025](https://forums.stardock.com/539394/start11-keeps-breaking-explorer)
  - Seelen UI "starts and doesn't work": taskbar gone, Win key dead, wallpaper flips to default. [Seelen UI #1778, 30 Aug 2026](https://github.com/eythaann/Seelen-UI/issues/1778)
- **Label:** [confirmed]

### 3. No clean undo: uninstall or quit leaves the PC changed
- **What goes wrong:** Quitting or uninstalling leaves the taskbar on auto-hide, animations off, fonts changed, or a black screen. Users cannot tell what was changed or how to put it back.
- **Who:** Everyone who tries a tool and wants to leave. Beginners most.
- **How often:** Some, but it is the cost of getting 2 and 4 wrong.
- **Human need:** Safety. "I can always go back."
- **Evidence:**
  - Uninstalling Seelen UI did not revert taskbar behaviour, fonts or window settings; the user found them by hand. [Seelen UI #891, 27 May 2025](https://github.com/eythaann/Seelen-UI/issues/891)
  - Quitting Seelen UI left Auto Hide Taskbar on. Confirmed by several users. The fix was to always restore with auto-hide off. [Seelen UI #137, 12 Oct 2024](https://github.com/eythaann/Seelen-UI/issues/137)
  - After an update blocked ExplorerPatcher, a user got a black screen and had to launch explorer.exe by hand three times. [ExplorerPatcher #3038, comment 5 Mar 2025](https://github.com/valinet/ExplorerPatcher/issues/3038)
  - A user of popular Windhawk mods lost icons and Task Manager access and reinstalled Windows. [r/Windhawk, 18 Sep 2026](https://www.reddit.com/r/Windhawk/comments/1wjz8rs/was_it_a_malware_or_a_windhawk_bug_system_crashed/)
- **Label:** [confirmed]

### 4. "Is this safe, or is it malware?"
- **What goes wrong:** Tools that patch Explorer get flagged by Defender or VirusTotal. Community content (wallpapers, mods, skins) can carry real malware. Users cannot judge either.
- **Who:** Beginners and anyone cautious. Gamers on Steam Workshop.
- **How often:** Many.
- **Human need:** Safety and trust.
- **Evidence:**
  - A user asks if ExplorerPatcher is a Trojan after Windows Security flagged it. Replies say false positive. [r/Windows11, 20 May 2026](https://www.reddit.com/r/Windows11/comments/1tj0wgp/explorerpatcher_trojan/)
  - "How do I know which Windhawk mods are safe?" The asker is wary of viruses. [r/Windows11, 13 Apr 2025](https://www.reddit.com/r/Windows11/comments/1jyb683/how_do_i_know_which_windhawk_mods_are_safe/)
  - Real malware in Wallpaper Engine "application" wallpapers on Steam Workshop. [Securelist, 16 Jun 2026](https://securelist.com/dozens-of-malicious-wallpapers-found-on-steam-workshop/120186/)
  - Wallpaper Engine then removed application wallpapers. [GameSpot, 1 Jul 2026](https://www.gamespot.com/articles/popular-steam-wallpaper-program-removes-app-over-malware-concerns/)
- **Label:** [confirmed]

### 5. It slows the PC, heats the laptop or drains the battery
- **What goes wrong:** Live wallpapers and widgets use GPU, VRAM and CPU. Games drop frames. Laptops lose battery. Users uninstall.
- **Who:** Gamers and anyone on a laptop, handheld or integrated GPU.
- **How often:** Many.
- **Human need:** Performance. "Pretty must not cost me frames or hours."
- **Evidence:**
  - A game drops to a few FPS until Wallpaper Engine is closed; the fix is a stop-when-game-runs rule. [Steam, Dec 2022](https://steamcommunity.com/app/431960/discussions/1/3716062344551073559)
  - Same pattern in 2024: GPU at 99 to 100 percent in games, relieved by changing playback settings. [Steam, 5 Sep 2024](https://steamcommunity.com/app/431960/discussions/1/4764333498919806974/?l=malay)
  - Battery drain is larger on a handheld with a complex scene than with a simple one (reporter's own figures). [r/AynThor, 20 Feb 2026](https://www.reddit.com/r/AynThor/comments/1ra12jv/wallpaper_engine_and_battery_life/)
  - Seelen UI out-of-memory crashes while gaming, fixed in part in a later release. [Seelen UI #1416, 20 Feb 2026](https://github.com/eythaann/Seelen-UI/issues/1416)
  - Lively: a report that pause settings misbehave on multiple monitors, so the covered wallpaper keeps rendering. [Lively #3110, 15 Feb 2026](https://github.com/lively-community/lively/issues/3110)
- **Label:** [confirmed]

### 6. Setup is slow, scattered and confusing
- **What goes wrong:** A look needs several separate tools (wallpaper app, widgets, taskbar, icons, themes), each with its own config. Beginners do not know where to start. Rainmeter is called slow to set up.
- **Who:** New customizers. Anyone who wants one cohesive look.
- **How often:** Many.
- **Human need:** Time and clarity. "Give me a result, not a hobby."
- **Evidence:**
  - "How do you actually make your Windows desktop look the way you want it to?" The poster says Rainmeter "takes forever to configure" and widgets get in the way. [r/desktops, 13 Sep 2026](https://www.reddit.com/r/desktops/comments/1wf18a3/how_do_you_actually_make_your_windows_desktop/)
  - "I have no idea where to start." Fear of a performance hit is in the post. [r/desktops, 14 Sep 2025](https://www.reddit.com/r/desktops/comments/1ngqce4/i_have_no_idea_where_to_start/)
  - A newcomer says their desktop is chaotic and asks for one simple app, without a big performance hit. [r/desktops, 12 Jun 2025](https://www.reddit.com/r/desktops/comments/1l9jazc/i_might_need_a_little_help/)
  - Older but same story: guides are out of date and icon changes only half apply. [r/desktops, 19 Jun 2022](https://www.reddit.com/r/desktops/comments/vfvmh2/why_is_ricing_windows_such_a_hassle/)
- **Label:** [confirmed]

### 7. Tools fight each other
- **What goes wrong:** Two tools that both touch the taskbar or Explorer break each other. The "fix" is to remove one, which loses the look.
- **Who:** Anyone who stacks tools, which is the default way to get a full look today.
- **How often:** Some to many.
- **Human need:** Compatibility. One system, not a pile.
- **Evidence:**
  - The Windhawk author asks users to remove TranslucentTB and similar tools when the taskbar styler fails. [r/Windhawk, 15 Nov 2024](https://www.reddit.com/r/Windhawk/comments/1grsf9n/windhawk_window_11_taskbar_styler_not_working_am/)
  - Start11 still changes the taskbar when told not to, and breaks a Windhawk theme. [r/Windhawk, 20 Sep 2025](https://www.reddit.com/r/Windhawk/comments/1nlv3r5/is_there_a_way_to_make_windhawk_and_start11_work/)
  - WindowBlinds makes StartAllBack glitch, and its taskbar skinning cannot be turned off. [r/FrutigerAero, 14 Dec 2025](https://www.reddit.com/r/FrutigerAero/comments/1pmfleo/any_way_to_get_windowblinds_and_startallback_to/)
  - Windhawk mod author declined to support StartAllBack side by side. [windhawk-mods discussion 3463, 3 Mar 2026](https://github.com/ramensoftware/windhawk-mods/discussions/3463)
- **Label:** [confirmed]

### 8. Silent failure and no way to self-diagnose
- **What goes wrong:** The tool "runs" but nothing changes, with no error. The fix is "restart Explorer", read a log, or run a debug tool. A beginner cannot do that.
- **Who:** Non-technical users.
- **How often:** Many.
- **Human need:** Clarity and control. "Tell me what is wrong and give me a button."
- **Evidence:**
  - TranslucentTB calls returned success while the taskbar never changed, and nothing was logged at default verbosity. [TranslucentTB #1382, 28 Oct 2026](https://github.com/TranslucentTB/TranslucentTB/issues/1382)
  - Windhawk Taskbar Styler "stopped working" for many users; restarting explorer.exe or running a spy tool made it work again. [windhawk-mods #1192, Nov 2024 to Oct 2026](https://github.com/ramensoftware/windhawk-mods/issues/1192)
  - Seelen UI "didn't open", no errors, nothing. [Seelen UI #1396, 13 Feb 2026](https://github.com/eythaann/Seelen-UI/issues/1396)
  - Seelen UI hid its own failure for hours: taskbar and Win key fell back to Windows until a watchdog restart. [Seelen UI #1874, 30 Sep 2026](https://github.com/eythaann/Seelen-UI/issues/1874)
- **Label:** [confirmed]

### 9. It does not fit my screen (DPI, multi-monitor, ultrawide)
- **What goes wrong:** Skins are tiny or blurry at 150 percent scaling. Positions break when switching monitors. Monitors are mixed up at boot. The look in the screenshot does not match the user's display.
- **Who:** 4K, laptop plus external monitor, multi-monitor and ultrawide users.
- **How often:** Some to many.
- **Human need:** "It should look right on my screen, not just in the screenshot."
- **Evidence:**
  - A Rainmeter user switches between 1440p and 4K screens and widgets do not scale or move with Windows scaling. [Rainmeter forum, 23 Oct 2025](https://forum.rainmeter.net/viewtopic.php?t=45613)
  - Rainmeter 5.0 adds high-DPI scaling and per-skin zoom, which confirms the gap was real. [Rainmeter 5.0 changes, Nov 2026](https://www.rainmeter.net/changes-5.0/)
  - Seelen UI loaded monitor settings on the wrong monitor after fresh boot. [Seelen UI #1367, 26 Jan 2026](https://github.com/eythaann/Seelen-UI/issues/1367)
  - Seelen UI user menu opens on the wrong monitor (listed in the open issues, 25 Nov 2026). [Seelen UI issues list](https://github.com/eythaann/Seelen-UI/issues)
  - The wider "screenshot looks good, daily use does not" complaint appears in ricing communities, but my source is old. [r/unixporn, 2 Nov 2020](https://www.reddit.com/r/unixporn/comments/jmz2rc/how_do_you_like_your_rice_in_your_everyday_use_of/)
- **Label:** [confirmed] for DPI and multi-monitor. [unverified] for the "screenshot vs real use" framing.

### 10. Live wallpaper vanishes after sleep, monitor change or Explorer restart
- **What goes wrong:** After wake, lock, a display change or an Explorer restart, the animated wallpaper is black, frozen, tiny or gone until the app is restarted.
- **Who:** Lively and Wallpaper Engine users on laptops and multi-monitor desks.
- **How often:** Some.
- **Human need:** Reliability. "Set it once."
- **Evidence:**
  - Lively does not load after sleep; the developer points to browser or driver crashes and offers a restart-on-resume option. [Lively #3078, 3 Jan 2026](https://github.com/rocksdanister/lively/issues/3078)
  - Wallpaper becomes inactive after a sudden desktop refresh. [Lively #3195, 24 May 2026](https://github.com/lively-community/lively/issues/3195)
  - After Explorer reload, Lively closes and cannot set a wallpaper without a reboot. [Lively #2949, 7 Oct 2025](https://github.com/lively-community/lively/issues/2949)
  - Lively did not restore both screens after restart. [Lively #2639, 18 Feb 2025](https://github.com/lively-community/lively/issues/2639)
- **Label:** [confirmed] (several reporters, one project; I did not find the same detail for Wallpaper Engine in this pass)

### 11. Hard to find good community content
- **What goes wrong:** Workshops and galleries are flooded with low-quality, AI-generated or spam uploads. Good, original themes are buried.
- **Who:** Wallpaper Engine users, and anyone browsing theme libraries.
- **How often:** Many on Steam Workshop.
- **Human need:** Taste and trust. "Show me work picked by people, made by people."
- **Evidence:**
  - A post asking for an AI filter, reporting "70 percent" spam by feel, got 1924 upvotes at crawl. [r/wallpaperengine, 2 Nov 2025](https://www.reddit.com/r/wallpaperengine/comments/1omalfu/please_we_desperately_need_an_ai_filter_in/)
  - Users complain of mass uploads and bot voting that bury good content. [Steam suggestions, 15 Dec 2025](https://steamcommunity.com/app/431960/discussions/0/705506553887804805/?l=german)
  - A would-be buyer reads the Workshop as low-quality AI art; a regular points to the approved section. [Steam, 11 Feb 2025](https://steamcommunity.com/app/431960/discussions/2/598518313861059364/)
  - Only workaround offered: sort by age. [r/wallpaperengine, 23 Apr 2026](https://www.reddit.com/r/wallpaperengine/comments/1sttps1/how_do_you_filter_out_ai/)
- **Label:** [confirmed]

### 12. The result looks cluttered, mismatched or "off"
- **What goes wrong:** Mixing skins, fonts, icons and wallpaper from different authors gives a messy look. Beginners lack a design eye and the tools give no guardrails.
- **Who:** Beginners. People who want taste but do not have a designer's eye.
- **How often:** Some. This is partly about taste and partly about tools giving no help.
- **Human need:** Confidence in taste. Self-expression that looks good.
- **Evidence:**
  - A Rainmeter post got comments about clutter, a wallpaper that does not match, and off fonts. [r/Rainmeter, 14 Sep 2019](https://www.reddit.com/r/Rainmeter/comments/d45h1r/made_it_this_far_any_suggestions/) (old)
  - A newcomer realises their desktop is "chaotic and ugly" and asks where to start. [r/desktops, 12 Jun 2025](https://www.reddit.com/r/desktops/comments/1l9jazc/i_might_need_a_little_help/)
  - A poster tried a Canva collage as wallpaper; changing one image means redoing it all. [r/desktops, 13 Sep 2026](https://www.reddit.com/r/desktops/comments/1wf18a3/how_do_you_actually_make_your_windows_desktop/)
- **Label:** [likely]

### 13. Windows itself limits customization, and Microsoft pushes back on tools
- **What goes wrong:** Built-in options are thin, so users reach for tools that patch the shell. Microsoft has blocked some of them and calls them unsupported.
- **Who:** Everyone who wants more than wallpaper and accent colour.
- **How often:** Some.
- **Human need:** Control over their own PC.
- **Evidence:**
  - Microsoft blocked StartAllBack and ExplorerPatcher on 24H2 and said they cause security or performance issues. [Tom's Hardware, 7 Apr 2024](https://www.tomshardware.com/software/operating-systems/microsoft-stifles-third-party-interface-customization-apps-in-windows-11-version-24h2)
  - The ExplorerPatcher team says Microsoft added crash triggers in old taskbar code, so tools must reimplement it and may break between updates. [ExplorerPatcher #3038, 29 Apr 2024](https://github.com/valinet/ExplorerPatcher/issues/3038)
  - Search results from late 2026 say Windows 11 now supports a movable taskbar natively (Sept 2026), so some old reasons for shell hacks are shrinking. Sources disagree on details. [Windows Latest, 9 Sep 2026](https://www.windowslatest.com/2026/09/09/windows-11-finally-restores-a-windows-10-feature-after-five-years-the-movable-taskbar/)
- **Label:** [confirmed] for the Microsoft block. [likely] for the native taskbar change (single news source seen via search summary).

### 14. The desktop feels generic and distracting (the reason people start at all)
- **What goes wrong:** Not a bug. People want a desktop that feels theirs, or calmer and less distracting. When tools make this hard, the need goes unmet.
- **Who:** Everyone above. Designers, students, people who work from home.
- **How often:** Some (it is the "why" behind other posts).
- **Human need:** Identity, self-expression, calm, focus.
- **Evidence:**
  - "Mac users get widgets, custom icons"; Windows users get "a wallpaper setting" per the poster. They ask how to make it personal. [r/desktops, 13 Sep 2026](https://www.reddit.com/r/desktops/comments/1wf18a3/how_do_you_actually_make_your_windows_desktop/)
  - A user describes customizing as making the PC "an extension of myself". [r/linuxquestions, 1 Nov 2018](https://www.reddit.com/r/linuxquestions/comments/9t5ygb/not_a_linux_problem_those_of_you_that_customize/) (old)
  - A user says a calm, organized desktop helped motivation and mood while working from home. [r/BytesBeings, 11 Aug 2025](https://www.reddit.com/r/BytesBeings/comments/1mmzcn0/experience_sharing_how_i_used_desktop_aesthetics/)
  - A blogger uses a bare grayscale desktop to cut noise and focus. [sumarsono.com blog](https://www.sumarsono.com/blog/i-drove-my-life-anxiety-into-desktop-ricing/) (undated)
- **Label:** [likely]

---

## 2. What this means for CrackedUI (top 8)

Each item is written to be built.

1. **Updates break the tool.**
   - Run a "health check" at every app start and after every Windows build change. It checks that each applied element (taskbar skin, dock, wallpaper) is actually in effect, by reading the real window state.
   - If a check fails, show one banner: "Windows updated. Your taskbar style is paused. [Fix it] [Use safe mode]". Fall back to the stock look for that element only, not the whole theme.
   - Keep a compatibility table keyed by Windows build number, shipped as remote JSON, so we can turn off a risky feature for a build within hours without a new release.
   - Prefer documented APIs and our own windows (dock, bar, widgets) over patching Explorer internals. Treat every Explorer hook as optional.

2. **Crashes and Explorer damage.**
   - Run our UI in a separate process from a small watchdog, and make the watchdog restore stock Windows first, then restart us.
   - Do not call "hide native taskbar" repeatedly. Set the state once, check it, and back off if the state does not change (avoids the loop in Seelen #1968).
   - Wait for Explorer to finish starting before touching the tray or creating shell windows (Seelen #1978 workaround was a 30 second delay).
   - Add a crash counter: after 3 crashes in 5 minutes, stop applying shell changes and tell the user.

3. **No clean undo.**
   - Before the first change, write a "restore point" file: every Windows setting we touch (auto-hide, animations, fonts, wallpaper, cursor, sounds, accent) with its old value.
   - One big button "Return to my old desktop", also reachable from the tray, from the uninstaller, and from a standalone `restore.exe` that works even if the app will not start.
   - Quit and uninstall always run the same restore routine. Test it by killing the process mid-run.
   - Show a "what changed" list so users can see and trust it.

4. **Safety and malware fear.**
   - Do not allow executable community content. Themes are data only (images, video, JSON, fonts, shaders). This avoids the Wallpaper Engine application-wallpaper problem.
   - Sign the installer, publish hashes, and ship with a clear page: "What CrackedUI changes, what it never touches."
   - Show a "Safety" tab per theme: file types inside, no network, no scripts. Scan uploads before they appear.
   - Preview any theme in a sandboxed window first, then apply.

5. **Performance.**
   - Default to pause or stop when any app is fullscreen, when on battery, and when the screen is covered by a maximized window, per monitor.
   - Add a visible "cost" meter on each theme (GPU, RAM, battery estimate) measured by us, and an auto "Light" fallback if frame time is high.
   - On first run, detect GPU type and laptop battery and choose defaults (static or low-frame-rate wallpaper on iGPU).
   - Pick the high-performance GPU for our process when one exists.

6. **Setup is slow and scattered.**
   - One "Looks" picker that applies the whole stack (wallpaper, dock, bar, launcher, widgets, cursor, sounds, fonts) in one click with a live preview.
   - Questions at first run, three at most (vibe, work or play, laptop or desk), then pre-pick a full theme.
   - Edit by intent ("calmer", "darker", "less busy") on top of a theme instead of per-tool settings. Keep an "Advanced" door for tweakers.
   - Offer to import what is already on the PC (current wallpaper, accent) so the first result feels like theirs.

7. **Tools fight each other.**
   - Detect known conflicting tools (ExplorerPatcher, StartAllBack, Start11, WindowBlinds, TranslucentTB, Windhawk taskbar mods, Rainmeter) at start.
   - Show a plain message: "TranslucentTB also styles your taskbar. Pick one for the taskbar." Offer to pause our part, not theirs.
   - Let each layer (wallpaper, dock, bar, widgets) be owned by us or left alone, so people can keep one tool they love.

8. **Silent failure and no self-diagnosis.**
   - Every applied element reports a status: working, degraded, or off, with one line of reason in plain words.
   - A "Fix it" button that does the usual steps for the user (restart our shell layer, re-hook, re-apply). Do not tell users to open Task Manager.
   - A "Copy diagnostic" button that gathers version, Windows build, monitors, DPI and last log lines, with no personal paths. This makes bug reports usable.
   - Never swallow a failed apply call. A call that returns success but changes nothing must be caught by the health check from item 1.

Also worth building from the lower items (not in the top 8 but cheap):
- **Screen fit (9):** store layouts per monitor by display ID and DPI, and show a preview of the theme on a mock of each connected monitor before applying. Re-lay out on display change events.
- **Wallpaper reliability (10):** re-attach the wallpaper layer on Explorer restart, wake, screen lock release and display change, with a test for each.
- **Discovery (11):** hand-picked themes first, a human-made badge, verified creators, a limit on bulk uploads, and an "approved" shelf from day one.
- **Cohesion (12):** each theme ships as a locked design system (palette, type, icon style) so parts always match.

---

## 3. Gaps: what I could not confirm

- **Frequency is a rough read.** I did not count posts. "Many/some/few" comes from how often a theme showed in what search returned, and search results are biased toward bug trackers.
- **Exa hit its free rate limit twice.** One Rainmeter/Reddit search and one on Windows built-in limits did not run through Exa. I used WebSearch for the second. The Rainmeter WebSearch gave forum threads, not r/Rainmeter.
- **Not searched or thin:** GlazeWM and Komorebi issues, r/unixporn Windows threads, r/battlestations, Fences, Steam star-rated reviews, and Stardock beyond a few forum threads. Pain points about tiling window managers (config files, learning curve) are not covered.
- **Cursor, sounds, fonts, icons:** I found almost nothing specific. One Seelen issue says an icon pack broke after an update, and an old Reddit post says icon changes only half applied. Need a second pass.
- **Identity and focus (14) evidence is soft.** Posts are few, some are old (2018) or personal blogs. Treat as direction, not proof. User interviews would settle this faster.
- **"Looked great in screenshots but not on my screen"** has only one old and indirect source (r/unixporn 2020) plus the DPI evidence. No 2024 to 2026 post stating it in those words.
- **Windows 11 native taskbar position (Sept 2026):** reported via search summaries from several news sites that disagree on details. Verify in Settings before relying on it.
- **Windhawk KB5132061 news:** I read the search summary of Windows Report and Windows Forum, not the full pages or the original GitHub post.
- **Wallpaper Engine security hotfix post** on Steam has no year in the text I saw, so I did not cite its date.
- **Paid-tool frustration** (price, licences, support) was not covered.
- **Region:** sources are mostly English and mostly gamers and enthusiasts. Casual users, students and non-English speakers are under-represented.
