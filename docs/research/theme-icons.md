# Every theme gets its own icons, 8 Dec 2026

Shimul asked for a different icon design and look for every theme, grounded in what people struggle with most.

## What people struggle with (sources seen 8 Dec 2026)

| # | Problem | Evidence | Label |
|---|---|---|---|
| 1 | **No icon pack covers every app.** The few apps a pack is missing break the whole look. | [r/oneui, "Worst part about installing icon packs"](https://www.reddit.com/r/oneui/comments/1auj46f/) (Feb 2024, 115 pts). [r/oneui, "How to fix these non themed icons"](https://www.reddit.com/r/oneui/comments/1pwc17n/) (Dec 2025, 585 pts). [Lawnchair #6767](https://github.com/LawnchairLauncher/lawnchair/issues/6767) (May 2026) asks for a fallback, such as greyscale, when the pack has no icon. [9to5Google](https://9to5google.com/2024/06/11/android-ios-themed-icons-update/) (Jun 2024) names it as one of two common complaints about themed icons. | [confirmed] by several independent sources |
| 2 | **Custom icons reset by themselves** after an app update, a Windows update or an icon cache clear. | [r/WindowsHelp](https://www.reddit.com/r/WindowsHelp/comments/1qw2sr0/) (Feb 2026). [r/techsupport](https://www.reddit.com/r/techsupport/comments/1rxf4sh/) (Mar 2026, 38 pts). [TileIconifier #399](https://github.com/Jonno12345/TileIconifier/issues/399) (2023). [7TSP after Canary updates](https://www.reddit.com/r/RedditTechSupport/comments/1sff5bd/) (Apr 2026). | [confirmed] |
| 3 | **Some icons can't be changed at all** (Settings, apps that aren't pinned). | [r/Windows11](https://www.reddit.com/r/Windows11/comments/1qdvela/) (Jan 2026). | [likely] |
| 4 | **Forced tinting looks tacky and makes apps harder to find**, because people recognise apps by their colour. | [9to5Google](https://9to5google.com/2024/06/11/android-ios-themed-icons-update/) on iOS 18 tinting. [r/GooglePixel](https://www.reddit.com/r/GooglePixel/comments/1ia5dp8/) (Jan 2025): "hard to find apps based on recognition of brand colors". | [likely] |
| 5 | **Docks show stale, blank or broken icons.** | Seelen UI [#1138](https://github.com/eythaann/Seelen-UI/issues/1138), [#1309](https://github.com/eythaann/Seelen-UI/issues/1309) and [#1057](https://github.com/eythaann/Seelen-UI/issues/1057) (2025–2026). | [confirmed] |

## How CrackedUI answers each one

1. **Every app gets themed, with no gaps.** Each theme has an *icon style*, not a list of hand-drawn icons. Common kinds of app (browser, files, terminal, code, music, video, mail, chat, notes, calendar, photos, games, settings) get a drawn glyph in the theme's style. Any other app keeps its own icon, placed on the theme's tile and treated by the theme's material. Nothing is ever left unthemed. This answers problem 1, which is the top complaint.
2. **Nothing can reset.** CrackedUI draws its own dock, start panel and launcher from the theme file. It never edits Windows icon files, shortcuts or the icon cache, so an update has nothing to undo. This answers problems 2 and 3.
3. **Recognition stays.** Per app, you can choose "Keep its own colours". The theme default is chosen per style: Ink & Paper goes mono, Midnight City keeps a hint of each app's colour.
4. **A Refresh icon action on every app**, and icons are re-read when the app's file changes. This answers problem 5.

## Six styles, one per template

All glyphs are drawn in code from the Lucide geometry the app already ships (`lucide-react`, ISC licence), restyled per theme. No brand logos and no generated images. References give structure and mood only.

| Template | Tile | Glyph | Running app mark | References (seen 8 Dec 2026) |
|---|---|---|---|---|
| **Midnight City** | Dark glass squircle with a hairline rim | Thin cyan line with a soft glow. The app's own colour shows as a faint rim light | Magenta glow under the tile | [MIDNIGHT Icons Vol. 1](https://osirisexclusives.itch.io/midnight-icons-vol-1) (code-drawn, Lucide-based). [Orange Neon App Icons, Osama Yousuf](https://dribbble.com/shots/16986536-Orange-Neon-App-Icons). [LineX Icons](https://dribbble.com/shots/14828911-LineX-Icons-for-the-iOS) |
| **Cloud Nine** | Puffy rounded tile, pastel lavender and pink, soft clay shadow | Deep plum and rounded, a bit heavier than the other styles. White was tried first and measured 2.3:1 on the pink tile, under the 3:1 icons need | A small sparkle above | [Cozy Pastel Phone Icons, cloudcave](https://cloudcave.itch.io/cozy-pastel-phone-icons-120-aesthetic-app-icons-in-3-colours) (code-drawn). [3D Clay Icons & Mobile Theme, Behance](https://www.behance.net/gallery/174108051/3D-Clay-Icons-Mobile-Theme) |
| **Ink & Paper** | No tile, just the paper | One brush-weight ink stroke, mono | A vermilion seal dot | [Sumi Menu Icons, Colorosse](https://www.colorosse.com/assets/2d/ui/sumi-menu-icons-32) (CC BY 4.0, even stroke). [Ink Brush UI Kit, Sumi Seal](https://taproot-solutions-llc.itch.io/ink-brush-ui-kit-sumi-seal) (no AI). [Hand-drawn ink icons, Iuliana](https://iuliana.artstation.com/projects/281ayg) |
| **Lo-fi Room** | Cream rounded key with a press shadow, like a keycap | Espresso-brown line, with terracotta and sage accents | Warm lamp-glow dot | [Cozy Lofi Icons, ALLEZfaces](https://marketplace.elgato.com/product/cozy-lofi-icons-c88e0b87-c5b5-4add-909a-2ceb9ce68e56). [Cozy Lofi Icon Pack, Dloper](https://marketplace.elgato.com/product/cozy-lofi-icon-pack-fcec4572-5bd9-4c54-8e2f-59df87947b6b) |
| **Arena** | Chamfered, cut-corner tile on black | Sharp lime HUD line | Corner brackets that lock on | [HUD: Framework, Behance](https://www.behance.net/gallery/71940039/HUD-Framework). [Cyberpunk tactical UI icons, OpenGameArt](https://opengameart.org/content/cyberpunk-tactical-ui-icons-%E2%80%94-ultimate-library-free-sampler) |
| **Study OS** (aurora) | Frosted glass over a teal-to-violet glow | White, medium weight | A soft aurora line under the tile | [Frosted Icons, Framer](https://www.framer.com/marketplace/vectors/frosted-icons/). [Frosted Glass Icon Pack, Product Hunt](https://www.producthunt.com/p/friend-mix/frosted-glass-icon-pack) |

The same style carries past the dock into the start panel, launcher, quick settings and desktop shortcuts, so each template reads as one world.

## Previews

Templates ship with no pinned apps, because app paths differ on every computer. That's why the previews show empty slots. Previews will show **example apps** (browser, files, music, chat, code), labelled as examples in the preview's caption. They become your real apps once you pin them.

## What it needs

An `iconStyle` block in the theme file: tile, material, glyph weight, running mark, colour mode (theme, mono, or keep own), plus per-app "keep own colours". This is a theme format change, so Shimul says yes or no in the builder's chat before it's built.

Not downloaded: the reference images. They're listed by link only. Saving copies into refs/ needs Shimul's OK, because that means downloading files.
