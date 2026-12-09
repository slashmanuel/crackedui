# Moodshell landing: direction (v3, the calm shore)

Served by the dashboard's own dev server: http://localhost:1420/moodshell/ (dev only, not part of the Tauri build).
Files: `index.html`, `moodshell.css`, `moodshell.js`, `mascot.js` (a copy of `crackedui/brand/v7/spiral.js`), `img/` (baked light-pattern tiles, a 1280 px copy of the 3840 px Catppuccin wallpaper, dashboard stills) and `make-stills.mjs`, which recaptures the stills: run `node moodshell/make-stills.mjs` with the dev server up. The first version is kept in `v1/`.
Nothing outside this folder was changed.

## Idea
A shell lives on a beach, so the page is a walk from the beach down into the sea and back:
- **Shore** (hero): sky, sea and sand. The shell sits on the sand. The desktop preview floats over the water with its reflection below it.
- **Shallows** (parts, moods): pale water with still sunlight patterns on the floor.
- **Deep** (dashboard): the page sinks into night water, with soft light rays and specks. The dashboard window shows stills of its own pages. **Live view** in the window bar runs the real app there.
- **Shore again** (final): you come back up, and the shell swims back onto the sand.

A **Windows / Mac** switch above the preview swaps the taskbar and caption buttons for a menu bar and traffic lights. Mac support is described as planned wherever it is not built yet.

Each look is a time of day: picking one changes the sky and sea and sends a wave over the preview that leaves the new wallpaper behind.

## Colour
The base is still the app tile's blue (about 220°). The sea adds teal next to it (analogous), and sand adds the warm complement, so the page has one cool family and one warm accent.

| Role | Colour |
|---|---|
| pearl ground | `#f5fafc` |
| shallows | `#dceff4` |
| sand | `#f0e3cd` dry, `#d9c39f` wet |
| ink / ink-2 / ink-3 | `#0b1b3a` / `#33415e` / `#55637f` |
| action blue | `#1d4ed8` |
| deep | `#04122a`, text `#eaf2ff`, dim `#a9b8d6`, sky `#7ab8ff` |

Each look sets a sky, a sea, a glow and a text colour:

| Look | Sky | Sea | Text |
|---|---|---|---|
| Study | `#cfe3ff` | `#2a62ad` to `#4aa8c4` | `#1d4ed8` |
| Gaming | `#c6efe6` | `#1b5a84` to `#2fbfb0` | `#0f766e` |
| Cozy | `#ffd9b8` | `#2c5c8c` to `#58a5b5` | `#b45309` |
| Anime | `#ffd1e5` | `#3b5ba6` to `#7cacd8` | `#be185d` |

Contrast (WCAG 2), checked in code on the darkest stop behind each text:
- headline on the four skies: 12.6 to 13.7, lede: 7.5 to 8.2
- the look text colours on the white thumb: 5.0 to 6.7
- captions on wet sand: 6.0, notes on shallows: 5.1
- white on action blue: 6.7, blue on the agent's question buttons: 5.9
- deep text: 16.6, deep dim: 9.3

All 28 pairs pass AA, and body text passes AAA.

## Type
Figtree, the dashboard's own font, is the only family. Headlines are 750 to 780 weight with tight tracking.

## Motion
Calm by rule: only the sea moves on its own. The swells drift, the foam laps the sand, the wet sand darkens and dries, and the sun glitter shimmers as one layer. Everything else is still until the visitor acts, and any section off screen pauses its loops.

- Load: the headline rises out of its line masks, the first wave washes the wallpaper in, and the shell rolls up onto the sand.
- Picking a look: a foam-topped wave crosses the preview, the surf surges up the sand, and the sky and sea glide to the new hour.
- Scrolling: nothing moves with the scroll except the page itself, so content tracks the wheel or finger exactly (slides that trail the scroll read as lag). The shell swims from the sand to a corner dock and back at the end.
- Parts: the desktop builds itself step by step as you read.
- Templates: a flat card stack you can drag, click or arrow through, with a wet-sand reflection.
- Describe it: a preview of the later version, beside a chat panel. The request (a gothic cemetery in thick fog, a stone angel, bare trees, snow, grey with a little red) is typed into the chat. The bot answers with a new theme, Stone Vigil, then paints its wallpaper in the chat: fog slides off a picture while it sharpens and a counter runs to 100%. A plan of twelve parts follows and ticks off as they finish. When the build starts, the picture flies out of the chat and lands in the preview. Twelve named cursors then build it on the preview. They roll a bank of fog over the old wallpaper, put the new picture in behind it and clear the fog bit by bit, the angel last. Low mist starts drifting and ash falls with three red petals. The taskbar, clock, dock icons and pointer turn to charcoal, silver and stone, and the windows come back as smoked glass. Stone Vigil is not one of the seven templates. The mood comes from a reference Shimul sent (resources/wallpaper-src/refs/gothic-angel.webp, signed artwork by someone else, used for mood only). The picture (img/stone-vigil.jpg) is a free Pexels photo by KoolShooters (https://www.pexels.com/photo/angel-statue-in-a-cemetery-6494466/, Pexels License, no credit required), cropped to 16:10 and toned toward grey. resources/wallpaper-src/stone-vigil-prompt.md is there if we want a painted version later. The crew idea comes from https://califa.github.io/swarm-site/ (refs/swarm-*.jpg). It plays once when it comes into view, runs on the Web Animations API, ends on the same CSS classes that reduced motion shows straight away, and a replay cancels the old run.
- Nav, cursor, lamp in the deep: follow the pointer on springs.

Springs are solved ahead of time and written as CSS `linear()` curves, or run as small spring loops in JS. Reduced motion turns all of it off.

**Frame budget**, checked with headless Chrome on this laptop's AMD Radeon GPU (`node moodshell/frame-test.mjs` with the dev server up): at least 95% of frames under 17 ms while idling on the hero, scrolling the whole page and switching four looks. Results on 9 Dec 2026:

| Test | Before the calm pass | After |
|---|---|---|
| Idle on the hero | 99% | 100% |
| Scroll the whole page | 77 to 80% | 96% (first visit), 98% (returning) |
| Four look switches | 99% | 99 to 100% |

What cost the most, and was removed: 3D-tilted carousel cards (the browser redrew all of them on every scrolled frame), animated light-pattern layers up to 2060 x 3316 px, an SVG noise filter repainted per tile, scale changes in scroll-linked entrances, and the colour transition on every element of the page. Do not bring back 3D transforms on large images, animated full-section layers, or scroll-linked scale.

## Content
Every claim comes from the dashboard's own code:
- `src/modules.ts`: parts and how each reaches Windows
- `src/moods.ts`: the six moods and the 4.5:1 guard
- `src/welcome.tsx`: the two questions and the answer-to-template table
- `src/themes.tsx`: versions and export as a file
- `resources/default-themes/*.json`: the seven template names and descriptions

The page says the app is still being built and that the dashboard previews parts today.
