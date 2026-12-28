# Release Mobile — App Store & Play Store Deployment

**When to run:** Shipping a new production build of Lumi Mobile to the Apple App Store and/or Google Play.
**Pre-reqs:** Paid Apple Developer + Google Play Console accounts, an Expo (EAS) account, repo access, secrets for Supabase / Stripe / Sentry / push notifications.
**Estimated time:** First-time setup 4–8 hours (mostly waiting on Apple/Google reviews). Subsequent releases 30–60 min plus review wait.

This runbook is the canonical path from a green `main` branch to a live store listing. Lumi Mobile is an Expo SDK 59 app (see [package.json](../../package.json) and [app.config.ts](../../app.config.ts)), so we deploy via **EAS Build** (compiles native binaries in the cloud) and **EAS Submit** (uploads them to the stores).

---

## 0. One-time accounts & enrollments

| Account | URL | Cost | Notes |
|---|---|---|---|
| Apple Developer Program | developer.apple.com/programs | $99 USD / year | Required to ship to App Store. Enroll as an **Organization** if Lumi is incorporated (needs D-U-N-S number, ~1–3 week verification); otherwise **Individual**. |
| App Store Connect | appstoreconnect.apple.com | Included with Apple Dev | Where the App Store listing lives. |
| Google Play Console | play.google.com/console | $25 USD one-time | Personal or Organization. Org accounts now require D-U-N-S + identity verification. |
| Expo / EAS | expo.dev | Free tier OK to start; paid tier ($19/mo) for priority build queue + larger builds | Houses build infrastructure and credentials. |
| Apple Push Notifications | developer.apple.com | Included | Need an **APNs Auth Key** (`.p8`) for push. |
| Firebase / FCM | console.firebase.google.com | Free | Need `google-services.json` + FCM server key for Android push. |

Provisioning gotchas:
- Apple **Individual** accounts cannot list "Lumi" or any other company-sounding name as the seller — switch to Organization before the listing goes live if branding matters.
- Google Play now requires **20 internal testers running the app for 14 days** before a brand-new Personal-account app can be promoted to production. Plan for this.

---

## 1. Install tooling

```powershell
npm install -g eas-cli
eas --version            # confirm installed
eas login                # logs into your Expo account
eas whoami               # confirm
```

Apple Xcode is **not** required for cloud builds, but it's needed if you ever run `eas build --local` or want to test on a physical iOS device with custom signing. Android Studio similarly only needed for local builds.

---

## 2. Link the project to EAS

From [lumi-mobile/](../../):

```powershell
eas init                 # creates an EAS project, prints a projectId
```

Done 2026-12-28: the project is `@mouacoding/lumi-mobile`, and its ID is the default in [app.config.ts](../../app.config.ts). Set `EAS_PROJECT_ID` only to build under another Expo project.

The `preview` profile sets `SENTRY_DISABLE_AUTO_UPLOAD`, because the build fails without a Sentry login. Remove it once `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` are set on EAS.

---

## 3. Create `eas.json` (build + submit profiles)

There is no `eas.json` in the repo yet — create one at the project root. Three profiles is the standard split: `development` (with the dev client), `preview` (internal install, prod-like), `production` (store-ready).

```json
{
  "cli": { "version": ">= 16.0.0", "appVersionSource": "remote" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "channel": "development",
      "env": { "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "pk_test_..." }
    },
    "preview": {
      "distribution": "internal",
      "channel": "preview",
      "ios": { "simulator": false },
      "android": { "buildType": "apk" },
      "env": { "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "pk_test_..." }
    },
    "production": {
      "channel": "production",
      "autoIncrement": true,
      "android": { "buildType": "app-bundle" },
      "env": {
        "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "pk_live_...",
        "EXPO_PUBLIC_SENTRY_DSN": "https://...ingest.sentry.io/..."
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "you@lumi.app",
        "ascAppId": "0000000000",
        "appleTeamId": "ABCDE12345"
      },
      "android": {
        "serviceAccountKeyPath": "./google-play-service-account.json",
        "track": "internal"
      }
    }
  }
}
```

