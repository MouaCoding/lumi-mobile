# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Lumi Mobile** is the Expo / React Native client for Lumi, an AI-powered personalized news digest. It shares a Supabase backend, RLS policies, and edge functions with the web app at `../` (the parent directory is the web app, not a sibling `lumi-news-digest/`).

- **Stack:** Expo 54 + React Native 0.76, expo-router 4 (file-based routing)
- **Styling:** NativeWind 4 (Tailwind for RN)
- **State:** Zustand (global) + TanStack Query 5 (server)
- **Auth:** Supabase JS with a custom `expo-secure-store` adapter
- **Billing:** `@stripe/stripe-react-native` PaymentSheet

## Commands

```bash
npm install         # install deps
npm start           # Expo Dev Tools (QR for Expo Go)
npm run ios         # iOS simulator
npm run android     # Android emulator
npm run web         # web bundler (Metro)
npm run lint        # expo lint
npm test            # jest --watchAll (jest-expo not yet installed — script will fail until added)
```

## Architecture

### Route Tree

```
app/
├── _layout.tsx                    # Root: GestureHandler → SafeArea → Query → Stripe providers + AuthGate
├── (auth)/
│   ├── welcome.tsx                # Hero + Get started / Sign in CTAs
│   ├── sign-up.tsx                # Name + email + password registration
│   └── sign-in.tsx                # Email/password login + forgot-password inline
├── (onboarding)/                  # 5-step flow; not accessible after onboarding_completed=true
│   ├── topics.tsx                 # Step 1 — category multi-select
│   ├── tone.tsx                   # Step 2 — AI tone selection
│   ├── schedule.tsx               # Step 3 — daily/weekly toggles + delivery time + channels
│   ├── notifications.tsx          # Step 4 — AI-guided chat or manual notification setup
│   └── preview.tsx                # Step 5 — first digest generation + onboarding completion
├── (tabs)/
│   ├── _layout.tsx                # 5-tab bar: Digest ✦ · Chat 💬 · Archive 📚 · Saved 🔖 · Settings ⚙️
│   ├── index.tsx                  # Feed: greeting, DigestAIChat toggle, digest summary, story list
│   ├── chat.tsx                   # Full AI chat screen (streaming via edge function)
│   ├── archive.tsx                # Past daily + weekly digests sorted by date
│   ├── library.tsx                # Bookmarked stories
│   └── settings.tsx               # Profile, subscription, preferences, delivery channels, sign-out
└── story/[id].tsx                 # Story detail: summary, bullet points, why-it-matters, blocks,
                                   # emoji reactions (🔥💡😮🕰️), citations
```

### Auth Gate — `app/_layout.tsx`

Four providers wrap the app. `<AuthGate>` watches `useSegments()` and redirects on every segment change:

- Not authenticated → `/(auth)/welcome`
- Authenticated, onboarding incomplete → `/(onboarding)/topics`
- Authenticated and onboarded, stuck in auth/onboarding → `/(tabs)/`

Adding a new top-level route group requires updating AuthGate's segment checks.

### Supabase Session Persistence

`lib/supabase.ts` defines a `SecureStoreAdapter` chunking values larger than `CHUNK_SIZE` (1900 chars) across multiple `expo-secure-store` keys. Supabase JWT refresh tokens exceed Android's ~2 KB SecureStore limit without this. The chunk convention is: `{key}_chunks` (count) + `{key}_chunk_0..N`. All three methods (`getItem`/`setItem`/`removeItem`) must stay in sync.

### State Management

- **Zustand (`lib/store.ts`):** Auth flags, user prefs, premium status, bookmarks, reactions. Not persisted — cold start re-syncs from Supabase via `useAuth()`. `userId` field added vs web (needed for mutations).
- **TanStack Query 5:** All server reads. Default `staleTime: 5min`, `refetchOnWindowFocus: false`. Mutations invalidate `['bookmarks']`, etc.

### AI Chat Streaming — `lib/stream-chat.ts`

Uses `fetch` + `resp.body.getReader()` to consume SSE events from Supabase edge functions. Falls back to `resp.text()` full-parse if `resp.body` is unavailable (older Android). Reads the active session token from `supabase.auth.getSession()` and falls back to the anon key. Both the Feed's `DigestAIChat` component and the Chat tab use this.

### Digest Config Types — `lib/digest-config-types.ts`

