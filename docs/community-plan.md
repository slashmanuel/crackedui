# Community: integration plan

Draft by Claude for Shimul and Manuel, 7 December 2026. It answers "Your first action" in the community brief. Nothing in the backend part is built or decided.

## 1. What exists today (checked in this repo, 7 Dec 2026)

| Piece | State |
|---|---|
| CrackedUI web shell | Plain HTML, CSS and JS, no build step. Runs at `localhost:4433`. |
| Server | `server.mjs` serves an allow-list of static files. No accounts, no database, no uploads, no cloud storage. |
| Templates | Six built-in templates in the `WALLPAPERS` object in `app.js`: wallpaper, colours, bar, widget, layout and the apps they open. |
| AI themes | `ai.js` turns a sentence into a theme. Every value is checked against an allow-list before it reaches CSS. This is the pattern community packages should follow. |
| Studio | The `hub` app: 23 module pages, including Themes, Marketplace, Plugins and Profile under "Community". Only Themes works today. The others say "Not built yet". |
| Saved data | `localStorage` only, per browser. |
| Windows app (Tauri) | Written, not compiled yet: Smart App Control blocks the Rust build. |

So the community brief has no backend to plug into yet. Everything it calls "real" (publishing, other users, downloads, reviews, rankings) needs one.

## 2. Compatibility report

| Topic | Answer |
|---|---|
| Reuse | Studio shell and rail, the Themes page, `applyTemplate`, the AI validator approach, the Customize panel's overrides, the Study, Focus and Tasks apps. |
| New modules | Package format and validator. A package engine that applies a package's parts. Community pages in Studio (Discover, detail page, Saved, My contributions). Storage manager in Settings. |
| Files that change | `app.js` (templates become packages), `hub.js` and `hub.css` (Community pages), `server.mjs` and `scripts/build.mjs` (new files on the allow-list), `index.html`. |
| Backend | Accounts, a database, file storage for covers and assets, server-side counting and ranking, moderation tools. See section 4. |
| Database | New tables (section 4). Nothing to migrate: there is no database today. |
| Security | Packages are data, never code (section 5). Uploads need type and size checks. Plugins stay a separate, sandboxed system. |
| Dependencies | None for the web part. The backend needs one hosted service. |
| Conflicts | None with the current shell. The Tauri plan already reserves Marketplace and Profile pages, which become the Community section. |

## 3. What can be built now, without a backend

1. **Package format v1** (declarative JSON with a version number and an allow-list of properties) and a validator.
2. **Built-in templates as packages.** Study OS goes first, as a full package covering every category of the map. Each package lists what it includes and what it does not.
3. **Community Stage 1 in Studio, over built-in packages only:** Discover, categories, search, filters, detail pages. Labelled "Made by CrackedUI". No download counts, ratings or creators that don't exist.
4. **Install selected parts** of a package (only the wallpaper, only the widget, and so on), with a summary first and one-click undo.
5. **Storage manager** for what this browser holds today.

Things that wait for the backend: publishing, other people's creations, accounts, likes, saves synced to an account, downloads and applications counted, reviews, comments, follows, leaderboards, reports and moderation.

## 4. Backend proposal (for a decision, not built)

A hosted Postgres with sign-in, file storage and row-level access rules covers the brief without running our own servers. Supabase is one such service and has a plugin in this setup. [likely, from general knowledge. Check pricing and limits before choosing]

Tables, following the brief's entities:

- `users`, `creations` (with `visibility` = private or public), `creation_versions`, `assets` (`content_hash` unique, so identical files are stored once).
- `reactions`, `bookmarks`, `follows`: one row per user and target, enforced by a unique key, so nobody can like twice.
- `downloads` and `applications` as separate append-only event tables. One counted event per user, creation and day, enforced in the database.
- `reviews`: one per user and creation. A review is marked "verified" when the same user has an application event.
- `comments`, `reports` (reason and status), `moderation_events`.
- Rankings are computed on the server from the event tables (views or a scheduled job). The client never sends a count.
- Access rules: private creations are visible only to their creator. Public lists and leaderboards read only `visibility = 'public'` rows that are not removed.

There is no price column anywhere, so paid themes can't exist by construction.

## 5. Security rules for packages

- A package is JSON with `schema: 1`. Unknown keys are dropped, and values outside their allowed range are rejected.
- A package can name built-in actions (for example `focus.toggle`) for its shortcuts and launcher entries. It can never contain code, CSS or HTML.
- Asset uploads (later): PNG, JPEG and WebP only, size-capped, hashed. No SVG uploads in v1 (SVG can carry scripts). No archives in v1, so no extraction attacks.
- Before any shared package is imported, the validator must cover the whole template (picture paths, colours, names), not only the parts `packs.js` checks today.
- Plugins stay out of packages. They come later as a separate system with permissions and a sandbox.

## 6. Order of work

| Step | What | Needs |
|---|---|---|
| A (now) | Package format v1, the package engine, Study OS as the first full package | Nothing |
| B | Community Stage 1 in Studio over built-in packages, plus installing selected parts with undo | Step A |
| C | Pick the backend, then accounts and Stage 2 publishing | A decision from you two |
| D onward | Stages 3-6 of the brief | Step C |

## 7. Open questions

1. Which backend, and who pays for it?
2. Who moderates reports at the start?
3. The publishing terms (licence to host, right to remove, "I own these assets") need a lawyer's read before launch.
4. Should a creator account need a verified email before publishing?
