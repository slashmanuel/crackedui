# CrackedUI's server

Marketplace and Profile use one Supabase project. Without it, those two pages say the community can't be reached, and the rest of the app works as before.

## Set it up once

1. Make a project at supabase.com on the free plan, in the **Central EU (Frankfurt)** region. Turn on two-factor sign-in for your own Supabase account.
2. In the SQL editor, run `migrations/20261210000000_community.sql`. It makes the tables, their access rules and the `themes` storage bucket.
3. Under Authentication, then Emails, edit the **Magic Link** template so the email shows the code: put `{{ .Token }}` in it. The app signs people in with that 6-digit code, not a link.
4. Copy `../.env.example` to `../.env.local`. Fill in the project's URL and its **publishable** key. Never use the secret key in the app.
5. Deploy the two server functions behind Delete my account and Download my data: `supabase functions deploy delete-account --no-verify-jwt` and the same for `export-data`. Each checks the person's sign-in itself, and Supabase gives them the secret key on its own.

## Where the sign-in is kept

In the app, the Windows keychain (Credential Manager), under `CrackedUI/…`. On the website, the tab's sessionStorage, which empties when the tab closes. Never localStorage.

## What the rules allow

`community.test.ts` runs every rule below in a real Postgres (PGlite) with each `npm test`.

- Anyone, signed in or not, can read profiles and published themes.
- An account can make and rename only its own profile, and can publish or take down only its own themes.
- Files upload only into the account's own folder, with no folders inside it and 40 files at most, and only the owner can remove them. Taking a theme down removes its files before its listing.
- Each account can publish 10 themes an hour at most.
- Premium is readable only by its own account, and no account can write it. Grant it from the dashboard or with the secret key on a server.
- Delete my account takes down the account's themes, then removes its files, then the account. Everything tied to the account goes with it. `account.test.ts` checks both functions.

## Not built yet

- The server doesn't check theme files yet. Installs still go through every check in the app, as with any file someone sends you.
- Paying for premium.
- Someone with many accounts could still fill the free plan's 1 GB of storage. Supabase limits how many sign-in emails go out, but watch storage use on the dashboard.
