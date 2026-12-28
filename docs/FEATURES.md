# Lumi Mobile — Feature Specification

**Version:** 1.0  
**Date:** 2026-05-18  
**Status:** Living document — update as features ship

---

## Product Overview

Lumi Mobile is the Expo / React Native companion to the Lumi AI-powered personalized news digest. It connects to the same Supabase backend, RLS policies, and edge functions as the web app. Users select interest topics, configure a tone and schedule, and receive AI-synthesized news digests delivered via in-app feed, push notifications, or email. A premium tier unlocks unlimited topics, custom tones, and deeper synthesis. The mobile app is built with Expo 54 + React Native 0.76, expo-router 4, NativeWind 4, TanStack Query 5, and Zustand.

**Current Build State:** ~75–80% feature complete. Core flows (auth, onboarding, feed, chat, story detail, archive, settings, billing) are operational. Remaining work centers on build blockers, social auth, pagination, persistence, security hardening, and observability.

---

## Feature Summary

| Priority    | Count | Notes |
|-------------|-------|-------|
| Must Have   | 18    | 12 implemented · 6 remaining |
| Should Have | 22    | 16 implemented · 6 remaining |
| Could Have  | 14    | 8 implemented · 6 remaining |
| Won't Have  | 4     | Out of scope for this release |
| **Total**   | **58** | **36 implemented · 16 remaining** |

| Category                        | Total | Remaining |
|---------------------------------|-------|-----------|
| App Infrastructure & Build      | 5     | 3         |
| Authentication & Security       | 7     | 3         |
| Onboarding                      | 8     | 0         |
| Content Feed & Discovery        | 9     | 1         |
| Story Detail                    | 7     | 1         |
| AI Chat                         | 5     | 1         |
| Digest Archive & Library        | 6     | 2         |
| Push Notifications              | 7     | 0         |
| Subscription & Billing          | 5     | 1         |
| Settings & Preferences          | 6     | 0         |
| Quality & Testing               | 4     | 4         |
| Performance & Reliability       | 5     | 4         |

---

## Category 1 — App Infrastructure & Build

### F001 — Expo App Configuration
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Expo app metadata, bundle ID, orientations, and plugin list defined in `app.json`.

**Acceptance Criteria:**
- `app.json` contains valid `expo` block with `name`, `slug`, `version`, `scheme`
- iOS and Android bundle identifiers configured
- Orientation locked to portrait
- Required plugins: `expo-router`, `expo-secure-store`, `expo-notifications`, `@stripe/stripe-react-native`

---

### F002 — Image & Splash Assets
**Priority:** Must Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

`app.json` references `./assets/icon.png`, `./assets/adaptive-icon.png`, `./assets/splash-icon.png`, and `./assets/notification-icon.png`. The `assets/` directory does not exist. iOS/Android builds will fail.

**Acceptance Criteria:**
- `assets/` directory created with all referenced image files at correct dimensions
- iOS icon: 1024×1024 PNG, no alpha channel
- Android adaptive icon: 1024×1024 foreground + background
- Splash icon: 200×200 PNG minimum
- Notification icon: 96×96 white-on-transparent PNG

**Technical Constraints:**
- Must match Lumi brand colors (`#0f3438` teal, `#c47c3a` copper)
- Expo build pipeline validates asset dimensions — use exact sizes

---

### F003 — Stripe Publishable Key
**Priority:** Must Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

`app/_layout.tsx` line 20-21 contains a placeholder `pk_test_51Qxxx…`. Payment flow cannot be tested or used until replaced.

**Acceptance Criteria:**
- Real Stripe publishable key injected via environment variable or `app.config.ts`
- Key loaded from `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` env var (not hardcoded)
- Stripe provider initializes without error on cold start

**Technical Constraints:**
- Use `app.config.ts` (dynamic config) to inject from `.env` via `process.env`
- Test key for development, live key for production EAS build profile

---

### F004 — EAS Build Configuration
**Priority:** Should Have | **Status:** Implemented (partial) | **Complexity:** Low

