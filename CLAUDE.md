# Lumi Mobile

Expo / React Native client for Lumi, an AI-powered personalized news digest. Shares the Supabase backend, RLS policies, and edge functions with the web app at `../`. **File index in @docs/SITEMAP.md — consult first to locate a route/component/hook before grepping.** Architecture detail in @docs/architecture.md. Feature inventory in @docs/FEATURES.md. Active RFCs in @docs/RFCs/.

## Stack
- **App:** Expo SDK 59 · React Native 0.89 · React 19.3 · expo-router 59 (file-based routes in `app/`) · needs Node 22.13+
- **Styling:** NativeWind 4 (Tailwind for RN) · tokens in `tailwind.config.js` · cream/teal/copper palette
- **State:** Zustand (global, `lib/store.ts`) · TanStack Query 5 (server) · Supabase Auth (session in `expo-secure-store`)
- **Auth/DB:** `@supabase/supabase-js` via custom `SecureStoreAdapter` in `lib/supabase.ts` (chunks values >1900 bytes — Android SecureStore caps at ~2KB)
- **Billing:** RevenueCat native IAP (`features/billing/lib/revenuecat.ts`) — the only mobile purchase path (App Store / Play require native IAP for digital subscriptions). Stripe was removed from mobile 2026-07; the web app's Stripe checkout is a separate, unrelated billing surface.

## Commands
```bash
npm install            # install deps
npm start              # Expo Dev Tools — QR for Expo Go
npm run ios            # iOS simulator
npm run android        # Android emulator
npm run web            # web bundler (Metro static)
npm run lint           # expo lint (flat config)
npm run typecheck      # tsc --noEmit (strict)
npm test               # jest (single run)
npm run test:watch     # jest --watchAll (interactive)
npm run test:ci        # jest --ci --runInBand (CI / hooks)
npm run e2e:web        # browser E2E: builds the web app, runs it against a local stand-in for Supabase
```
Single-file test: `npx jest path/to/file.test.ts`.

## Code style
- TypeScript strict (`tsconfig.json`). Path alias `@/*` → project root (no Babel plugin — Expo SDK 52+).
- Components PascalCase, hooks `useFoo`, modules camelCase. Files colocate with their feature folder under `features/<name>/`.
- Tailwind utility classes via NativeWind. Press feedback uses `Pressable` + `active:opacity-*` — never `TouchableOpacity`.
- Haptics on user-initiated mutations: `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`.
- Never hardcode hex colors in components — use Tailwind tokens from `tailwind.config.js` (or `constants/theme.ts`'s `COLORS` for non-className props like icon `color`). The sign-in buttons in `features/auth/components/SocialSignIn.tsx` and the logos in `components/GoogleLogo.tsx` and `components/FacebookLogo.tsx` are a documented exception — those are the providers' fixed brand colors, not app tokens.

## Architecture rules
- **Auth gate** (`app/_layout.tsx`): `<AuthGate>` watches `useSegments()` and redirects on every segment change. Adding a new top-level route group requires updating its segment checks.
- **Feature slices:** product logic lives under `features/<name>/{hooks,components,services,stores,types,constants,__tests__}` (see `features/digest`, `chat`, `billing`, `preferences`, `notifications`). Only put a hook/component in the top-level `hooks/`, `components/`, `lib/` if it's genuinely used across ≥2 features (e.g. `hooks/useAuth.ts`, `lib/store.ts`, `lib/supabase.ts`). When adding a new feature area, create a slice rather than adding to the top-level folders — the pre-2026-07 codebase smeared digest/chat/billing/preferences logic across `hooks/`/`lib/`/`components/`, which is what the `features/` split fixed.
- **Server reads** go through TanStack Query hooks (feature-scoped, e.g. `features/digest/hooks/`). Query key: `['entity', ...params]`. `enabled` guards conditional fetches. Default `staleTime: 5min`, `refetchOnWindowFocus: false`.
- **Preference writes** go through `features/preferences/hooks/useSavePreferences.ts` (`save(patch)`), not ad-hoc `setPreferences` + `persistUserPreferences` — it handles the optimistic-update/rollback/error-alert pattern in one place.
- **Mutations** update Zustand optimistically, then call the mutation, then roll back + surface an error on failure, then invalidate relevant query keys on success.
- **Shared types:** `types/supabase.ts` is a **generated** file — verified against the live schema 2026-08-11, no hand-patched section. **Never hand-edit it.** Regenerate after any schema migration: `npm run gen:types` (needs `SUPABASE_ACCESS_TOKEN`/`SUPABASE_PROJECT_ID` or a prior `supabase link`); `npm run gen:types:check` diffs without writing and is the CI drift gate. Hand-patching is what let five columns go missing from production in Aug 2026 while every other gate stayed green — the types asserted a schema that did not exist, so `tsc` verified queries against fiction.
- **RevenueCat keys** are read from `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` via `app.config.ts → extra.revenueCatIosKey/revenueCatAndroidKey`. **Never hard-code keys in source.**
- **Edge functions** live in the parent web project (`../supabase/functions/`). Mobile sends `Authorization: Bearer <session>` and falls back to the anon key only when no session exists.

## Critical invariants (shared with web)
- Stories require `moderation_status = 'approved' AND published_at IS NOT NULL` to be user-visible.
- `content_hash` on `source_items` is the dedup mechanism.
- `idempotency_key` on `generation_jobs` prevents duplicate digest runs per day/category.
- `user_roles` is the only role source — never store roles on `profiles`.
- Never bypass RLS. If a query seems to require service role, it's a schema/policy issue.

## Testing contract
- Unit: jest + jest-expo. Coverage is feature-local (`features/<name>/__tests__/`) plus `lib/__tests__/` and `hooks/__tests__/` for cross-cutting modules; broaden per @docs/RFCs/RFC-009-Unit-Test-Suite.md.
- Browser E2E: `e2e/*.spec.ts` (Playwright) covers sign-up, onboarding, feed, chat and session flows without touching a real backend. Run `npx playwright install chromium` once, or set `E2E_CHANNEL=chrome` to use an installed Chrome.
- Dialogs: use `showAlert` from `lib/dialog.ts`, never `Alert.alert` — on web that does nothing.
- TDD rule: every bug fix lands a failing regression test first.
- After any change set: run `npm run typecheck && npm run lint && npm run test:ci`.
- `npm run format` / `format:check` (Prettier) are configured but not yet applied repo-wide — don't run a blanket reformat inside an unrelated change; it makes the diff unreviewable.

## Workflow
- Branches: `feat/*`, `fix/*`, `chore/*`, `rfc-NNN-*`.
- Commits: conventional (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).
- PR checklist lives in `.github/pull_request_template.md`.

## Quality rules (apply to every response)
- Cite `path:line` for every claim about the codebase.
- Before referencing a symbol, type, file, or env var: grep / read to confirm it exists. **No invented APIs.**
- Mark unverified claims `[UNVERIFIED]` and resolve before proceeding.
- Address root causes — never suppress errors with try/catch swallows or `// @ts-ignore` without a linked issue.
- For UI changes, the verification skill (`/verify` or load `.claude/skills/`) requires running the app, not just typechecking.

## Context management
- When compacting, preserve: modified files list, test commands, open RFC checklist state, current plan.
- Use `@docs/...` references for domain knowledge — do not inline long docs into responses.
- `/clear` between unrelated tasks.

## Skills, agents, commands
Loaded on demand from `.claude/`. See `.claude/skills/README.md` and `.claude/agents/README.md`. Slash commands: `/plan <prd>`, `/review`, `/ship <title>`.
