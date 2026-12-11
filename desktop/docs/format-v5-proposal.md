# Theme format 5: made for a Mac

Status: agreed by Shimul in the chat on 9 Dec 2026 ("Yes, add macos"). Built in src/schema/theme.ts. The Rust copy in crates/theme is still at format 1, so it keeps refusing "macos" until it catches up.

## Why

People can now pick Mac on the Dashboard, and the app draws its previews as on a Mac. A theme file had no way to say it was made with a Mac in mind, so someone opening a shared theme couldn't tell.

## What changes

`compatibility.platforms` may list `"macos"` next to `"windows"`. The field itself stays required, with each platform at most once. Listing `"macos"` is the only format 5 change.

In the app, the Themes page has a "Made for a Mac too" checkbox for the theme you're working on. Saved themes and the import review say "Made for Windows" or "Made for Windows and Mac".

## Compatibility

- `schemaVersion` becomes 5 only for a theme that lists `"macos"`. Every other file keeps the version it had.
- A version 5 file opened in an older build is refused with "made for a newer CrackedUI". That check already ships.
- A file that lists `"macos"` but says a version below 5 is refused, naming `schemaVersion`.
- crates/theme stays at version 1, so it refuses every format 2 to 5 file until it catches up on a PC where Rust builds. It doesn't know `"macos"` either, so a format 1 file that lists it is refused by both checkers.
