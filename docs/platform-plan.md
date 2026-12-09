# CrackedUI on Windows, macOS, iOS and Android: a plan

Draft by Claude for Shimul and Manuel, 7 December 2026. Nothing here is decided. The open questions at the end need your answers.

## The short version

The four platforms let you change very different amounts of the desktop. So "CrackedUI on every platform" can't mean the same app four times. It should mean **one template format and one look**, applied as deeply as each platform allows:

| Platform | What we can change | What CrackedUI would be there |
|---|---|---|
| Windows | Almost everything: bar, dock, tiling, wallpaper, launcher | A full desktop shell, like Seelen UI does today |
| macOS | Tiling, an extra bar, wallpaper, widgets; the system Dock and menu bar stay | A layer on top of macOS: tiling plus a CrackedUI bar |
| Android | The whole home screen (launchers are allowed) | A launcher app |
| iOS | Wallpaper, widgets, icons through Shortcuts; no home screen replacement | A companion app: widgets, wallpapers, icon sets |

## Why the rows differ

- **Windows.** Seelen UI already replaces the Windows desktop with its own bar, dock and tiling window manager. It is written in Rust and TypeScript and uses Tauri, and its tiler builds on Komorebi. So a full shell on Windows is a solved problem we can learn from. [confirmed] [github.com/eythaann/Seelen-UI](https://github.com/eythaann/Seelen-UI), seen 7 Dec 2026.
- **iOS.** Apple's App Review Guidelines reject apps that create an alternate home screen. Widget-based launchers that live inside widget space are still on the App Store. [likely: one tracker of the guideline text, not checked against Apple's own page] [conductatlas.com provision record](https://conductatlas.com/platform/apple/apple-app-store-review-guidelines/provision/CA-P-018869/apps-must-not-create-alternate-home-screen-environments/), [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), seen 7 Dec 2026.
- **macOS and Android.** From general knowledge, not checked tonight: macOS tilers (yabai, AeroSpace) work through accessibility permissions, and Android has allowed third-party launchers for years. Check both before committing.

## How to build it with the team we have

1. **The template is the product.** Write a single template file format (JSON): wallpaper, colours, bar style, widgets, window layout. The web prototype already has most of it in the `THEMES` object in `landing.js`. Every platform reads the same file.
2. **Keep the web prototype as the design tool.** People pick and tweak templates in the browser, and the AI agent writes template files. This works today.
3. **Windows first, as a Tauri app.** Tauri wraps our existing web UI in a native window, and Seelen UI shows it can run a full shell. This is the closest to "Seelen UI, but ours".
4. **macOS second, same Tauri app.** Same bar and launcher; tiling through the accessibility APIs.
5. **Android third, a launcher.** Tauri also builds for mobile, so the launcher might reuse the web UI. Test performance early: launchers have to feel instant.
6. **iOS last, a companion app.** Widgets and wallpapers that match the chosen template. Be clear in the store listing that it doesn't replace the home screen.

## Risks

- **Scope.** Four native targets is a lot for a small team. Shipping Windows well beats shipping four platforms badly.
- **iOS expectations.** If the landing page says "CrackedUI on iOS", people will expect a full home screen. The copy should say what iOS really gets.
- **Performance on Windows.** A shell that replaces the taskbar has to stay smooth all day. Measure memory and CPU from the first build.

## Open questions for you

1. Is launch really all four platforms at once, or is Windows first acceptable?
2. Who builds the native parts (Rust, Swift, Kotlin)? That decides the order more than anything here.
3. Should the landing page's download cards and FAQ change now? They still describe only the browser version and a planned Mac/Windows version, while the new section names iOS and Android too.