EAS build profiles for development, preview, and production defined in `eas.json`.

**Acceptance Criteria:**
- `eas.json` contains `development`, `preview`, and `production` profiles
- Production profile submits to App Store and Google Play

---

### F005 — Metro & TypeScript Configuration
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Metro bundler configured for NativeWind, path aliases (`@/*`), and SVG support. TypeScript strict mode enabled.

---

## Category 2 — Authentication & Security

### F006 — Email/Password Authentication
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

Full email/password sign-up and sign-in via Supabase Auth with secure token storage.

**Acceptance Criteria:**
- Sign-up: validates email format, password min 8 chars; sends confirmation email
- Sign-in: authenticates via Supabase; redirects to onboarding or feed
- Forgot password: inline reset flow on sign-in screen
- JWT stored via `SecureStoreAdapter` with chunking for Android

---

### F007 — OAuth Social Authentication (Google)
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Users can sign up/in with Google account via `expo-auth-session` + Supabase OAuth.

**Acceptance Criteria:**
- "Continue with Google" button on welcome screen
- Opens in-app browser (not native app switch) via `expo-auth-session`
- Supabase `signInWithOAuth({ provider: 'google' })` handles token exchange
- On success: existing users go to feed; new users enter onboarding
- Error states handled (user cancels, network error)

**Technical Considerations:**
- Requires Google OAuth credentials in Supabase dashboard
- Requires `scheme` in `app.json` for deep-link callback
- Android requires SHA-1 fingerprint registration in Google Console

---

### F008 — OAuth Social Authentication (Apple)
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Users on iOS can sign in with Apple ID via `expo-apple-authentication`.

**Acceptance Criteria:**
- "Sign in with Apple" button visible on iOS only
- Uses `expo-apple-authentication` native module (not web flow)
- Supabase `signInWithIdToken({ provider: 'apple' })` handles token
- Name captured from Apple on first sign-in (Apple only shares it once)
- Requires Apple Developer team ID and service ID configured

**Technical Constraints:**
- Apple requires "Sign in with Apple" if any other social login is offered on iOS (App Store rule)
- Must be shown above other social options per Apple HIG

---

### F009 — Auth Gate & Route Protection
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

`<AuthGate>` in `app/_layout.tsx` redirects based on auth and onboarding state. Prevents accessing tabs without authentication.

---

### F010 — Supabase Session Persistence
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

`SecureStoreAdapter` chunks tokens >1900 chars across multiple SecureStore keys to work around Android's ~2KB limit.

---

### F011 — Edge Function JWT Validation
**Priority:** Must Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Edge functions (`chat`, `notification-ai`, `generate-digest`) accept unauthenticated requests. Any caller can trigger AI generation and consume credits.

**Acceptance Criteria:**
- Every mobile-facing edge function validates `Authorization: Bearer <token>` header
- Uses `supabase.auth.getUser(token)` to verify token
- Returns 401 on missing or invalid token
- CORS preflight (`OPTIONS`) bypasses JWT check (no credentials in preflight)

**Technical Considerations:**
- Shared `validateAuth()` helper function in `_shared/auth.ts` under `supabase/functions/`
- Functions affected: `chat`, `notification-ai`, `generate-digest`, `ingest`

---

### F012 — Input Validation on Edge Functions
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

Edge functions trust request bodies without schema validation. Malformed input causes cryptic runtime errors.

**Acceptance Criteria:**
- Zod schemas define request body shapes for all edge functions
- Invalid input returns 400 with descriptive error message
- `generate-digest`: validates `category_slug` against enum values
- `chat`: validates `messages` array shape

---

## Category 3 — Onboarding

### F013 — Topic Selection (Step 1)
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

9-category multi-select with free-tier limit (1 topic) enforced by `TopicSelector`.

### F014 — Tone Selection (Step 2)
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

5 tone options (neutral, casual free; professional, witty, empathetic premium).

### F015 — Digest Schedule (Step 3)
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

Daily/weekly toggles, 7 preset + custom delivery times, 3 delivery channels (push, email, in-app). Persisted to `user_preferences`.

