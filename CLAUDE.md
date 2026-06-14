# Lumi Mobile

Expo / React Native client for Lumi, an AI-powered personalized news digest. Shares the Supabase backend, RLS policies, and edge functions with the web app at `../`. **File index in @docs/SITEMAP.md — consult first to locate a route/component/hook before grepping.** Architecture detail in @docs/architecture.md. Feature inventory in @docs/FEATURES.md. Active RFCs in @docs/RFCs/.

## Stack
- **App:** Expo SDK 55 · React Native 0.83 · expo-router 55 (file-based routes in `app/`) · new architecture on by default
- **Styling:** NativeWind 4 (Tailwind for RN) · tokens in `tailwind.config.js` · cream/teal/copper palette
- **State:** Zustand (global, `lib/store.ts`) · TanStack Query 5 (server) · Supabase Auth (session in `expo-secure-store`)
- **Auth/DB:** `@supabase/supabase-js` via custom `SecureStoreAdapter` in `lib/supabase.ts` (chunks values >1900 bytes — Android SecureStore caps at ~2KB)
- **Billing:** `@stripe/stripe-react-native` PaymentSheet · client secret from the shared `create-checkout` edge function

## Commands
```bash
npm install            # install deps (runs postinstall patch for react-native-css-interop)
npm start              # Expo Dev Tools — QR for Expo Go
npm run ios            # iOS simulator
npm run android        # Android emulator
npm run web            # web bundler (Metro static)
npm run lint           # expo lint (flat config)
npm run typecheck      # tsc --noEmit (strict)
npm test               # jest (single run)
npm run test:watch     # jest --watchAll (interactive)
npm run test:ci        # jest --ci --runInBand (CI / hooks)
```
Single-file test: `npx jest path/to/file.test.ts`.

## Code style
- TypeScript strict (`tsconfig.json`). Path alias `@/*` → project root (no Babel plugin — Expo SDK 52+).
- Components PascalCase, hooks `useFoo`, modules camelCase. Files colocate with their feature folder under `features/<name>/`.
- Tailwind utility classes via NativeWind. Press feedback uses `Pressable` + `active:opacity-*` — never `TouchableOpacity`.
- Haptics on user-initiated mutations: `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`.
- Never hardcode hex colors in components — use Tailwind tokens from `tailwind.config.js`.

## Architecture rules
- **Auth gate** (`app/_layout.tsx`): `<AuthGate>` watches `useSegments()` and redirects on every segment change. Adding a new top-level route group requires updating its segment checks.
- **Server reads** go through TanStack Query hooks in `hooks/`. Query key: `['entity', ...params]`. `enabled` guards conditional fetches. Default `staleTime: 5min`, `refetchOnWindowFocus: false`.
- **Mutations** update Zustand optimistically, then call the mutation, then invalidate relevant query keys on success.
- **Shared types:** `types/supabase.ts` is a manual copy of the web app's `src/integrations/supabase/types.ts`. **Re-copy after any schema migration** — no codegen wired up.
- **Stripe publishable key** is read from `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` via `app.config.ts → extra.stripePublishableKey`. **Never hard-code keys in source.**
- **Edge functions** live in the parent web project (`../supabase/functions/`). Mobile sends `Authorization: Bearer <session>` and falls back to the anon key only when no session exists.

## Critical invariants (shared with web)
- Stories require `moderation_status = 'approved' AND published_at IS NOT NULL` to be user-visible.
- `content_hash` on `source_items` is the dedup mechanism.
- `idempotency_key` on `generation_jobs` prevents duplicate digest runs per day/category.
- `user_roles` is the only role source — never store roles on `profiles`.
- Never bypass RLS. If a query seems to require service role, it's a schema/policy issue.

## Testing contract
- Unit: jest + jest-expo. Coverage today is feature-local (`features/notifications/__tests__/`); broaden per @docs/RFCs/RFC-009-Unit-Test-Suite.md.
- TDD rule: every bug fix lands a failing regression test first.
- After any change set: run `npm run typecheck && npm run lint && npm run test:ci`.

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
