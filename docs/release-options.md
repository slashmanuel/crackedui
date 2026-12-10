# How to release the CrackedUI desktop app (checked 10 Dec 2026)

Why the test build failed: Windows' Smart App Control blocks apps that have no signature and that Microsoft doesn't already know. Microsoft's FAQ says a valid signature lets an app run. [confirmed] https://support.microsoft.com/kb/5008908

## Windows routes

| Route | Cost | Can Shimul get it? | Catch |
|---|---|---|---|
| Microsoft Store (MSIX package) | Free | Yes. Individual accounts have been free since Sept 2025: ID card and selfie check | Tauri doesn't build MSIX itself, so we add Microsoft's packaging step. Accent colour writes to the registry, which MSIX redirects unless we ask for a restricted permission (`unvirtualizedResources`). The Store may refuse that, and I couldn't confirm either way |
| Open source, then SignPath Foundation | Free | Only if the repo gets an open-source licence. Today it has none ("NOASSERTION") | Manuel decides the licence. Approval isn't guaranteed. The publisher shows as "SignPath Foundation" |
| Open source, then a Certum Open Source certificate | about €69 a year (shop pages disagree) | Same licence condition | Ships as a smart card and reader. The name shows as "Open Source Developer, <name>" |
| Microsoft Artifact Signing | about $9.99 a month | No. Individuals must be in the USA or Canada. EU organisations can use it | Needs a registered company |
| A normal paid certificate (OV) | a few hundred € a year | Yes | Most expensive option. New certificates still start with SmartScreen warnings |

## Where we are
- GitHub now builds a Store package (MSIX) on every push to `shimul/desktop-app-and-landing`. The recipe is in `desktop/msix/`, and the build steps are in `.github/workflows/desktop-native.yml`.
- That package is signed with a throwaway test certificate. The Store signs the real upload itself.
- Name and Publisher in `desktop/msix/AppxManifest.xml` are test values. The Store account gives the real ones.
- Open questions for Manuel: which route we take, and whether the repo gets an open-source licence (needed for route 2).

## Mac
The Apple Developer Program costs 99 USD a year. Notarization is included, and an app that isn't notarized gets blocked by Gatekeeper. [confirmed] https://developer.apple.com/programs/whats-included/

## Also needed before any public release
- Supabase project created and the functions deployed. Sign-in, Marketplace and Profile don't work without it.
- A privacy policy page. The Store asks for one when an app collects personal data, and sign-in collects an email address.

## Sources
- Store, free for individuals: https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/ and https://learn.microsoft.com/en-us/windows/apps/get-started/sign-up [confirmed]
- The Store signs MSIX packages itself: https://learn.microsoft.com/en-us/windows/msix/package/signing-package-overview [confirmed]
- Tauri and the Store: https://v2.tauri.app/distribute/microsoft-store/ ; Microsoft's Tauri MSIX guide: https://learn.microsoft.com/en-us/windows/apps/dev-tools/winapp-cli/guides/tauri [confirmed]
- How MSIX handles registry writes: https://learn.microsoft.com/en-us/windows/msix/desktop/flexible-virtualization [confirmed]. Whether the Store accepts the restricted permission: [unverified]
- Artifact Signing, who can sign up: https://learn.microsoft.com/azure/artifact-signing/quickstart and https://learn.microsoft.com/en-us/answers/questions/5915697/ [confirmed]
- SignPath Foundation terms: https://signpath.org/terms [confirmed]
- Certum Open Source certificate: https://shop.certum.eu/open-source-code-signing-code.html [likely, price unclear]
- Apple Developer Program: https://developer.apple.com/programs/whats-included/ [confirmed]
