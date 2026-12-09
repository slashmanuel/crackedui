# CrackedUI desktop UI: performance audit

Date: 8 Dec 2026. Read-only audit of `crackedui-desktop` (no project file edited).

## Bottom line

The app idles at 60 fps and dragging a slider is smooth. The one real problem is the living wallpapers: the first switch to each scene freezes the page for 0.4 to 0.65 s, and the first switch to Study OS froze it for 6.4 s, because the shader link is awaited on the main thread. Startup is acceptable (LCP about 1.1 s built) but a synchronous WebGL probe adds 150 to 580 ms of blocking, and every template preview loads full 1280x720 wallpapers. Re-renders are wider than they need to be (the whole shell redraws on each slider tick), but they do not drop frames today.

## Setup

- Chrome (headless=new) driven over CDP by my own scripts, 1280x800, cache disabled, 5 runs per route, median reported.
- Machine: AMD Radeon (D3D11, real GPU), 16 threads. One machine only.
- Built bundle: `npx vite build` into a temp folder, served by `vite preview` (port 4173). Built about 12:46 on 8 Dec. The live-wall code was still being edited, so scene numbers are for that snapshot.
- Dev numbers are from http://localhost:1420. `tsc` was not run (vite build only).
- Scripts and raw logs: scratchpad `startup.mjs`, `frames.mjs`, `switch.mjs`, `idle.mjs`, `renders.mjs`, `ab.mjs`.

## Measurements

| What | Number | How measured |
|---|---|---|
| Built, #/dashboard: LCP | 1156 ms (runs 1.04 to 1.44 s) | PerformanceObserver largest-contentful-paint, 5 cold-cache runs |
| Built, #/dashboard: DOMContentLoaded | 215 ms | Navigation Timing |
| Built, #/dashboard: total blocking time | 616 ms (3 long tasks, last ends 950 ms) | longtask observer, startup.mjs |
| Built, #/studio: LCP / blocking time | 728 ms / 219 ms | same |
| Built, #/customize: LCP / blocking time | 376 ms / 227 ms | same |
| Built, #/dashboard: transferred | 892 KB, 20 requests | Network.loadingFinished sum |
| Dev, #/dashboard: LCP / blocking time | 1680 ms / 855 ms | same, port 1420 |
| Dev, #/dashboard: transferred | 14.2 MB, 83 requests | same (dev inflates a lot) |
| Entry JS on first load (gzip) | 206 KB (react 68, index 44, router 31, zod 26, library 21, edit-bar 15) | vite build output, modulepreload list in index.html |
| CSS (gzip) | 12.3 KB | vite build output |
| All JS chunks (gzip) | 255 KB of 779 KB raw | gzip of every file in the temp dist |
| Fonts | 626 KB woff2 in dist; the dashboard loaded only Nunito (38 KB) | file sizes plus resource timing |
| Synchronous WebGL probe at startup (cold GPU process) | 578 ms self time in one function (`slowSign`) | CPU profile, 200 us sampling, built dashboard |
| Same probe, warm GPU process | about 150 to 240 ms less blocking (TBT 545 vs 378, 522 vs 284) | A/B with `getContext("webgl")` stubbed to null, 2 x 5 runs |
| Idle frames with a living wallpaper (Midnight City, Study OS, Arena) | 60 fps, p95 16.8 to 17.1 ms, 0 frames over 34 ms | rAF gaps over 4 s each |
| Switch template on #/customize, first visit | Arena 653, Cloud Nine 634, Ink 443, Lo-fi 406, Midnight 154, Study OS 6374 ms to next painted frame | switch.mjs, real mouse events plus CPU profile |
| Same switch, second visit | 106 to 151 ms | same |
| What the freeze is | `getProgramParameter` 230 to 5502 ms self time per first switch | CPU profile per click |
| Long tasks across 8 template switches | 414, 655, 368, 347, 53, 6714, 294, 341 ms | longtask observer, frames.mjs |
| Slider drag, #/customize (480 frames) | 60 fps, 0 frames over 20 ms | rAF gaps during CDP mouse drag |
| Slider drag, #/studio (462 frames) | 59 fps, 1 frame at 100 ms, no long task | same |
| Layout thrash during studio drag | 458 layouts for 462 frames, 85 ms total, no layout over 8 ms | trace, devtools.timeline |
| Layout during template switching | 734 layouts, 349 ms total, biggest 99 ms and 75 ms | same |
| Listener or node leak after 4 drags | none: listeners 383 flat, nodes 874 flat | Performance.getMetrics after forced GC |
| Wallpaper files | 6 JPEGs, 648 KB total (38 to 219 KB each), all 1280x720 | `ls`, naturalWidth |
| Thumbnails | shown at 97x53, 90x49 and 42x42 from the full 1280x720 file | img naturalWidth vs clientWidth on #/customize and #/wallpaper |
| Re-renders per slider tick, #/studio | 29 commits per 40 steps; per commit Row 7.5, Cloud 3, Linkable 2.7, Segmented 2; LiveWall, Scene, GlassThemeSwitch, ChangeToast 1 each | fake React DevTools hook counting PerformedWork fibers (dev server) |
| Same on #/customize | 29 commits; Row 6.8, Card 3.7, Cloud 3 | same |