Mirrors the web app's type definitions verbatim. `parseDigestConfigFromMessage()` extracts a `DigestConfig` from AI responses wrapped in ` ```digest_config ``` ` fences. `validateDigestConfig()` returns an array of error strings.

### User Preferences Persistence — `lib/userPreferences.ts`

`persistUserPreferences()` normalises topics/tone/channels before writing to `user_preferences`. `normalizeTopics()` maps aliases (`tech` → `technology`, etc.) and filters against the 9 valid slugs. `normalizeChannels()` maps `app` → `in_app`.

### Stripe Checkout

`hooks/useSubscription.ts` calls `create-checkout` with `{ mode: "payment_sheet" }`. The edge function (in `../supabase/functions/create-checkout/`) now branches on this mode:

- **`payment_sheet`** — creates a subscription with `payment_behavior: 'default_incomplete'`, returns `clientSecret` (PaymentIntent), `ephemeralKey`, `customerId`, and `subscriptionId`.
- **Default (web)** — returns the embedded Checkout Session `clientSecret` unchanged.

**Still required:** Replace `STRIPE_PUBLISHABLE_KEY` placeholder in `app/_layout.tsx` before testing.

### Design Tokens

`tailwind.config.js` maps the web app's HSL tokens to hex equivalents: `primary` (#0f3438), `accent` (#c47c3a), `background`/`card`/`muted` (cream scale). Don't hardcode colors in components — use Tailwind classes. The PaymentSheet appearance and tab-bar colors reference the same hex values directly because they live outside NativeWind.

## Shared with the Web App

- **Same Supabase project** (`artjvjteengcypxngkgw`). Stories require `moderation_status='approved' AND published_at IS NOT NULL`.
- **Same edge functions:** `chat`, `notification-ai`, `generate-digest`, `check-subscription`, `create-checkout`, `customer-portal`, `delete-account`.
- **DB types:** `types/supabase.ts` is a copy of `../src/integrations/supabase/types.ts`. Re-copy after any schema migration — there is no codegen wired up.

## Feature → File Map

| Feature | Files |
|---------|-------|
| Onboarding 5-step flow | `app/(onboarding)/topics.tsx`, `tone.tsx`, `schedule.tsx`, `notifications.tsx`, `preview.tsx` |
| AI chat (feed inline) | `components/DigestAIChat.tsx`, `lib/stream-chat.ts` |
| AI chat (dedicated tab) | `app/(tabs)/chat.tsx`, `lib/stream-chat.ts` |
| Digest archive | `app/(tabs)/archive.tsx`, `hooks/useDigests.ts` |
| Story reactions | `app/story/[id].tsx`, `hooks/useStories.ts` (`useAddReaction`) |
| Delivery channels | `app/(onboarding)/schedule.tsx`, `app/(tabs)/settings.tsx`, `lib/userPreferences.ts` |
| Stripe PaymentSheet | `hooks/useSubscription.ts`, `../supabase/functions/create-checkout/index.ts` |
| Digest summary on feed | `app/(tabs)/index.tsx`, `hooks/useDigests.ts` |

## Development Patterns

- **Server reads** → TanStack Query hooks in `hooks/`. Query key: `['entity', ...params]`. `enabled` guards conditional fetches.
- **Mutations** update Zustand optimistically then call the mutation; mutation success invalidates relevant query keys.
- **Tailwind classes** via NativeWind. Use `Pressable` + `active:opacity-*` for press feedback (not `TouchableOpacity`).
- **Haptics** on user-initiated mutations: `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`.
- **Path alias:** `@/*` → project root (tsconfig paths, no Babel plugin needed since Expo SDK 52+).

## Known Issues / Remaining Placeholders

1. **Stripe publishable key** in `app/_layout.tsx` is still a placeholder (`pk_test_51Qxxx…`).
2. **`notification-ai` edge function** — called by `app/(onboarding)/notifications.tsx` AI chat mode. May not exist in the Supabase project; the UI degrades gracefully (no streaming response).
3. **Image assets** — `app.json` references `./assets/icon.png` etc. but no `assets/` directory exists; Expo build will fail until added.
4. **Push notification token registration** — `expo-notifications` plugin is configured but `useAuth` does not register a device token.
5. **OAuth (Google / Apple)** — welcome screen has email-only auth; social buttons not implemented.
6. **jest-expo** — `npm test` script exists but jest is not in `devDependencies`; tests will fail until `jest-expo` + config are added.
