# CrackedUI first-run walkthrough, round 3

Date: 9 Dec 2026. Build: the desktop app's Vite dev server at localhost:1420, after tonight's modules: the computer picker and Mac wording, click sounds, Power use, the Look check's accent finding, and wallpaper recovery. Written in the shape of `first-run-walkthrough-2.md`. Section 4 says which of its issues this round re-checked.

## Bottom line

A new person still gets from a blank profile to a kept theme in four clicks, and tonight's additions don't get in the way. I walked the first run from a fresh profile four times: 1280 × 800 dark, 1024 × 768 light, 1280 × 800 light and 1024 × 768 dark. Each walk ended with a kept theme and a switch to Mac. Then I did one pass by keyboard only and one with reduce motion on, both at 1280 dark. No walk logged a console error or scrolled sideways. Three problems came up. Two are fixed: a cut-off trial bar, and a template whose widget covered a desktop shortcut. The third is listed below for a decision.

How it was run: headless Chrome driven over the DevTools protocol, each walk from a fresh profile, with clicks and keys sent as real mouse and keyboard events. Screenshots are in `C:\Users\user\AppData\Local\Temp\claude\s\532573629067\scratchpad\wt\`. `d-` is dark and `l-` is light, at 1280 unless the name gives a width; `x-` are the 1280 light and 1024 dark walks.

Not checked:
- a production build, a real screen reader, real touch, or a real Mac (the Mac view was seen only through the app's switch on Windows);
- the 375 and 720 px widths from round 2;
- dragging shortcuts on the Desktop page;
- anything audible (click sounds were counted, not heard).

Wallpaper recovery isn't part of this walk. It was tested on its own tonight by making the browser drop the graphics context, not by a real laptop sleep.

## 1. What was walked

| Area | What I did | Result |
|---|---|---|
| Fresh profile | Opened the Dashboard with nothing saved, at all four width and mode pairs | The question card and the seven template tiles lead, and light mode reads cleanly (`l-01-first`, `x-01-1280-light`, `x-03-1024-dark`). |
| Theme quiz | Study and focus, Light, Try it full size, Keep it. Also Study and focus with Dark (Study OS), and Relaxing with Either (Lo-fi Room) | It suggests Ink & Paper. After Keep it, the question card is gone and "Switched from Midnight City. Undo" shows (`l-06-kept-top`). |
| Computer picker | Use Mac, then Windows, then a reload | The card folds to a slim bar ("Drawn as on a Mac.") with a Windows/Mac switch. Focus moves to the switch, and the choice survives a reload. On a Mac the font line reads San Francisco, and Leaves alone drops Launcher, Start panel and Quick settings (`d-03-mac`, `l-07-macbar`). |
| Click sounds | Settings card, a sidebar click with sounds on, then off | On: one sound per press. Off: none, and the setting is saved. The card says what each sound is and that the app makes them itself. |
| Power use | Read the line in dark and light at 1024, and with reduce motion on | Each text line's colour was measured against the background behind it with the WCAG formula. Light: 6.0, 8.1 and 5.8 to 1 for the level, the reason and the "An estimate" line. Dark: 10.8, 8.5 and 5.9 to 1. The button's reading came out wrong because its background is see-through, but it is clearly readable in the screenshot. With reduce motion on it reads "Light. Nothing moves on its own." and gives the reason. |
| Look check | Gave the dock a red accent outside Midnight City's palette | It names it in plain words with one button, and a real click clears it, in light at 1024 too (`l-08-accent`). |
| Appearance switch | Focused it, Space, then Enter | It's named "Dark mode", flips light and dark both ways, and reports its state. |
| Keyboard only | Tabbed 22 stops from a fresh start, then tried and kept a template with Enter | Every stop shows a ring, and the order follows the page. Enter on a tile opens "Try Arena" with focus on its heading. The trial opens with focus on Keep it, and Tab wraps inside it (the page behind is inert). Keep it with Enter closes the overlay and puts focus on "Start from a template". |
| Reduce motion | Fresh profile with the system setting on | The living wallpaper holds still, no endless animation runs anywhere, and the trial opens without animation. |

## 2. Problems found

| Rank | What is wrong | Where | Status |
|---|---|---|---|
| 1 | Catppuccin Mocha's weather widget sat on top of its "My themes" desktop shortcut. Screen fit didn't catch it, because it never looked at desktop shortcuts. | Catppuccin Mocha template, Screen fit | Fixed. Screen fit now checks each shortcut at its grid place, counting a name that wraps to two lines. It offers to move the widget and never moves the shortcut. When a shortcut meets something that can't move (the dock, or another shortcut in the same place), it says to drag the shortcut on the Desktop page. The template's three shortcuts now sit in one row along the bottom-left (`d-12-mocha-shortcuts`). A test checks every template on the default screen and on every fixed screen shape at 150%. Your own screen isn't covered. |
| 2 | The trial bar cut the theme name to "Trying Ink & ..." and squeezed "Goes back to Midnight City in 13 s" onto three lines. It was capped at 560 px at every window size, and its three buttons took most of that. | Full-size trial, all widths | Fixed. The cap is now 720 px. I opened the trial at 1280, 1024 and 760 px wide (760 only for this check): the longest name, "Trying Catppuccin Mocha", and the countdown each fit on one line (`d-11-trialbar-1024`, `x-04-1024-dark-trial`). |
| 3 | Two first-run questions are stacked: "Let's find your first theme", then "Which computer is this for?" below the template tiles. A Mac user who answers the quiz first sees Windows previews until they scroll down. | Dashboard, fresh profile | Open: it needs Shimul's call. Leaving it alone keeps Windows users one step from a theme, because the picker already starts on the computer the app runs on. Asking about the computer first helps Mac users but adds a step for everyone else. |

## 3. Noted, not changed

- The Windows/Mac switch in the Mac bar is the polish session's Segmented control, which is waiting on Shimul's hands-on feedback. It worked by mouse and keyboard in this walk, and nothing looked wrong.
- The first Tab from a fresh start lands on the question card's Skip, because the page puts focus at its top, and the sidebar comes after it. That was decided in an earlier pass and still reads sensibly.

## 4. Round 2's issues, re-checked or not

- Fixed and seen again: the question card now goes away after Keep it (round 2, issue 5).
- Still true, not changed tonight: the goal still ends in a preview, and nothing changes on the PC (issue 1). Applying a theme needs the desktop runtime, which can't be built on this PC yet.
- Not re-checked, because this round skipped the 375 and 720 widths: the icon-only sidebar on small windows (issue 3) and the cloud mascot covering content (issue 9).

## 5. What to keep

- The four-click path, the 15-second trial, and the question card going away once a theme is kept.
- The computer picker folding into one quiet line after the choice.
- Plain, measured lines: Power use says it's an estimate, and Look check findings name the part and the colour.
- Zero console errors and no sideways scroll in all four walks.