## Ranked fixes

1. Stop blocking on shader link. `src/live-wall.tsx:139-140` links the program and reads `LINK_STATUS` straight away, which waits for the driver (up to 5.5 s for Study OS). `KHR_parallel_shader_compile` is available here: poll `COMPLETION_STATUS_KHR` from rAF, show the still picture until it is ready. Also cut the cost of the `dawn` shader (`src/live-scenes.ts:117-180`, the 9-step loop at 174 and the loops at 119 and 129 get unrolled). Done when: the first switch to every scene shows no long task over 50 ms and no frame gap over 50 ms; Study OS first switch under 300 ms to the next painted frame.
2. Warm the shader cache off the critical path. The second visit is 106 to 151 ms, so the compile is the cost. Compile each scene once in idle time after first paint, only when effects are not light. Done when: the first switch to any scene is under 200 ms with idle warm-up on.
3. Move the WebGL probe out of startup. `src/prefs.ts:63` creates a WebGL context at import time on every route. Use the stored `effects-slow` value first and run the probe in `requestIdleCallback`. Done when: built #/dashboard blocking time drops from 545-616 ms to under 350 ms (stubbing the probe gave 284-378 ms).
4. Serve real thumbnails. `src/customize.tsx:182` and `:214`, plus the template previews that use `src/pictures.ts:179`, load the full wallpaper for 97x53 and 42x42 boxes. Add 480 px wide copies (about 15 KB each) in `public/wallpapers/` and use them for cards and swatches. Done when: #/dashboard transfers under 250 KB (now 892 KB) and no `img` has naturalWidth over 2x its displayed width.
5. Make the shell stop redrawing on every edit. `src/App.tsx:160` subscribes to the whole draft, so Sidebar, Cloud (3 renders per tick), GlassThemeSwitch and ChangeToast redraw on each slider step. Select only the wallpaper fields, and wrap `Row` (`src/customize.tsx:151`) and the sidebar in `memo`. Done when: renders per tick on #/studio drop from about 20 components per commit to under 8, with Cloud at 0.
6. Replace whole-store reads with selectors. `useDraft()` with no selector is in `src/customize.tsx:234`, `src/studio.tsx:220`, `src/edit-bar.tsx:14`, `src/palette.tsx:25`, `src/save-theme.tsx:11`, `src/dashboard.tsx:66,150`, `src/typography.tsx:51`. The palette redraws on every tick even when closed. Done when: a slider tick commits renders only in the page and the edit bar (count with the same hook script).
7. Make the lazy customize page really lazy. Vite warns that `src/customize.tsx` is imported statically by 15 files (`src/ai.tsx:6`, `src/dashboard.tsx:12`, `src/studio.tsx:8` and others), so `App.tsx:270` splits nothing and `library` plus `edit-bar` (36 KB gzip) load on every route. Move `Row`, `Switch`, `Segmented`, `Preview`, `Stage` into a shared file. Done when: entry JS drops from 206 KB to under 170 KB gzip and the INEFFECTIVE_DYNAMIC_IMPORT warning is gone.
8. Keep the idle check honest. Idle fps is clean at the 576x323 preview size; re-measure Study OS at full-screen size (the `res: 1500` cap in `live-scenes.ts:117,183`) before shipping a full-screen live wallpaper. Done when: p95 frame gap under 20 ms with the scene covering the whole window.

## Not measured

- Tauri/WebView2 timings (headless Chrome only), and any machine without a discrete-class GPU.
- GPU time per frame (rAF gaps cannot show it).
- Memory over a long session (only a 4-drag check).
