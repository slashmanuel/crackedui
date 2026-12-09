# CrackedUI copy audit

Date: 8 Dec 2026. Scope: every visible string in `crackedui-desktop/src`, tests skipped. Read only, no source file changed.

## Score

- 1,625 words of visible copy, checked with `deslop.py`: 5/5, clean. A first run scored 4/5, but the only match was CSS class names my extractor picked up, not copy.
- The copy has no hype and no AI tells. It is honest about what is not built, and the numbers I checked are true: six templates, the last 10 versions, 15 seconds, 50 themes.
- The problems are about consistency: four words for one thing, a few jargon words, and some empty or error messages that stop before saying what to do.

## Glossary: one word per concept

| Concept | Use | Stop using |
|---|---|---|
| A starting design the app ships with | template | look, preset, world |
| Your own design | theme | design, setup |
| Where saved themes live | library (the page is "Themes") | collection |
| A sidebar entry | page | module (keep only as a code word) |
| A piece of the desktop (dock, clock) | part | component, element, module |
| Something not built | Coming soon | Soon, Planned, Not built yet |
| Pictures, cursors, sounds you add | files (pictures when they are pictures) | assets |
| Keep a trial result | Keep it | Save (Save means library only) |
| Remove something you added | Remove (undo comes back) | Delete, Remove from desktop |
| Show the theme on the real desktop | Apply to Windows | install, set |

## Fixes, most visible first

| File:line | Current | Problem | Proposed |
|---|---|---|---|
| welcome.tsx:70 | Let's find your desktop | Fine, but "desktop" here means theme | Let's find your first theme |
| welcome.tsx:17 | Winding down | Unclear to a student | Relaxing |
| welcome.tsx:90 | Change the first answer | Long, and "first" is vague | Back |
| App.tsx:106 | Find a module | "Module" is code jargon | Find a page |
| App.tsx:110 | Search everything, Ctrl+K | Visible label is "Ctrl K" | Search, Ctrl+K |
| App.tsx:114 | Modules (nav aria-label) | Same jargon | Pages |
| App.tsx:136 | Soon | Third word for unbuilt | Coming soon |
| App.tsx:149 | No module called "x". | Jargon, dead end | Nothing called "x". Try another word. |
| App.tsx:152 | Appearance | Two meanings: dark/light here, Effects in Settings | Dark or light |
| App.tsx:229 | Your changes aren't being saved, because this computer's storage for the app is full or blocked. They'll be lost when the app closes. | Long, and the fix is in the next button | Your changes aren't being saved. The app's storage on this computer is full or blocked, so they will be lost when you close it. |
| modules.ts:38 | Start from a template, then change the accent... It edits the same theme file the Studio will. | "Will" promises a later feature | Start from a template, then change the accent, wallpaper, dock and clock and watch the preview. |
| modules.ts:41 | Restyling it would mean injecting code into Explorer, which this app will not do. | Good, honest. "Injecting" is jargon | Changing the real taskbar would mean modifying Windows itself, which this app won't do. |
| modules.ts:53 | Assets | Page shows pictures and files | Files |
| modules.ts:53 | The long list of file kinds in the sentence about imports | Lists video, font and tags the app can't do yet | Pictures you add. Cursors and sounds have their own pages. |
| modules.ts:55 | Needs an account | Account claim for an unbuilt page | Coming soon. Needs an account; the rest of the app doesn't. |
| nav-tip.tsx:93 | Coming soon / Not built yet. Here's what it will do: | Two phrases in one tooltip | Coming soon. It will: |
| pages.tsx:59 | Not built yet. This page describes what it will do and has no controls, so nothing here changes your theme. | Fine, but "Not built yet" again | Coming soon. This page only describes the feature, so nothing here changes your theme. |
| palette.tsx:41 | Planned | Fourth word for unbuilt | Coming soon |
| dashboard.tsx:107 | Try (button) | Not clear what it does | Try 15 s |
| dashboard.tsx:139 | The app can talk to its Rust core. | Jargon a student can't use | The app is running normally. |
| dashboard.tsx:136 | WebView2 | Jargon, no help | Windows web engine (WebView2) |
| dashboard.tsx:130 | The system check failed. The console has the details. | Console is jargon, no next step | The system check didn't work. Restart the app. If it keeps happening, copy diagnostics from Settings. |
| dashboard.tsx:132 | Open this inside the desktop app to see the system check. A plain browser has no access to it. | Fine. "Plain browser" is vague | The system check only works in the desktop app, not in a web browser. |
| dashboard.tsx:177 | Apply to Windows isn't available yet. View full size shows your theme at the size of this window. | Repeated on 5 pages | Apply to Windows is coming. For now, View full size shows your theme at the size of this window. |
| customize.tsx:266 | n problem(s) | Mixed plural form | 1 problem / n problems |
| customize.tsx:283 | Use # and six hex digits, like #5fe3cf. Leave the field to keep the last good colour. | "Hex digits" is jargon | Type a colour like #5fe3cf: a # and six letters or numbers. The last good colour stays if you leave. |
| customize.tsx:296 | Pinning apps needs the desktop app to open a file picker, so the slots stay empty here. | Long, "slots" is vague | You can pin apps in the desktop app. Here the dock stays empty. |
| ai.tsx:60 | The built-in helper. It runs on this computer and knows short phrases, so it needs no account and no key. | "Key" is vague | A small helper that runs on this computer. It knows short phrases and needs no account. |
| ai.tsx:99 | Uses your own API key, kept in the Windows Credential Manager. | Claims a feature that is not built | Will ask for your own AI key and store it safely in Windows. |
| ai.tsx:98 | Writes theme files only, checked like any file you import. It never writes code. | A promise for an unbuilt feature | Will only write theme files, checked like any file you import. |
| assistant.tsx:293 | Message the cloud (aria) / Arena, dock on the left, pink… (placeholder) | Aria says "cloud", chat title says "CrackedUI cloud" | Message CrackedUI cloud |
| assistant.tsx:302 | CrackedUI cloud chat | Button label differs from dialog label | Open CrackedUI cloud |
| themes.tsx:37 | Changes (button) | A noun, not a verb | Show changes |
| themes.tsx:38 | Open (button on a version) | Same word opens a theme and a version | Open this version |
| library.ts:73 | This computer's storage for the app is full. Delete a theme or export some, then try again. | Good. "Export some" is odd | ...Delete a theme or export one to a file, then try again. |
| library.ts:75 | That would make a file this app can't read back, so nothing was saved. | No next step | Nothing was saved because the file would be unreadable. Try again, or copy the theme file from Developer tools. |
| settings.tsx:99 | The app doesn't send them anywhere; you share one only by exporting its file. | True for themes. The weather widget looks up a city online | Your themes never leave this computer unless you export one. Weather widgets look up the city you type. |
| settings.tsx:148 | See / Hide (diagnostics) | Mixed verbs | Show / Hide |
| assets.tsx:35 / desktop.tsx:180 | Delete / Remove | Two words for one action | Remove |

## Other notes

- Every page says "Apply to Windows isn't available yet" in its own words. Say it once in one shared string.
- Dark and light are called "Appearance" in the sidebar, "Dark mode" and "Light mode" on the switch, and "Dark appearance" in the palette. Use "Dark" and "Light" with one heading.
- Sentence case is used everywhere except the sidebar section names (Home, Create). Fine as they are.
- Confirmation messages end with a full stop ("Undone.", "Copied."), but the trial bar line "Goes back to X in N s" has none. Pick one.
- I did not check the sound and cursor pages line by line. Their messages follow the same style as the pictures page.
