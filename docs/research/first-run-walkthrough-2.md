# CrackedUI first-run walkthrough, round 2

Date: 8 Dec 2026. Build: localhost:1420 (Vite dev server), branch app-os-picker, after Polish pass 2 and 3. Compared with `first-run-walkthrough.md`.

## Bottom line

Most of the morning problems are fixed or reworded. A new person can now go from a blank profile to a kept Ink & Paper in four clicks (Study and focus, Light, Try it full size, Keep it) and save it in two more, with no console errors at 1280 or 375. The one thing that has not changed is the goal itself: nothing reaches Windows, and the app still gives no date, no sign-up and no next step for that. The new friction is mostly about orientation: icon-only sidebar at narrow widths, templates far down the Dashboard, and two buttons whose meaning is not obvious. This is a single-reviewer simulation from scripted Chrome sessions, not user research. Persona lines are labelled simulated.

Not checked: a production build (the first screen showed an empty content area for 2 to 4 seconds in headless Chrome against the dev server, so I do not know if real users see that), real touch input, screen readers, light mode, the Studio drag behaviour.

Screenshots: `C:\Users\user\AppData\Local\Temp\claude\s\184600503655\scratchpad\audit-firstrun\` (called `af\`). `d-` is 1280x800, `m-` is 375x812, `t-` is 720x900.

## 1. Old issues, status

| # | Morning issue | Status | Evidence |
|---|---|---|---|
| 1 | Dashed "Apply to Windows" button with "desktop runtime" wording, on three pages | Changed | No dashed button on any of the 25 routes (counted 0). Plain line "Apply to Windows isn't available yet. View full size shows your theme at the size of this window." (`af\d-01-dash-t5.png`, `d-07-quickedit.png`). Clear, but still no date, no "tell me when", no next step. "Runtime" is gone from the Dashboard and Quick edit but remains on Wallpaper and Developer tools. |
| 2 | Placeholder pages look like working pages, with "milestone 3" wording | Fixed | Sidebar shows "Soon" next to Marketplace, Plugins and Profile (`d-00-landing.png`). Only those three are empty. The word "milestone" appears on none of 25 routes. Page text is "Not built yet. This page describes what it will do..." (`d-08-market.png`). |
| 3 | No safety or performance answer | Changed | Dashboard "What's inside" now lists Parts, Files, "Leaves alone: Taskbar, Launcher..." and three checks (no scripts, no network, no pinned apps). Settings has an Effects switch (Auto, Full, Light). Still missing: how to go back to the old look, any CPU or RAM line, and "This computer" is still a mostly empty card that says a plain browser has no access (`d-04-dash-scroll2.png`). |
| 4 | Templates are names only, so the calm one is hard to find | Fixed | Each tile has a mood line ("Bright and quiet", "Dark and calm"). A two-question card at the top suggests one: Study and focus plus Light gave Ink & Paper, plus Dark gave Study OS. Midnight City is still the default theme. |
| 5 | No Save on the main path, and "Copy theme file" is the only export | Fixed | Quick edit has Save to library next to Undo and Redo. Click opens a name field with "My Ink & Paper", then Save. Message: "Saved My Midnight City to your library." Themes read "1 of 50" after (`d-11-saved.png`, `d-13-themes.png`). "Copy theme file" is still shown beside it. |
| 6 | Customize / Quick Customize / Studio / AI assistant all sound like the editor | Changed | Renamed to Studio, Quick edit, Describe it, all under CREATE. Dashboard buttons are Quick edit, Open in Studio, View full size. The page names now differ, but nothing says who each is for. |
| 7 | Jargon: "v1 check", "Needs", "runtime", "token" | Changed | "Passes the theme check" replaces the v1 wording, "Needs" is gone. Left: "desktop runtime" on Wallpaper, "format 2 file" on Taskbar, "Native" and "Drawn by the app" labels. |
| 8 | "AI assistant" name overpromises, silence on unknown input | Fixed | Renamed "Describe it", with the line "The AI version... comes later". I typed "calm and quiet for studying": a reply appeared in under 1.5 s ("I don't know that one yet... Try 'Arena', 'dock on the left' or 'make it pink'") (`d-14-describe.png`). Suggestions are fixed, not the closest ones. |
| 9 | 720 px: wide sidebar, odd Appearance switch, cloud over content | Changed | At 720 and 375 the sidebar is 55 px, icons only, preview is 664 px of 720 (`t-30-dash720.png`). Appearance is now a round button. The cloud no longer sits on buttons but still covers a corner of the preview image at 375 and 720 (`m-20-dash.png`, `t-30-dash720.png`). |
| 10 | Dashboard hero wasteful, no next step | Changed | A "Let's find your desktop" card now leads (Skip, 2 questions, six preview images). Dashboard at 1280 is full, not lopsided. "This computer" still shows an empty-ish card. |

Also verified this time (unverified this morning): Ctrl+K opens the palette with real key events (`d-15-ctrlk.png`). Describe it takes typed text.

## 2. New friction, ranked

Rank = how many people hit it x how early.

| Rank | What is wrong | Where | Done when |
|---|---|---|---|
| 1 | The goal still ends in a preview. After four good clicks the person has a kept theme and nothing on their PC changed. The only hint is a grey sentence. the How to use page says "comes with the desktop app". No date, no sign-up, no "what happens next". Simulated thought: "So I did all that for a picture in a tab?" | Dashboard under the hero, Quick edit, every part page | One sentence at the point of "Keep it" says what is saved, that Windows is not changed yet, and where to follow the build. The same sentence on every page that shows it. A tester can say what happens next without asking. |
| 2 | Templates sit below the fold. The first "Try" is about 850 px down at 1280x800, and further at 375. After Skip, the first screen is a full Midnight City detail panel (busiest template) and the template grid is under it. The six images in the quiz card are not clickable and have no names. | Dashboard | After Skip, or once a theme is kept, the grid with names is visible without scrolling at 1280x800. Quiz images either open that template or are labelled. |
| 3 | Sidebar is icons only at 375 and 720, with no text. Studio, Quick edit and Describe it have three similar icons. Tooltips never open on touch (progress.md says so on purpose). Simulated thought: "Which of these is the one that changes colours?" | Whole app below about 900 px | A short label shows on narrow screens (page title in the header at least, or labels under the icons). Open-menu button at the top has a visible name. |
| 4 | The 15-second trial returns to the old theme if the person looks away. The tile button reads "Try", so "pick this one" is only possible with Keep it in the bar or Space on the keyboard. The bar has a pause button but it is an unlabelled icon. | Dashboard tiles, full-size trial bar | Tile offers "Use this" next to "Try for 15 seconds", or the bar's pause has a visible name. A person who walks away for 20 seconds still has a chosen theme or knows why not. |
| 5 | The quiz card keeps asking after a theme is kept. After Keep it on Ink & Paper, Dashboard still showed "Question 1 of 2". Answers only suggest, but the card says nothing about the kept choice. | Dashboard top card | Card hides or says "You kept Ink & Paper" after a Keep. Answered once, it does not return on reload. |
| 6 | Two reset buttons that point at different things: "Back to Ink & Paper" (disabled) and "Back to Midnight City" (enabled) after Keep. The second undoes the choice and the label names a theme the person never opened. | Quick edit under the preview | One button, "Reset to Ink & Paper", or a plain "Start again from" menu. Label names the theme being edited. |
| 7 | Describe it fails on the sentence a new person types ("calm and quiet for studying") and suggests Arena, dock left, pink, none of which fit. "Study" is a phrase it knows. | Describe it | The reply names at least one phrase close to the input (here "Study") and applies nothing. |
| 8 | Leftover developer words: "desktop runtime" (Wallpaper), "format 2 file" (Taskbar), "Copy theme file" next to Save, "A plain browser has no access to it" in a card the installed app will also show if it fails. | Wallpaper, Taskbar, Quick edit, Dashboard "This computer" | None of those words on Dashboard or the part pages. the card has content or hides. |
| 9 | Cloud mascot still covers part of the page at 375 and 720 (preview corner, the edge of "Start from a template"). It is not on a control, but it hides content with no way to dismiss it. | Dashboard, Quick edit at narrow widths | The mascot never covers text or an image, or can be put away and stays away. |
| 10 | Empty content area for 2 to 4 s on first load in headless Chrome against the dev server. Likely a dev-server cost. | Whole app, cold start | Checked in a production build: first content under 1 s, or a visible loading state. Unverified. |

## 3. What to keep

- The four-click path above. Question card, mood line, 15-second trial and Keep it make a calm default for Aisha-type visitors (simulated).
- "Nothing leaves this computer" under the question card, and the "What's inside" checks.
- Saved message with the name, and Themes count going 0 to 1.
- Plain unknown-phrase reply in Describe it.
- Zero console errors and zero sideways scroll on all 25 routes at 1280 and on the pages checked at 375 and 720.