Notes:
- `appVersionSource: "remote"` + `autoIncrement: true` means EAS manages the iOS build number and Android `versionCode` — you only bump the human-facing `version` in [app.config.ts:7](../../app.config.ts#L7).
- Android **must** be `app-bundle` (`.aab`) for the Play Store. APK is fine for internal sideload only.
- `submit.production.android.track`: start with `internal`, promote to `production` once tested.
- Inline `env` values are committed; for anything secret use `eas secret:create` and reference via environment in CI.

Add `google-play-service-account.json` to [.gitignore](../../.gitignore) (see step 8).

---

## 4. Bundle identifiers — fix before first build

The repo currently uses `com.lumi.app` for both iOS bundleId and Android package ([app.config.ts:15](../../app.config.ts#L15), [app.config.ts:25](../../app.config.ts#L25)). **This must be a domain you actually control on Apple/Google's side.** If `com.lumi.app` is already taken on either store, switch to e.g. `app.lumi.mobile` or `com.<yourorg>.lumi`.

Changing the bundleId/package **after** first publish is effectively impossible — it becomes a new app. Lock this in before step 6.

---

## 5. Credentials (let EAS manage them — recommended)

EAS can generate and rotate signing credentials for you. The first build will prompt; accept the defaults unless you have a reason not to.

### iOS — what EAS generates
- **Distribution Certificate** (`.p12`) — identifies Lumi as the publisher.
- **Provisioning Profile** — ties the cert to the bundleId.
- **APNs Auth Key** (`.p8`) — for push notifications. EAS can also create + upload this to Expo's push service. Required for [features/notifications/](../../features/notifications/) to work in production.

Inspect anytime: `eas credentials -p ios`.

### Android — what EAS generates
- **Upload Keystore** (`.jks`) — signs every release uploaded to Play. **EAS stores this; losing it locks you out of the listing forever.** Back it up:

  ```powershell
  eas credentials -p android      # menu: Keystore → Download
  ```

  Store the downloaded `.jks` + key passwords in a password manager. Do **not** commit it.
- **Google Play App Signing** — when you upload your first `.aab`, Play asks you to enroll in App Signing. Accept; Google then re-signs apps for distribution with a key Google holds. Your upload keystore only authenticates uploads, not store distribution.

### Push credentials specifically
- iOS: `eas credentials -p ios` → **Push Notifications: Manage your Apple Push Notifications Key** → let EAS generate or upload existing `.p8`.
- Android: place `google-services.json` (download from Firebase Console → Project Settings → Your Apps → Android app) at the path the docs reference. Then set in `app.config.ts` under `android.googleServicesFile: "./google-services.json"` and add it to [.gitignore](../../.gitignore).

---

## 6. App Store Connect & Play Console — create the listings

You must create the app records **before** the first `eas submit`.

### App Store Connect (iOS)
1. appstoreconnect.apple.com → **Apps** → **+ → New App**.
2. Platform: iOS. Name: `Lumi`. Primary language: English (U.S.). Bundle ID: select the one registered in Apple Developer → Certificates, IDs & Profiles → Identifiers (create it there first as an explicit App ID matching `app.config.ts`).
3. SKU: any unique string, e.g. `lumi-mobile-001`.
4. Note the **App Store Connect App ID** (numeric, ~10 digits) — paste into `eas.json` → `submit.production.ios.ascAppId`.
5. Fill required listing metadata (can be drafted now, finalized later):
   - Subtitle, promotional text, description, keywords, support URL, marketing URL, privacy policy URL.
   - Category: News (primary). Secondary optional.
   - **Privacy nutrition labels** — declare data collection (Supabase email/auth, Stripe payment, Sentry crash/usage). Lying here gets the app pulled.
   - Age rating questionnaire.
   - Screenshots: required sizes 6.7" (iPhone 15 Pro Max) and 6.5" (iPhone 11 Pro Max). 12.9" iPad only if you set `supportsTablet: true` ([app.config.ts:14](../../app.config.ts#L14) currently `false`).
   - App icon: 1024×1024 PNG, no alpha.

### Play Console (Android)
1. play.google.com/console → **Create app**. App name: `Lumi`. Default language: English (United States). App or game: **App**. Free or paid: **Free** (with in-app subscriptions).
2. Accept declarations (developer program policies, US export laws).
3. Complete **App content** section:
   - Privacy policy URL.
   - App access (any login walls? Yes — provide a demo account credential for review).
   - Ads (no).
   - Content rating questionnaire.
   - Target audience and content.
   - Data safety form — declare Supabase, Stripe, Sentry, push tokens.
   - Government apps, financial features, news? **Yes — news app**, attach publisher/aggregator declaration as applicable.
4. **Main store listing**: short description (80 chars), full description (4000 chars), app icon (512×512), feature graphic (1024×500), phone screenshots (min 2, 1080×1920 recommended).
5. Create a **Google Play Service Account** for `eas submit`:
   - Google Cloud Console → IAM & Admin → Service Accounts → Create.
   - Generate a JSON key, download as `google-play-service-account.json`.
   - Play Console → Setup → API access → Link Google Cloud project → grant the service account **Admin (all permissions)** initially (tighten later: `Release apps to testing tracks` + `Release to production`).
   - Save the JSON at the path in `eas.json` (`submit.production.android.serviceAccountKeyPath`). **Add to [.gitignore](../../.gitignore).**

---

## 7. Environment variables & secrets

| Variable | Used by | Where to set |
|---|---|---|
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Client Stripe init ([app.config.ts:57](../../app.config.ts#L57)) | `eas.json` per-profile `env`. Public — safe in client. |
| `EXPO_PUBLIC_SENTRY_DSN` | Sentry init | `eas.json` per-profile `env`. Public. |
| `EAS_PROJECT_ID` | EAS metadata ([app.config.ts:59](../../app.config.ts#L59)) | EAS secret (`eas secret:create`). |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Source-map upload during build | EAS secret. |
| Supabase URL / anon key | Currently hardcoded in [lib/supabase.ts](../../lib/supabase.ts) — confirm. If env-driven, prefix `EXPO_PUBLIC_`. | EAS secret or `eas.json` `env`. |

Manage secrets:

```powershell
eas secret:list
eas secret:create --scope project --name SENTRY_AUTH_TOKEN --value <token>
eas secret:delete --scope project --name <name>
```

**Never** put `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, or `OPENAI_API_KEY` in the mobile bundle. Those live on the parent edge functions only (see [../../CLAUDE.md](../../CLAUDE.md)).

---

## 8. Update `.gitignore`

Add to [.gitignore](../../.gitignore):

```
google-services.json
google-play-service-account.json
AuthKey_*.p8
*.aab
*.ipa
```

The repo already excludes `*.jks`, `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`, `*.pem`, and all `.env*` files — keep these.

---

## 9. Pre-build sanity check

```powershell
npm run typecheck
npm run lint
npm run test:ci
npx expo-doctor
```

Specifically confirm:
- [app.config.ts](../../app.config.ts) `version` bumped (semver, e.g. `1.0.0` → `1.0.1`).
- `ios.bundleIdentifier` and `android.package` final.
- Assets exist at the paths referenced ([app.config.ts:9,22,38,47](../../app.config.ts)): `icon.png` (1024²), `adaptive-icon.png` (1024²), `notification-icon.png` (96²), `splash-icon.png` (200²+).
- `types/supabase.ts` re-copied from the web project if the schema changed (per [CLAUDE.md](../../CLAUDE.md) line 38).

---

## 10. First production build

```powershell
eas build --profile production --platform ios
eas build --profile production --platform android
# or both in parallel:
eas build --profile production --platform all
```

The first run will prompt to generate iOS + Android credentials — accept. Builds typically take 15–30 min each. You'll get a URL to download the `.ipa` / `.aab` when done; EAS also keeps them on file for `eas submit --latest`.

Tip: do a `--profile preview` build first and install on a real device (TestFlight internal or Play Internal App Sharing) before burning a production build.

---

## 11. Submit to the stores

```powershell
eas submit --profile production --platform ios --latest
eas submit --profile production --platform android --latest
```

### iOS post-submit
- Build appears in App Store Connect → **TestFlight** within ~10–30 min (Apple processing).
- Add internal testers (your Apple ID emails) — no review required, available immediately.
- Add external testers (up to 10,000) — requires a one-time **Beta App Review** (~24h).
- When ready to ship: App Store Connect → app → **Distribution** → select the build → submit for **App Review**. Review takes 24–48h typically, sometimes longer for first submissions or content-sensitive apps (news qualifies).
- Common rejection reasons for news apps: missing privacy policy detail on data sharing, account deletion not in-app (Apple **requires** in-app account deletion as of June 2022), unclear subscription auto-renew terms.

### Android post-submit
- The `track: "internal"` in `eas.json` puts the build on the **Internal testing** track. Add testers (up to 100, by email) under Play Console → Testing → Internal testing.
- Promote to **Closed → Open → Production** as confidence grows: Play Console → Testing → [track] → Promote release.
- Production rollout: choose staged rollout (start at 10–20%, monitor Crashlytics/Sentry, then ramp).
- First-app review on Play takes ~3–7 days. Subsequent updates usually 1–24h.

---

## 12. Over-the-air JS updates (EAS Update)

For JS-only changes (no native module changes), you can ship without a new store build via EAS Update. Channels in [eas.json](#3-create-easjson-build--submit-profiles) above (`production`, `preview`, `development`) are the targets.

```powershell
eas update --branch production --message "Fix digest pagination flicker"
```

Constraints:
- Native code changes (new Expo plugin, native dep upgrade, permission additions, icon/splash change) require a **new build + store submission** — OTA can't deliver these.
- Stripe and Supabase JS SDK changes are JS-only; OTA fine.
- Users get the new bundle on next cold start after launch. The Expo SDK runtime version must match between the build and the update.

---

## 13. Versioning conventions

| Field | Source | When to bump |
|---|---|---|
| `version` in [app.config.ts:7](../../app.config.ts#L7) | manual | Every store release (semver). |
| iOS `buildNumber` / Android `versionCode` | `autoIncrement: true` in `eas.json` | Automatic per build. |
| EAS Update runtime version | derived from `expo.runtimeVersion` (or SDK) | Bump when native code changes. |

The Play Store + App Store require `versionCode`/`buildNumber` to monotonically increase. `autoIncrement` handles this; never manually edit.

---

## 14. Push notifications — production gotchas

- The push tokens stored in Supabase (`features/notifications/`) come from Expo's push service. In production with a real APNs `.p8` configured via `eas credentials`, this works transparently.
- If you switch from Expo Push to direct APNs/FCM later, every existing token in the DB is invalidated. Plan a migration.
- iOS: notification entitlement is auto-added by `expo-notifications` plugin ([app.config.ts:36-42](../../app.config.ts#L36-L42)). No extra capability work needed in Apple Dev Portal.
- Android 13+: requires `POST_NOTIFICATIONS` runtime permission. `expo-notifications` handles the prompt.

---

## Verification

After submission:
- [ ] TestFlight: install on a physical iPhone, complete full onboarding → digest → Stripe checkout flow (use a Stripe test card on a `preview` build, real card on `production` build).
- [ ] Play Internal Testing: same flow on a physical Android device.
- [ ] Push: trigger a notification from the parent project's notification edge function, confirm it arrives on both devices.
- [ ] Sentry: confirm crashes / errors from the new build version appear in the Sentry project.
- [ ] App Store Connect → App Analytics shows install events within 24h of public release.
- [ ] Play Console → Statistics shows install events within 24h.

---

## Rollback

### EAS Update (JS-only regression)
```powershell
eas update:list --branch production
eas update:republish --branch production --group <previous-update-group-id>
```
Users get the rolled-back bundle on next cold start.

### iOS native rollback
- App Store: **cannot** roll back a released version. Two options:
  1. Resubmit the previous version with a higher build number (fast — bypasses review queue if no metadata changed via expedited review for critical bugs).
  2. Remove the app from sale temporarily (App Store Connect → Pricing and Availability) while fixing forward.
- TestFlight: previous builds remain installable for 90 days — testers can manually downgrade.

### Android native rollback
- Play Console → Production → Releases overview → **Halt rollout** (only works for staged rollouts that aren't 100%).
- For 100% rollouts: upload a new `.aab` with a higher `versionCode` containing the rolled-back code. Use staged rollout to limit blast radius.
- Internal/Closed testing: simply create a new release on the lower track.

---

## References

- Expo EAS docs: docs.expo.dev/eas (build, submit, update, credentials).
- App Store Review Guidelines: developer.apple.com/app-store/review/guidelines.
- Play Console policies: support.google.com/googleplay/android-developer/topic/9858052.
- Parent-project release notes: [../../../docs/PRD.md](../../../docs/PRD.md).
- Related runbooks (stubs): `rollback-mobile.md`, `rotate-supabase-keys.md`, `rotate-stripe-keys.md`, `rotate-sentry-token.md`.