### F016 — AI-Guided Setup
**Priority:** Should Have | **Status:** Moved to chat (2026-12) | **Complexity:** High

No longer an onboarding step: it asked for delivery channels a second time and overwrote the answer from Step 3. Telling Lumi in either chat what to follow, in what tone and when now updates the saved preferences (F040).

### F017 — First Digest
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

Step 3 completes onboarding via the `complete_onboarding` RPC and opens the feed straight away. The feed generates the first digest in the background, without notifying the topic's other subscribers.

### F018 — Onboarding Progress Guard
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Back gesture disabled during onboarding. Completed users cannot re-enter onboarding flow.

### F019 — Post-Onboarding Preference Editing
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

Topics, tone, and schedule are edited inline in the settings hub (`app/(tabs)/settings.tsx`); only notifications has its own deep-linked screen (`app/settings/notifications.tsx`). (The standalone `app/settings/topics.tsx`/`tone.tsx`/`schedule.tsx` screens were removed 2026-07 — they duplicated the hub's inline editors and had drifted.)

### F020 — Onboarding Persistence / Recovery
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

`onboarding_step` on `profiles` counts finished steps and is saved after each one. AuthGate resumes partially-completed users at the first unfinished step.

---

## Category 4 — Content Feed & Discovery

### F021 — Personalized Digest Feed
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

Home tab (`app/(tabs)/index.tsx`): time-of-day greeting, category filter pills, digest summary, featured story, story list with up to 6 main stories, emerging signals, cross-topic insights, actionable takeaways.

### F021a — Lumi's Bite
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

Lumi flies in at the top of the feed with one story: the best-ranked unread story from a topic the user follows (F022), introduced in their chosen tone. One a day; opening or closing it hides it until tomorrow or until a newer digest brings a new story. It isn't repeated in the list below.

### F022 — Story Ranking Algorithm
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

`useRankedStories()`: weighted score = Interest(0.35) + Importance(0.45) + Novelty(0.10) + DiversityBoost(0.10) × ConfidenceMultiplier. Deduplicated against past 48h views.

### F023 — Content Fatigue Detection & Rebalancing
**Priority:** Should Have | **Status:** Implemented | **Complexity:** High

Tracks conflict-heavy categories (politics, geopolitics, public_safety, crime). At fatigue ≥0.4 injects constructive stories; ≥0.6 caps conflict to 30%; ≥0.8 suppresses conflict entirely.

### F024 — Global Importance Override
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

High-importance stories (score > 0.85) from any category are injected regardless of user topic selection.

### F025 — Category Filter Pills
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Horizontal scrollable `CategoryPill` chips to filter feed by topic.

### F026 — Pull-to-Refresh
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

`RefreshControl` on the feed has the backend fetch new articles, then reloads stories and digests.

### F027 — Story Deduplication
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`useRecentlyViewedStoryIds()` filters stories viewed in past 48h from feed via `user_interactions` table.

### F028 — Feed Infinite Scroll / Pagination
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Feed is currently limited to 20 stories (`limit(20)` hardcoded). As content grows, users cannot load older stories.

**Acceptance Criteria:**
- Feed loads next page when user scrolls within 5 stories of the end
- Uses TanStack Query `useInfiniteQuery` with cursor-based pagination
- Loading indicator shown at bottom during page fetch
- Empty state when no more stories available
- Pull-to-refresh resets to page 1

**Technical Considerations:**
- Cursor: `published_at` + `id` for stable ordering
- Page size: 15 stories
- Ranking algorithm must be applied per-page and re-merged

### F029 — Interest Score Sync
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`useInterestScores()` fetches affinity from `user_interest_scores`, seeds missing topics with 0.5, syncs to Zustand.

---

## Category 5 — Story Detail

### F030 — Story Detail Screen
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

Full story detail: title, category, read time, confidence badge, summary, why-it-matters, summary blocks, citations.

### F031 — Reactions
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

Four reactions (Hot, Insightful, Surprising, Old news), each with its own Lumi animation. Persisted to `reactions` table via `useAddReaction`.

### F032 — Bookmark Toggle
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Optimistic bookmark toggle in Zustand, persisted to `bookmarks` table.

### F033 — Native Share
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

Native share sheet via `Share.share()` with story title and summary.

### F034 — Interaction Tracking (View / Scroll / Share)
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`useTrackInteraction()` tracks view, deep_scroll, bookmark, reaction, share, skip events via `track-interaction` edge function. View duration fires after >60s as `deep_scroll`.

### F035 — Opposing Views & Synthesis Blocks
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

`summary_blocks` with `block_type` of `opposing_views` or `synthesis` rendered in story detail.

### F036 — External Source Link
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

No button to open the original article URL. Users cannot navigate to the source.

**Acceptance Criteria:**
- "Read original" button in story detail header or citation list
- Opens URL in in-app browser via `expo-web-browser` (`WebBrowser.openBrowserAsync`)
- Falls back to `Linking.openURL` if web browser unavailable
- Source domain and favicon shown next to the link (already available in citations)

**Technical Considerations:**
- `expo-web-browser` is not in current `package.json` — needs adding
- Primary URL: first citation's `source_url`, or `story.source_url` if exists

---

## Category 6 — AI Chat

### F037 — Inline Digest AI Chat (Feed)
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

`DigestAIChat.tsx` expandable component on feed. Streams from `chat` edge function, parses `digest_config` fences from AI response.

### F038 — Dedicated Chat Screen
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`app/(tabs)/chat.tsx`: full-screen message history, streaming responses, keyboard-aware layout.

### F039 — Chat Message Persistence
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Chat messages reset when user navigates away from the chat tab.

**Acceptance Criteria:**
- Chat message history persists across tab navigation (within same session)
- Optional: persists across app restarts via AsyncStorage or MMKV
- Maximum 50 messages stored locally (older messages pruned)
- Clearing history is available via long-press or settings menu

**Technical Considerations:**
- AsyncStorage (`@react-native-async-storage/async-storage`) or `expo-secure-store` for persistence
- Message model: `{ id, role, content, timestamp }`
- Zustand slice or separate store for chat state

### F040 — Digest Config Extraction from Chat
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`parseDigestConfigFromMessage()` extracts `DigestConfig` from ` ```digest_config ``` ` AI response fences and applies preferences.

### F041 — Chat Error Handling
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Red error banner shown on stream failure. Retrying shows new response.

---

## Category 7 — Digest Archive & Library

### F042 — Digest Archive
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`app/(tabs)/archive.tsx` lists daily + weekly digests sorted by date. `DigestRow` shows category icon, type badge, date, title, summary.

### F043 — Archive Pagination
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

Archive hardcoded to `limit(10)`. Users with more than 10 digests cannot see older history.

**Acceptance Criteria:**
- "Load more" button or infinite scroll at bottom of archive list
- Fetches next 10 digests with cursor pagination
- Loading state shown during fetch
- Empty state when no more digests available

### F044 — Bookmarks Library
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

`app/(tabs)/library.tsx` shows bookmarked stories via `useBookmarks(userId)`. `StoryCard` compact variant.

### F045 — Library Pagination
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

Library hardcoded to no explicit limit. Large bookmark collections may cause performance issues.

**Acceptance Criteria:**
- Library loads 20 bookmarks per page
- Infinite scroll loads next page
- Total bookmark count shown in header

### F046 — Digest Detail View
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Tapping a digest in the archive currently links back to the feed. A dedicated digest detail screen would show the full digest with its associated stories.

**Acceptance Criteria:**
- `app/digest/[id].tsx` route renders full digest detail
- Shows digest title, summary, category, date
- Lists all `digest_stories` ordered by `display_order`
- Each story card navigates to story detail

---

## Category 8 — Push Notifications

### F047 — Push Notification Provider
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

`NotificationProvider` and `PushProvider` wrap the app. Realtime subscription via Supabase, unread count synced to app badge.

### F048 — Device Token Registration
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

`registerForPushNotifications()` called in `useAuth` after sign-in. Token stored via `registerDeviceToken()`.

### F049 — Notification Deep Linking
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`PushProvider` parses notification tap payloads via `deepLinking.ts` and routes to the correct screen.

### F050 — Quiet Hours
**Priority:** Could Have | **Status:** Implemented | **Complexity:** Low

`quietHours.ts` utility checks if current time is within user's quiet hours before delivering in-app banners.

### F051 — Notification Center Screen
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`app/notifications/index.tsx` lists all notifications with read/unread state, pagination.

### F052 — Realtime Notification Updates
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Medium

`useRealtimeNotifications()` subscribes to Supabase realtime channel for new notification events.

### F053 — Notification Analytics
**Priority:** Could Have | **Status:** Implemented | **Complexity:** Low

`analytics.ts` in features/notifications tracks notification open events.

---

## Category 9 — Subscription & Billing

### F054 — Free vs Premium Entitlements
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Medium

Entitlement tier synced from `entitlements` table. Premium unlocks: unlimited topics, premium tones, deeper AI synthesis.

### F055 — Stripe PaymentSheet Checkout
**Priority:** Must Have | **Status:** Implemented | **Complexity:** High

`useSubscription.subscribe()` creates PaymentIntent via `create-checkout`, initializes Stripe PaymentSheet, presents to user.

### F056 — Customer Portal
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

`openCustomerPortal()` calls `customer-portal` edge function, opens Stripe billing portal URL.

### F057 — Subscription Status Check
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

`check-subscription` called on auth init to sync Stripe status to `entitlements` table.

### F058 — Stripe Webhook Integration
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

Subscription changes (cancellation, renewal, failed payment) are only reflected when `check-subscription` is manually called. A webhook would provide real-time updates.

**Acceptance Criteria:**
- New `stripe-webhook` Supabase edge function created
- Verifies Stripe webhook signature using `STRIPE_WEBHOOK_SECRET`
- Handles events: `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
- Updates `entitlements` table on each event
- Returns 200 to Stripe to acknowledge receipt

**Technical Considerations:**
- Stripe webhook secret must be added to Supabase secrets
- Webhook URL registered in Stripe dashboard
- Idempotent: duplicate events should not cause duplicate DB writes

---

## Category 10 — Settings & Preferences

### F059 — Profile Settings
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Display name, email shown. Dark mode toggle. Delete account flow.

### F060 — Topic/Tone/Schedule Editing
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Deep-link from settings to individual preference screens. Saves to `user_preferences` on submit.

### F061 — Delivery Channel Management
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

Push, Email, In-app toggles in settings. `normalizeChannels()` maps UI values to DB format.

### F062 — Dark Mode
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

`ColorSchemeSync` in root layout applies NativeWind dark mode class based on Zustand `isDarkMode` flag.

### F063 — Sign Out
**Priority:** Must Have | **Status:** Implemented | **Complexity:** Low

`signOut()` clears Zustand store, removes device token, calls `supabase.auth.signOut()`.

### F064 — Account Deletion
**Priority:** Should Have | **Status:** Implemented | **Complexity:** Low

Confirmation dialog → `delete-account` edge function → signs user out.

---

## Category 11 — Quality & Testing

### F065 — Unit Test Suite
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

`jest-expo` is installed but no tests exist. Zero coverage on critical parsing and utility code.

**Acceptance Criteria:**
- `lib/digest-config-types.test.ts`: `parseDigestConfigFromMessage()`, `validateDigestConfig()`
- `lib/userPreferences.test.ts`: `normalizeTopics()`, `normalizeChannels()`, `normalizeTone()`
- `features/notifications/utils/quietHours.test.ts`: edge cases (midnight, timezone)
- `features/notifications/utils/deepLinking.test.ts`: all notification type routes
- All tests pass via `npm test` with no failures

**Technical Considerations:**
- Use `jest-expo` preset (already in `package.json`)
- Mock `expo-secure-store` and `@supabase/supabase-js` at module level
- Minimum 80% statement coverage on `lib/` utilities

---

### F066 — Hook & Component Tests
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** High

No tests for hooks or components. Core logic in `useRankedStories`, `useAuth`, and `DigestAIChat` is untested.

**Acceptance Criteria:**
- `hooks/useRankedStories.test.ts`: ranking order, fatigue injection, deduplication
- `hooks/useAuth.test.ts`: sign-in state transitions, race condition guard
- `components/DigestAIChat.test.tsx`: streaming state, config extraction, error display

---

### F067 — Error Tracking (Sentry)
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

No structured error reporting. Runtime errors are only logged via `console.error`.

**Acceptance Criteria:**
- `@sentry/react-native` integrated with Expo
- Sentry initialized in `app/_layout.tsx` with DSN from env var
- Unhandled JS exceptions and native crashes captured
- User ID attached to Sentry scope on login
- Source maps uploaded on production builds via `sentry-expo`

**Technical Considerations:**
- `EXPO_PUBLIC_SENTRY_DSN` env var
- Do not track PII (email, name) in Sentry events
- `beforeSend` hook to scrub sensitive fields

---

### F068 — Error Boundaries
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

No React error boundaries. Component-level JS errors crash the entire app.

**Acceptance Criteria:**
- Root error boundary in `app/_layout.tsx` catches unhandled render errors
- Shows user-friendly "Something went wrong" fallback UI with retry button
- Screen-level error boundaries on feed, chat, and story detail
- Errors reported to Sentry (F067) if integrated

---

## Category 12 — Performance & Reliability

### F069 — useAuth Race Condition Fix
**Priority:** Should Have | **Status:** NOT IMPLEMENTED | **Complexity:** Medium

`getSession()` and `onAuthStateChange` can fire simultaneously causing duplicate `syncUserData()` calls and duplicate Stripe API requests.

**Acceptance Criteria:**
- A mutex or semaphore prevents concurrent `syncUserData()` executions
- If sync is in-progress when second call arrives, second call is debounced (not dropped)
- No duplicate Stripe `check-subscription` calls on cold start

**Technical Considerations:**
- Use a `Promise` ref as a lock: `syncLockRef.current = syncLockRef.current.then(() => syncUserData())`
- Alternatively: abort-controller based approach with cancel-on-new-call semantics

---

### F070 — Subscription Check Caching
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

`check-subscription` is called on every auth state change, hitting the Stripe API every page load.

**Acceptance Criteria:**
- Result cached in Zustand with a 5-minute TTL (`lastCheckedAt` timestamp)
- On auth init: if `lastCheckedAt` < 5 min ago, skip Stripe call and use cached tier
- Cache invalidated on successful payment or explicit manual refresh

---

### F071 — Push Token Persistence Hardening
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

`SecureStore.getItemAsync()` can hang indefinitely on some Android devices. Current 3-second timeout silently returns `null`, meaning users may never receive push notifications.

**Acceptance Criteria:**
- Token registration retried up to 3 times with exponential backoff
- Failure logged to analytics (`trackEvent('push_token_registration_failed')`)
- User shown non-blocking toast if push registration fails persistently
- Android `NotificationChannel` created before token request

---

### F072 — Realtime Subscription Reconnect
**Priority:** Could Have | **Status:** NOT IMPLEMENTED | **Complexity:** Low

Supabase realtime subscription in `useRealtimeNotifications` may drop on network change (WiFi → cellular) without reconnecting.

**Acceptance Criteria:**
- NetInfo listener (`@react-native-community/netinfo`) reconnects realtime channel on network restore
- Reconnect attempts with exponential backoff (max 30s interval)
- Unread count re-fetched on reconnect to catch missed events

---

## Won't Have (This Release)

| ID  | Feature | Reason |
|-----|---------|--------|
| W001 | Offline mode / caching all stories | Significant storage complexity; Supabase offline not supported |
| W002 | In-app moderation queue | Admin-only feature; no admin UI on mobile |
| W003 | Multi-language / i18n | No translation infrastructure yet |
| W004 | Widget (iOS/Android home screen) | Requires separate native module development |
