# Lumi Mobile

AI-powered personalized news digest — Expo / React Native client. The Supabase backend, RLS policies, and edge functions are shared with the web app at `../`.

For workflow, rules, and architecture, start with [CLAUDE.md](CLAUDE.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [docs/architecture.md](docs/architecture.md).

## Stack

- **Expo SDK 58** + **React Native 0.88** (new architecture enabled; needs Node 22.13+)
- **expo-router 58** — file-based routing in `app/`
- **NativeWind 4** + **Tailwind 3** — design tokens in `tailwind.config.js`
- **Supabase JS** with custom `SecureStoreAdapter` (chunks JWTs >1900 bytes for Android)
- **TanStack Query 5** — server state and caching
- **Stripe React Native** PaymentSheet — subscription checkout
- **Zustand** — global app state (not persisted; cold-start re-hydrates from Supabase)

## Getting started

```bash
cd lumi-mobile
npm install         # or: bun install

# Run on a device / simulator
npm run ios         # iOS simulator
npm run android     # Android emulator
npm start           # Expo Dev Tools (scan QR with Expo Go)
```

> **Note:** Replace the placeholder `STRIPE_PUBLISHABLE_KEY` in [app/_layout.tsx](app/_layout.tsx) with your Stripe test or live publishable key before testing checkout.

## Project layout

```
app/                      # expo-router file-based routes
├── _layout.tsx           # Root layout (providers + auth gate)
├── (auth)/               # welcome, sign-in, sign-up
├── (onboarding)/         # topics → tone → schedule
├── (tabs)/               # index (feed), library, settings
└── story/[id].tsx        # Story detail with citations
components/               # StoryCard, CategoryPill, SkeletonCard
hooks/                    # useAuth, useStories, useSubscription
lib/                      # supabase, store (zustand), query-client
constants/                # categories, tones (mirrors DB enums)
types/supabase.ts         # Auto-generated DB types (copied from web app)
global.css                # NativeWind input file
tailwind.config.js        # Lumi design tokens (copper / teal)
```

## Architecture

### Auth flow (`app/_layout.tsx`)

The root layout wires three providers — `QueryClientProvider`, `StripeProvider`, `SafeAreaProvider` — and runs `useAuth()` to sync the Supabase session into Zustand. An `<AuthGate>` watches `useSegments()` and routes the user based on store state:

- Not authenticated → `/(auth)/welcome`
- Authenticated, onboarding incomplete → `/(onboarding)/topics`
- Authenticated and onboarded → `/(tabs)/`

### Supabase session persistence

`lib/supabase.ts` defines a `SecureStoreAdapter` that chunks values >2KB across multiple `expo-secure-store` keys (Supabase JWT refresh tokens can exceed the SecureStore size limit on Android).

### Server state

All Supabase queries go through `@tanstack/react-query` hooks in `hooks/useStories.ts`. Default `staleTime` is 5 minutes. Mutations invalidate `['bookmarks']` etc.

### Stripe checkout

`hooks/useSubscription.ts` calls the existing `create-checkout` Supabase Edge Function with `{ mode: "payment_sheet" }` to retrieve a PaymentIntent client secret, then drives Stripe's PaymentSheet UI. **The web app uses Stripe Checkout (redirect-based) — the edge function will need to be extended to also return a PaymentIntent client secret for mobile.**

### Design system

Colors in [tailwind.config.js](tailwind.config.js) match the web app's HSL tokens from `src/index.css`:

| Token       | Hex     | Role                       |
|-------------|---------|----------------------------|
| `primary`   | #0f3438 | Deep teal — primary actions |
| `accent`    | #c47c3a | Copper — premium / CTAs    |
| `background`| #f9f5f0 | Cream                       |
| `card`      | #f7f3ee | Slightly warmer cream       |
| `muted`     | #ede8e1 | Subtle backgrounds          |

## Shared with the web app

- **Same Supabase project** (`artjvjteengcypxngkgw`)
- **Same RLS policies** apply — stories are only visible when `moderation_status='approved' AND published_at IS NOT NULL`
- **Same edge functions** — `check-subscription`, `create-checkout`, `customer-portal`, `delete-account`
- **Same DB types** — `types/supabase.ts` is a copy of `lumi-news-digest/src/integrations/supabase/types.ts`. Re-copy after schema changes.

## TODO before production

1. Replace placeholder Stripe publishable key in `app/_layout.tsx`
2. Extend `create-checkout` edge function to return a PaymentIntent client secret when called with `mode: "payment_sheet"`
3. Add app icons under `assets/` (icon.png, splash-icon.png, adaptive-icon.png, notification-icon.png, favicon.png)
4. Wire up `expo-notifications` push token registration to a `device_tokens` table
5. Consider adding a `LargeSecureStore` migration if SecureStore chunking becomes problematic on Android
6. Add OAuth (Apple, Google) via `expo-auth-session`
