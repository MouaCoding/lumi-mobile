# Lumi Mobile — Architecture

This document explains how the mobile client is structured. Rules live in [CLAUDE.md](../CLAUDE.md); this is the "why and where."

Companion documents:
- [docs/FEATURES.md](FEATURES.md) — implemented feature inventory
- [docs/DIGEST_CONTENT_PHILOSOPHY.md](DIGEST_CONTENT_PHILOSOPHY.md) — content/voice rules
- [docs/RFCs/](RFCs/) — RFC plans
- [docs/adr/](adr/) — first-class architectural decisions

---

## 1. High level

Lumi Mobile is an Expo / React Native client (no separate native modules beyond Expo's). It consumes:

- **Supabase** (`artjvjteengcypxngkgw`) — Postgres + Auth + RLS + Edge Functions, shared with the parent web app at `../`.
- **RevenueCat** — native IAP, the only mobile purchase path (App Store / Play require native IAP for digital subscriptions; see [RFC-012](RFCs/RFC-012-In-App-Purchases.md)). Stripe was removed from mobile 2026-07 — the web app's Stripe checkout is a separate billing surface that writes to the same `entitlements` table.
- **AI** — OpenAI API, mediated by Supabase edge functions (no direct LLM keys in the client). Migration tracked in [RFCs/RFC-011-OpenAI-Migration.md](RFCs/RFC-011-OpenAI-Migration.md).

There is **no server in this repo**. All business logic that isn't a screen lives in edge functions inside the parent web project.

---

## 2. Route tree (`app/`)

`expo-router` v59 builds the route tree from file paths.

```
app/
├── _layout.tsx                 # Root: GestureHandler → SafeArea → Query → Notification/Push/RevenueCat providers + AuthGate
├── +not-found.tsx
├── (auth)/
│   ├── _layout.tsx
│   ├── welcome.tsx             # Hero + Get started / Sign in CTAs
│   ├── sign-up.tsx
│   ├── sign-in.tsx
│   ├── verify-code.tsx         # Code from an authenticator app, after the password
│   └── new-password.tsx        # After the link in a reset email
├── (onboarding)/               # 3-step flow; inaccessible after onboarding_completed=true
│   ├── _layout.tsx
│   ├── topics.tsx              # Step 1 — category multi-select
│   ├── tone.tsx                # Step 2 — AI tone selection
│   └── schedule.tsx            # Step 3 — daily/weekly + delivery time + channels; completes onboarding
├── (tabs)/
│   ├── _layout.tsx             # 5-tab bar
│   ├── index.tsx               # Feed: digest summary + story list + inline AI chat toggle
│   ├── chat.tsx                # Dedicated streaming chat
│   ├── archive.tsx             # Past daily + weekly digests sorted by date
│   ├── library.tsx             # Bookmarked stories
│   └── settings.tsx            # Profile, subscription, preferences, channels, sign-out
├── notifications/
│   └── index.tsx               # Notification center entry
├── settings/                   # Sub-screens reachable from Settings tab
│   ├── two-step.tsx            # Two-step verification
│   └── notifications.tsx       # (topics/tone/schedule are edited inline in (tabs)/settings.tsx —
│                                #  the standalone sub-screens were removed 2026-07, see SITEMAP.md)
└── story/[id].tsx              # Story detail: summary, why-it-matters, reactions, citations
```

**Adding a new top-level route group requires updating `<AuthGate>` segment checks in [app/_layout.tsx](../app/_layout.tsx).**

---

## 3. Provider tree

`app/_layout.tsx` wraps the app in:

1. `GestureHandlerRootView`
2. `SafeAreaProvider`
3. `QueryClientProvider` (from [lib/query-client.ts](../lib/query-client.ts))
4. `NotificationProvider` + `PushProvider` (from [features/notifications/providers/](../features/notifications/providers/))
5. `RevenueCatProvider` (from [features/billing/providers/](../features/billing/providers/)) — configures RevenueCat for the signed-in user; no-ops in Expo Go / when native module isn't installed
6. `<AuthGate>` — wraps the route tree, watches `useSegments()`, redirects on every segment change

---

## 4. Auth flow

1. `lib/supabase.ts` constructs the Supabase client with `SecureStoreAdapter`.
2. `hooks/useAuth.ts` calls `supabase.auth.getSession()` + subscribes to `onAuthStateChange`. On every event it hydrates Zustand (`lib/store.ts`) with `userId`, `onboardingCompleted`, premium status (via `check-subscription` edge function).
3. `<AuthGate>` reads Zustand and decides redirect:
   - Not authenticated → `/(auth)/welcome`
   - Password right, code still missing → `/(auth)/verify-code`
   - Came in with a password reset link → `/(auth)/new-password`
   - Authenticated, onboarding incomplete → the first unfinished step (`resumeRoute(onboarding_step)`)
   - Authenticated & onboarded but stuck in `(auth)` / `(onboarding)` → `/(tabs)/`

The `onAuthStateChange` callback must stay synchronous: Supabase holds its auth lock while it runs and every query needs that lock, so awaiting one inside it can deadlock. Routing waits only for the profile and preferences; bookmarks, reactions, subscription and credits load afterwards.

If the profile can't be loaded, `lib/onboardingCache.ts` says whether this device has seen the user finish onboarding, so an offline start doesn't send them through it again. If preferences can't be loaded, `arePreferencesLoaded` stays false and the next save fetches them first.

### Google, Facebook and Apple

`lib/auth/oauth.ts` opens the provider's page and trades the code it gets back for a session. It does this with a second Supabase client that uses PKCE, then hands the session to the main one. The main client can't use PKCE itself: password reset links would stop working five minutes after they were asked for. iPhones use Apple's own sheet instead (`lib/auth/appleAuth.ts`).

### Two-step verification

`useAuth` asks Supabase whether the session still needs a code before it sets `userId` or loads anything, so every screen and query waits. A renewed token goes through the same check. The database rule that goes with it is a set-up step in [sign-in-providers.md](runbooks/sign-in-providers.md).

### Forgotten passwords

The email's link opens `lumi://new-password` with a session in it. `lib/auth/passwordReset.ts` signs in with that and sets `isChoosingPassword`, which makes AuthGate show the screen for a new password. Someone with two-step verification enters their code first, because Supabase asks for it before it changes a password. The app remembers a hash of the last link: Android hands over the same one again when it restarts the app. The set-up is in [sign-in-providers.md](runbooks/sign-in-providers.md).

### Signing out

Use `signOut` from `lib/auth/signOut.ts`. It removes the user's push tokens first, because the backend only does that for someone who is signed in. Cached data goes when the next person signs in.

### Onboarding

Each step is saved in the background (`features/onboarding/lib/onboardingProgress.ts`), so leaving part-way resumes at the same step. The last step completes onboarding and opens the feed, which generates the first digest while today's stories are already readable.

### Session persistence — `SecureStoreAdapter`

`expo-secure-store` caps values at ~2 KB on Android, and Supabase JWT refresh tokens exceed that. `lib/supabase.ts` defines:

- `{key}_chunks` — count of chunks
- `{key}_chunk_0..N` — payload chunks (max `CHUNK_SIZE = 1900`)

All three methods (`getItem` / `setItem` / `removeItem`) must stay in sync — changing the chunk size or naming convention will silently corrupt existing user sessions.

---

## 5. State management

| Layer | Holder | Persisted? | Source of truth |
|-------|--------|------------|-----------------|
| Auth session | Supabase JS → SecureStore | yes, via `SecureStoreAdapter` | Supabase |
| Global app state | Zustand `lib/store.ts` | **no** | Re-derived from Supabase on cold start via `useAuth` |
| Feature-local state | e.g. `features/notifications/stores/notificationStore.ts` | varies | Self-managed |
| Today's bite | `features/digest/stores/lumiBiteStore.ts` | yes, AsyncStorage (user, day it was opened or closed, when its story came out) | This device |
| Chat state | `features/chat/stores/chatStore.ts` | yes, AsyncStorage (last 50 messages; cleared on sign-out) | This device |
| Server data | TanStack Query | RAM cache only | Supabase |

**Why no Zustand persistence?** Avoids stale auth state on app open. Cold start delegates rehydration to `useAuth`. Trade-off: a brief un-authed flash is possible if Supabase init is slow — masked by `AppSplashScreen`.

### Messages

`showAlert(tone, …)` in [lib/dialog.ts](../lib/dialog.ts) puts a message in a small store and `LumiDialogHost`, mounted once in `app/_layout.tsx`, draws it. Without buttons it appears under the header: `success` and `info` close after 5 seconds, `warning` and `danger` stay until closed. With buttons it's a dialog, and Escape or the back button counts as cancel. Don't call it while another `Modal` is open: iOS shows one at a time, so close that one first.

### Motion

Use the pieces in [components/Motion.tsx](../components/Motion.tsx). Reanimated skips them when the device asks for less motion, and `LumiAnimation` shows a still. Wrap anything that comes and goes above other content in `Unfold`, so the rest slides instead of jumping. Two traps:

- NativeWind ignores `className` on `Animated.View`. Put the classes on a plain `View` inside it, as `Appear` does.
- Don't use `withInitialValues` on an entering animation. On the web, Reanimated pins the view with `position: absolute` when the animation ends, and what follows slides under it. `e2e/digest.spec.ts` checks for this.

---

## 6. Server data flow

```
mobile app (React Query)
    │
    │ supabase-js (anon key + user JWT)
    ▼
Supabase Postgres (RLS-filtered)
    │
    │ also reachable via:
    ▼
edge functions (Deno) — generate-digest, chat, check-subscription, create-checkout, customer-portal, notification-ai, delete-account
    │
    ▼
external: OpenAI API, Stripe, RSS feeds
```

- All queries go through hooks in `hooks/` (and `features/<name>/hooks/`).
- Query key convention: `['entity', ...params]`.
- Default `staleTime: 5min`, `refetchOnWindowFocus: false`.
- Mutations update Zustand optimistically, then call the mutation, then invalidate query keys on success.

### Making a digest

`generate-digest` only writes about articles fetched in the last day (a week for weekly digests), and fetches none itself. `useGenerateDigest` therefore calls `ingest` first for sources that are over an hour old, asks for one digest per topic, then reloads the feed. Digests and stories belong to a topic, not to a user, and stay when an account is deleted. `lib/feedWindow.ts` decides how old they may be in the feed. Topics without an active source are skipped, because the backend charges a credit for them too. A `pg_cron` job also calls `ingest` every hour: see [news-refresh.md](runbooks/news-refresh.md).

---

## 7. AI chat streaming

[features/chat/lib/stream-chat.ts](../features/chat/lib/stream-chat.ts) handles SSE from edge functions. Phones use `expo/fetch`, because React Native's own `fetch` can't stream a response:

1. `fetch` with `Authorization: Bearer <session?.access_token ?? anonKey>`.
2. `resp.body.getReader()` to consume chunks; fall back to `resp.text()` if body is unavailable (older Android).
3. Caller appends each chunk to its UI state (used by both `components/DigestAIChat.tsx` on the feed and `app/(tabs)/chat.tsx`).

**Failure modes:** network drop mid-stream → reader rejects → component shows a recoverable error. Token rotation mid-stream → request fails with 401 → retry once via fresh `getSession()`.

---

## 8. Digest config parsing

[lib/digest-config-types.ts](../lib/digest-config-types.ts) mirrors the web app's types verbatim:

- `parseDigestConfigFromMessage(text)` extracts a `DigestConfig` from AI responses wrapped in ` ```digest_config ``` ` fences.
- `validateDigestConfig(config)` returns an array of error strings.

**This is a pure module** — no React, no Supabase imports. Tests should be straightforward to add (currently uncovered — see `docs/RFCs/RFC-009-Unit-Test-Suite.md`).

---

## 9. User preferences normalization

[lib/userPreferences.ts](../lib/userPreferences.ts) handles writes to `user_preferences`:

- `normalizeTopics()` maps aliases (`tech` → `technology`) and filters against the 9 valid category slugs.
- `normalizeChannels()` maps `app` → `in_app`.
- `persistUserPreferences()` is the single write entry point — every settings/onboarding screen funnels through it.

---

## 10. Billing (RevenueCat native IAP)

RevenueCat is the only mobile purchase path — Stripe PaymentSheet was removed from mobile in 2026-07 (App Store / Play require native IAP for digital subscriptions; see [PAYMENT_ENTITLEMENT.md §4](PAYMENT_ENTITLEMENT.md), [RFC-012](RFCs/RFC-012-In-App-Purchases.md)).

[features/billing/hooks/useSubscription.ts](../features/billing/hooks/useSubscription.ts) calls [features/billing/lib/revenuecat.ts](../features/billing/lib/revenuecat.ts), which wraps `react-native-purchases`:

- `purchase()` — fetches offerings, presents the store's native purchase sheet, reflects the RevenueCat-validated entitlement locally.
- `restore()` — App Store "Restore Purchases" requirement.
- `manageSubscription()` — deep-links to the OS subscription-management screen; there is no in-app billing portal on mobile.

The RevenueCat keys flow via `app.config.ts → extra.revenueCatIosKey/revenueCatAndroidKey ← EXPO_PUBLIC_RC_IOS_KEY/EXPO_PUBLIC_RC_ANDROID_KEY`. Never hard-coded in source. The native module no-ops in Expo Go and is stubbed out of non-EAS builds in `metro.config.js`.

Webhook handling (real-time entitlement sync) is `revenuecat-webhook` in the parent web project; `entitlements.provider` distinguishes RevenueCat (mobile) from Stripe (web, still delivered by RFC-007 — see `docs/RFCs/RFC-007-Stripe-Webhook.md`) rows in the shared table.

---

## 11. Notifications

`features/notifications/` is a self-contained module:

- `services/notificationService.ts`, `services/pushService.ts` — APNs/FCM via `expo-notifications`
- `providers/NotificationProvider.tsx`, `providers/PushProvider.tsx` — wired into the root layout
- `hooks/*` — TanStack Query reads + permission state
- `screens/NotificationCenter.tsx`, `screens/NotificationSettings.tsx`
- `stores/notificationStore.ts` — Zustand-backed local UI state
- `utils/quietHours.ts`, `utils/deepLinking.ts`, `utils/analytics.ts`

This is the only module with tests today (4 files in `features/notifications/__tests__/`).

---

## 12. Shared with the web app

| Concern | How it's shared | Risk |
|---------|----------------|------|
| Supabase project | Same project ID (`artjvjteengcypxngkgw`) | Schema migrations must run for both clients |
| RLS policies | Same policies; mobile uses anon + user JWT | Bypassing RLS would break parity |
| DB types | `types/supabase.ts` is a **manual copy** of `../src/integrations/supabase/types.ts` | Drift is silent — establish a re-copy step in the migration runbook |
| Edge functions | `chat`, `notification-ai`, `generate-digest`, `check-subscription`, `create-checkout`, `customer-portal`, `delete-account` | Mobile sends `Authorization: Bearer <session>` (RFC-006) |
| Design tokens | `tailwind.config.js` hex values map to the web app's HSL tokens in `../src/index.css` | Tokens are duplicated; drift requires manual sync |

---

## 13. Build & deploy

- **Local dev:** `npm start` (Expo Dev Tools), `npm run ios` / `android` / `web`.
- **Native build:** EAS Build (`eas build --profile preview|production`).
- **Submission:** EAS Submit → App Store Connect / Google Play.
- **Web build:** Metro static output (`output: "static"` in `app.config.ts:31`); not the production web app — that lives in `../`.
- **Sentry:** source maps uploaded as a post-build EAS hook (RFC-008).

---

## 14. Things that aren't documented yet

- Push token registration → `device_tokens` table contract (README references it as a TODO).
- OAuth (Apple, Google) via `expo-auth-session` — RFC-002.
- LargeSecureStore migration path if SecureStore chunking becomes a maintenance burden.

These are the right places to write a follow-up ADR before implementing.
