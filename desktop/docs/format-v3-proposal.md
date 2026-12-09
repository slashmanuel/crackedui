# Theme format 3: a proposal

Status: proposed 8 Dec 2026 and agreed by Shimul in the chat the same day. Tightened after a fresh review the same day. Built in src/schema/theme.ts, with the pages in src/desktop.tsx. The Rust copy in crates/theme is still at format 1: the Rust build is blocked, so it hasn't been updated or tested.

## Why

The sidebar still marks two pages "Soon": Desktop and Desktop shortcuts. The theme format has no place for either, so a page built today would lose its settings the moment you save or share a theme. Format 2 had the same problem and was solved the same way.

## What changes

Both parts are drawn by the app itself, in its own layer above the wallpaper and below your windows. The app never moves, hides or restyles the icons Explorer puts on the desktop. If you want only CrackedUI's icons, Windows' own "Show desktop icons" switch hides Explorer's, and the page says where to find it.

| Part | New fields | Notes |
|---|---|---|
| Desktop | grid corner (which corner the icons start from), icon size 32 to 96 px, spacing across and down, label colour, label shadow on or off, a tint over the wallpaper (colour and strength up to 60%) | The tint helps light icons stay readable on a bright picture. |
| Desktop shortcuts | up to 48 shortcuts, each with a label, a target, an optional icon, an optional hotkey and its place in the grid | Targets and their safety rules are below. |
| Icons | a new file kind for shortcut icons: PNG, WebP or ICO, up to 512 KB and 256 × 256 px | Checked like pictures: real type, size, that it opens. A shared `.crackedui` file carries them. |
| Quick settings | three more buttons: Notifications, Language and Power, so a panel can show up to 10 | Added 8 Dec 2026, agreed by Shimul in the main CrackedUI session. A theme that shows one of them says version 3. |

### Shortcut targets

A target is one of four things, and nothing else:

- an app: a full path to an `.exe` or `.lnk` file, the same rule the dock's pinned apps follow
- a folder: a full path to a folder
- a web link: an `https://` address
- a page of CrackedUI itself, such as Themes

Scripts and installers (`.bat`, `.cmd`, `.ps1`, `.vbs`, `.msi` and the like) are refused, so a theme can't start one. A path can't name a device such as `nul` or `com1`, and names, paths and links can't hold hidden characters or ones that flip the order of the text, so `Notes` can't secretly end in `.exe`.

Shortcuts in a theme someone sends you arrive switched off. Each one shows its full target, and it starts working only after you say yes to that one. Pinned apps get stricter treatment: an imported theme leaves them out entirely (decided 7 Dec 2026). Templates ship with no app or folder shortcuts, because paths differ from one computer to the next. They can ship links to CrackedUI's own pages.

Hotkeys come from a short list of their own, Ctrl+Alt+Shift+1 to Ctrl+Alt+Shift+9. Shift is there because on German, Polish or French keyboards Ctrl+Alt works as AltGr, and Ctrl+Alt+7 would type a character. The launcher's four keys were too few for up to 48 shortcuts. Two shortcuts can't share a hotkey, and the page offers only the ones still free. (Changed while building, 8 Dec 2026.)

## Compatibility

- `schemaVersion` becomes 3. Version 1 and 2 files still open as they are.
- A version 3 file opened in an older build is refused with "made for a newer CrackedUI". That check already ships.
- Exported files say version 3 only when they use a new part, so most themes stay readable by older builds.
- The Rust copy of the format (crates/theme) is still at version 1 because the Rust build is blocked on this computer. It would be updated once it can be built and tested.

## Decision needed

Whether to add these parts to the theme format, as written or changed. Once people share files that use them, they are hard to take back. With a yes, the next step is the Desktop page, then Desktop shortcuts, each with tests and a fresh review like the pages before them.
