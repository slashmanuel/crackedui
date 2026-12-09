# CrackedUI desktop: polish review

Seen 8 Dec 2026 at localhost:1420. Read-only: no project file was edited. Shots: `S\` = `C:\Users\user\AppData\Local\Temp\claude\s\184600503655\scratchpad\polish\` (dark and light, 1280x800 and 720x800, for all 11 pages). Reference bar: Raycast, Linear, Windows 11 Settings, Wallpaper Engine. File names below point to the likely place to change (read from src, not edited).

Bottom line: the structure is honest and calm, and the type, spacing and tokens are mostly sound. What reads "first startup" is not ugliness. It is **inconsistent page frames** (each page picks its own width, title style and toolbar position), **a preview that sits on the page like a pasted image instead of a framed canvas**, and **a sidebar with too many equal-weight items**. Fix those three and it looks like one product.

## The 12 fixes, ranked

### 1. One page frame for every page
- Pages: all. Shots: `S\studio-dark-1280.jpg`, `S\settings-dark-1280.jpg`, `S\themes-dark-1280.jpg`, `S\cursor-dark-1280.jpg`, `S\dashboard-dark-1280.jpg`
- Off: content left edge is 272px on Dashboard/Quick edit/Settings and 264px elsewhere. The header title block starts at 326px (after the icon tile), so the title never lines up with the content under it. Max width differs per page: Settings is a 672px column (`max-w-2xl`, settings.tsx:166) with the right half empty, Themes/Assets run to 1256px, Studio is full width. Toolbar top moves between y=141 and y=165 because header height changes with subtitle length.
- Change: one `<Page>` wrapper: `max-w-[1120px] mx-auto px-8 pt-8 pb-16`, same on every page. Header height fixed (see 2). Settings becomes a two-column page (nav of sections at left, 640px content) or centres its column in the same 1120px frame.

### 2. Page header: drop the icon tile, one-line subtitle, no third line
- Pages: all. Shots: `S\taskbar-light-1280.jpg` (three lines), `S\cursor-dark-1280.jpg`, `S\sounds-light-1280.jpg`
- Off: a 40px tinted icon tile beside every title is a template tell (the sidebar already shows the icon). Subtitles run 1 to 3 lines and wrap at different widths (70ch on Cursor, full width on Settings). Taskbar adds a bold "Drawn by the app." paragraph, so the header is 3 lines tall.
- Change: title only, left aligned to the content edge: 22px / 600 / tracking -0.01em / line-height 28px, `font-display`. Subtitle 14px / 400 / `text-ink-2`, 6px below the title, `max-w-[60ch]`, never more than 2 lines (move longer explanations into a dismissible note inside the page). Bottom border stays; 24px below it before content. Delete the icon tile.

### 3. Frame the preview canvas like a device, and give it a caption bar
- Pages: Studio, Quick edit, Taskbar, Dock, Describe it. Shots: `S\studio-dark-1280.jpg`, `S\customize-light-1280.jpg`, `S\ai-dark-1280.jpg`
- Off: the preview is a bare rounded image with a 1px edge. It does not say "this is your desktop". Below it the helper line is 12px grey text, then 250px of empty page (Studio, Describe it). In light mode the dark wallpaper punches a hole in a pale page with no frame.
- Change: wrap the preview in a 12px-radius frame: 1px `--line` border, 8px padding in `--surface-2`, inside it the image at 8px radius, aspect 16:10. Add a 28px caption bar above the image: left "Midnight City · 1920x1080", right the zoom/"View full size" button. Move the helper sentence into the caption bar as a tooltip or to the inspector. Fill the empty area under the preview with the Undo/Redo/Save toolbar (see 5) so the canvas column ends with controls, not nothing.

### 4. Sidebar: fewer equal rows, real hierarchy
- Page: shell. Shots: any 1280 shot; `S\studio-dark-720.jpg` (rail)
- Off: 20+ rows at one weight. "Desktop" and "Desktop shortcuts" are dead links labelled "Soon" in the main list. Dashboard and Start panel share the same 4-square icon. At 720px the rail becomes 28 identical 18px icons with no gaps between sections and no label, so nobody can find anything.
- Change: (a) move Soon items into a collapsed "Coming" group at the bottom (or hide until built); (b) give Start panel a different icon (`PanelLeft` / `LayoutTemplate`); (c) PARTS group collapsible, default open; (d) in the rail, 12px gap plus a 1px divider between groups, and tooltips (label left of icon, 400ms delay, 12px) on hover and focus; (e) section labels 11px / 600 / 0.08em uppercase `text-ink-3` with 20px above and 6px below.

### 5. Toolbar row: one pattern, one place
- Pages: Studio, Taskbar, Cursor, Sounds, Describe it, Quick edit. Shots: `S\studio-dark-1280.jpg`, `S\cursor-dark-1280.jpg`, `S\customize-light-1280.jpg`
- Off: Undo / Redo / Save to library sit in a row on the left, the "Passes the theme check" status floats alone at the far right (green text, 12px) and on 720px wraps to its own line under the buttons (`S\studio-dark-720.jpg`). Quick edit has a different button row (Save, View full size, Back, Copy) below the preview. Disabled Undo/Redo have dashed borders, which reads as "empty drop zone".
- Change: one sticky toolbar `h-12` under the header: left group = Undo, Redo as 32px icon-only ghost buttons with tooltips, divider, "Save to library" as the one secondary button. Right group = check status as a small pill (`rounded-full`, 12px, ok colour at 12% fill, dot instead of text) beside the theme name. Disabled = 40% opacity, solid border, never dashed. Use the same bar on Quick edit.

### 6. Pick one radius and one card recipe
- Pages: all. Shots: `S\dashboard-dark-1280.jpg`, `S\assets-dark-1280.jpg`, `S\settings-dark-1280.jpg`
- Off: the code uses `rounded-md` (59x), `rounded-xl` (17x), `rounded-2xl` (7x), `rounded-lg`, plus `rounded-[18px]`, `[12px]`, `[8px]`, `[5px]`. Cards run 12 to 18px, controls 6 to 8px, thumbnails in between. Card titles also differ: 12px muted ("Start from a template"), 13px/600 ("Appearance"), 13px/500 muted ("Pointer shapes"), and the Taskbar card title looks regular weight.
- Change: three radii only: 6px controls (buttons, inputs, kbd), 10px cards and thumbnails, 999px pills. Delete the arbitrary values. One `<Card>`: `rounded-[10px] border border-line bg-surface p-5`, shadow `--edge`. One card title: 13px / 600 / `text-ink`, 12px below it, no colour change. One section title above cards (e.g. "Your library"): 15px / 600.

### 7. Buttons: three variants, one height
- Pages: all. Shots: `S\dashboard-dark-1280.jpg` (Quick edit filled, others outlined), `S\assets-dark-1280.jpg`, `S\themes-dark-1280.jpg`
- Off: outline buttons have a 1.5px bright `--control` border (#67748b) that is heavier than the cards around them, so every ghost button looks like an input. Heights drift: "Use as wallpaper" is about 26px, "Save to library" about 32px, "View full size" about 34px. Only the primary is filled, which is right, but there are too many outlined buttons per screen to tell which is next.
- Change: Primary = accent fill, 32px high. Secondary = `bg-surface-2`, 1px `--line` border (not `--control`), 32px high. Ghost = no border, hover `surface-2`, for toolbar icons and "Skip". Small = 28px for rows inside cards. Padding 0 12px, 13px / 500, radius 6px. Keep the `--control` 3:1 border only on text inputs, selects and toggles, where it carries meaning. Max one primary per view.

### 8. Native `<select>` and the toggle look default; restyle both
- Pages: Cursor, Sounds, Studio inspector, Quick edit. Shots: `S\cursor-dark-1280.jpg`, `S\sounds-light-1280.jpg`, `S\studio-dark-1280.jpg`
- Off: browser-drawn select with a chunky chevron and a heavy white border (Cursor: 20 identical "Windows default" selects stacked in a column). The toggle's off state is a near-black pill with a grey knob that disappears on the dark surface (Studio "Hide until pointed at", Taskbar light: low contrast track). Colour swatch next to the "surface" select is a bare black square with a white border.
- Change: shared `.field` class: height 32px, `rounded-md`, 1px `--control` border, `bg-surface-2`, `appearance-none`, a 12px Lucide `ChevronDown` in `text-ink-3` at 10px from the right, padding 0 28px 0 10px, 13px. Toggle: 32x18 track, off = `--surface-2` with 1px `--control` inset, knob `--text-2`; on = accent fill, white knob. Focus ring 2px `--accent`, 2px offset, on all of them. Swatches: 28px square, `rounded-md`, 1px `--line`, with a hex tooltip.

### 9. Type scale: write it down and enforce it
- Pages: all
- Off: the code uses `text-[11px]` (15x), `[12px]` (87x), `[13px]` (90x), `[14px]`, `[15px]`, `[22px]`, `[26px]`, `[44px]`. 12 and 13px alternate inside the same card (e.g. Settings shortcut rows: 13px label, some labels grey with a bold prefix, "Find a module: Jump into the list" mixes two colours in one sentence). Body copy under cards is 12px at `ink-3`, which is hard to read on blurred wallpaper in dark mode.
- Change: six tokens in `@theme`: `--text-xs` 11/16 (section labels, kbd), `--text-sm` 12/16 (captions, 12px min for any readable sentence), `--text-base` 13/20 (UI default), `--text-md` 14/22 (body, subtitles), `--text-lg` 15/22 600 (section titles), `--text-xl` 22/28 600 (page titles). Replace every `text-[Npx]`. Rows with "Context: action" (Settings shortcuts) become two parts: a small `ink-3` context label above or a left column, then the action in `ink`.

### 10. Empty states: designed, not dashed boxes
- Pages: Themes, Assets, Cursor, Sounds. Shots: `S\themes-dark-1280.jpg`, `S\assets-dark-1280.jpg`, `S\sounds-light-1280.jpg`
- Off: every empty state is a dashed rectangle with a centred line of text. Themes: 450px of unused page under a 130px empty box. Assets: a 200px dashed box that is bigger than the content under it. Cursor lists 10+ rows of empty dashed squares.
- Change: empty states get: a 40px line icon in a 56px `surface-2` circle, a 15px/600 title, one 13px `ink-2` line (max 44ch), and one button (the action the dashed box already offers). Replace the dashed border with a solid `--line` border and a subtle inner top highlight; show dashed only while a file is dragged over. On Themes, show the 6 shipped templates as a "Start from" row below the empty library so the page is never mostly blank. On Assets cap the drop zone at 120px high.

### 11. Accent discipline and colour: blue only means "act" or "selected"
- Pages: Dashboard, Studio, Sidebar. Shots: `S\dashboard-dark-1280.jpg`, `S\studio-dark-1280.jpg`
- Off: three different blues in view: `--accent-fill` #2563eb on the primary button, `--accent` #8ab4f8 on icons/tile/"Open the Studio" link, and the selected-template ring, plus the Dock selection ring on the canvas (a saturated blue that clashes with the neon wallpaper). Green check text appears 3x on one page. The cloud mascot and logo are a fourth hue (light blue gradient), fine as brand but they are the only illustration in an otherwise tool-like UI.
- Change: accent text and icons only for the selected nav item and links. Header icon tiles go away (fix 2). Selected card/thumbnail: 2px `--accent-fill` ring, 2px offset, nothing else. Canvas selection (dock, clock): 1.5px white at 90% with an 8px `#2563eb` outer glow, drawn as an overlay so it reads on any wallpaper. Reduce green to the status pill in fix 5; per-line check marks in "What's inside" use `ink-3`, not green.

