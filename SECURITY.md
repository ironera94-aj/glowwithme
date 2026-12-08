# GlowWithMe — security review and mobile checklist

Reviewed: source, git history (6 commits), config, CI workflow and lockfile of `antigravity_src`.
Not possible offline: `npm audit` (run it yourself: `npm audit`), and testing on real iOS/Android devices.

## What was already good
- No secrets, API keys or tokens in the code or in any commit; `.git/config` has no embedded credentials.
- No `dangerouslySetInnerHTML`, `eval`, `innerHTML` or external API calls. React escapes all user text.
- Lockfile pulls only from `registry.npmjs.org` and every entry has an integrity hash; no git/file dependencies.
- Motion-sensor permission is requested correctly and the listener is removed; notification text is generic.
- Data stays on the device; the only third-party request is Google Fonts.

## Findings and what was changed
| # | Finding | Risk | Status |
|---|---|---|---|
| 1 | "Login" is only a `lunaflow_logged_in` flag. Anyone holding the phone sees all health data. | High on a shared/lost phone | **Fixed (partly):** optional PIN App Lock (salted PBKDF2, lockout, auto-lock after 30 s in background). It is a screen lock, not encryption. |
| 2 | Everything is plaintext in `localStorage`. On GitHub Pages every project under the same username shares one origin, so another site you publish there could read this data. | Medium | **Open:** use a custom domain or move to native storage on mobile (see checklist). |
| 3 | Stored data was trusted. A corrupted or tampered value crashed the app to a white screen (reproduced). | Medium | **Fixed:** every key is validated and size-limited on read and write (`src/utils/sanitize.js`). |
| 4 | No Content-Security-Policy. | Medium | **Fixed:** strict CSP added to the production build (`csp.js`); `public/_headers` added for hosts that support headers. GitHub Pages cannot set headers, so clickjacking protection (`frame-ancestors`) needs a different host. |
| 5 | "Reset Local Data" overwrote values with defaults instead of deleting them (12 keys stayed). | Medium (privacy) | **Fixed:** all `lunaflow_` keys, including the PIN, are removed. |
| 6 | No input limits: step/water goals, name, age/height/weight and meal text could hold huge values. | Low–Medium | **Fixed:** clamped and length-limited. |
| 7 | Video upload accepted any `video/*` file of any size. | Low | **Fixed:** MP4/WebM only, max 300 MB. |
| 8 | Dev server `/data` path check let `../data-secrets/…` through (prefix bug). Dev only. | Low | **Fixed** (`devData.js`). Never run `vite --host` on untrusted Wi-Fi. |
| 9 | CI gave the build job `pages: write` and `id-token: write`; credentials persisted in checkout. | Low | **Fixed:** per-job least privilege, `persist-credentials: false`, report-only `npm audit`, Dependabot added. |
| 10 | Google Fonts sends each user's IP and user agent to Google. | Low–Medium for a health app | **Open:** self-host the fonts before release (`npm i @fontsource/inter @fontsource/playfair-display`). |
| 11 | GitHub Actions are pinned by tag (`@v4`), not by commit SHA. | Low | **Open:** pin to SHAs (Dependabot can keep them updated). |

## Before you build the mobile app
**Data at rest**
- `localStorage` is not encrypted. For health data use native secure storage: keep an encryption key in iOS Keychain / Android Keystore and store the data encrypted (or use SQLCipher).
- Replace the PIN gate with biometric unlock (Face ID / fingerprint) backed by the Keystore/Keychain.
- Android: set `android:allowBackup="false"` (and data-extraction rules). iOS: exclude the data from iCloud backup, or make sure it is encrypted.

**WebView / network**
- Release builds: no cleartext traffic (`usesCleartextTraffic=false`, keep iOS ATS on), no live-reload `server.url`, WebView debugging off, `allowFileAccess` off, navigation limited to the app origin.
- Keep the CSP. Capacitor serves the app from its own origin, which `'self'` covers.

**Permissions and screens**
- Request only notifications and (if you read steps natively) activity recognition. No location, camera, microphone or contacts.
- Hide screen contents in the app switcher (Android `FLAG_SECURE`, iOS snapshot cover) — period, symptom and weight data would otherwise show in recents.
- Keep reminder text generic on the lock screen (it already is).

**Release and legal**
- Signing keystore and passwords stay out of the repo; use Play App Signing; enable R8/ProGuard.
- Privacy policy URL, Google Play Data Safety form and App Store privacy labels (health & fitness data). In India the DPDP Act 2023 applies to personal data (notice, consent, deletion) and has rules for users under 18 — get this checked by a professional. Keep the "not medical advice" wording.
- Run `npm audit`, keep `npm ci`, review every native plugin you add, and test the finished app against the OWASP MASVS (Level 1) checklist on real devices.