### 12. Light mode: same structure, less grey haze
- Pages: all. Shots: `S\customize-light-1280.jpg`, `S\sounds-light-1280.jpg`, `S\settings-light-1280.jpg`
- Off: the page background is a blurred wallpaper wash (blue-grey gradient with visible banding near cards), cards are 80% white with large soft shadows, so the surface looks foggy rather than crisp. Shadows (`0 8px 24px -10px`) make cards float but the same cards have borders, so there are two edge systems. The dark preview image beside pale panels is the only strong contrast on the page.
- Change: light mode backdrop = flat `#f4f6fa` with the wallpaper veil at 94% (the blur is almost invisible anyway). Cards `bg-white`, 1px `rgba(15,23,42,.08)` border, shadow only `0 1px 2px rgba(15,23,42,.05)`. Sidebar `#eceff4` solid, one 1px divider. Selected nav row: white pill with a 1px border instead of a tinted wash. Re-check `--text-3` (#5b6578) against white for 12px text (needs 4.5:1; currently about 5.7:1, passes).

## Also noticed (not top 12)
- Dashboard shows a first-run welcome card above the real content (`S\first-dash-dark-1280.jpg`). Its template grid repeats the "Start from a template" grid 1,400px lower. After the answer, replace the card with a one-line recommendation inside the existing grid.
- Settings "Appearance" duplicates the sidebar's big sun/moon switch. The sidebar switch is 120px wide and the heaviest object in the shell; shrink to a 36px icon button, keep the switch design for Settings.
- Cloud mascot floats bottom-right and covers content on every page at 720px (`S\dashboard-light-720.jpg`).
- Keyboard list in Settings runs 20+ rows with no grouping; group by Global / Studio / Dashboard with 11px headers.
- Developer tools: code block gives monospace JSON with no line numbers or copy-per-section; fine for now.

## Keep as is (already feels premium)
- Token system in App.css: tinted cool neutrals, one blue, `--edge` top-light on cards. This is the right foundation; do not add more colours.
- The liquid-glass dark/light switch and the circular view-transition reveal. Distinctive and well made; only the size in the sidebar is too big.
- The blurred wallpaper behind panels. It ties the app to the theme being edited (Wallpaper Engine does the same), but flatten it in light mode (fix 12).
- Template thumbnails: real art, 16:10, clock and dock drawn on top. Best-looking part of the app; use the same frame style for the preview (fix 3).
- Plain, specific copy ("Nothing leaves this computer", "Leaves alone: Taskbar, Launcher..."). Keep the tone; just shorten subtitles.
- Segmented controls ("Bottom / Left / Right") and the keyboard-shortcut chips. Clean and already consistent.
- Ctrl K module search at the top of the sidebar: matches Raycast and Linear behaviour.
- Reduced-transparency and reduced-motion fallbacks, and the 3:1 `--control` border rule (accessibility rigour most first products lack).

## Not checked
Hover, focus and pressed states; the Studio at heights above 800px; Windows high-contrast mode; real Tauri window chrome (the app was seen in headless Chrome, not the desktop shell); Customize page scrolled to the bottom.
