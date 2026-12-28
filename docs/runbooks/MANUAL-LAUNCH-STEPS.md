# Manual Launch Steps — Everything You Must Do By Hand

**Date:** 2026-06-13
**For:** Lumi Mobile (Expo SDK 59 / RN 0.89)
**Toolchain assumed:** `npm` + `npx` (no yarn/pnpm/bun). Windows + PowerShell.
**Companion docs:** [pre-launch-playbook.md](pre-launch-playbook.md) (deeper rationale per step) · [../security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md](../security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md)

> **What this document is.** The code is in a verified-green state (0 vulnerabilities, typecheck/lint/183 tests pass, iOS + Android production bundles export cleanly). Everything that remains before the app is live in the stores requires **your accounts and credentials** — Supabase, Stripe, Sentry, Apple, Google, RevenueCat, EAS — which I cannot access. This is the exact, ordered checklist of those manual steps, written in `npm`/`npx` form.
>
> **Reality check on timeline:** "today" is not achievable for a public launch. The in-app-purchase path (§5) goes through **App Store / Play store review**, which is days-to-weeks and outside your control. Plan for ~1–2 weeks to public availability. Everything *except* store review can be done this week.

---

## ⚠️ CRITICAL — edge-function auth: mostly closed, `summarize` still open

**Timeline of what was probed against the live backend (`https://artjvjteengcypxngkgw.supabase.co`):**

- **2026-06-13:** `chat` returned **HTTP 200 + a real LLM stream** for no-token / invalid-token / anon-as-bearer; `generate-digest` was reachable unauthenticated too. The hardened on-disk code was correct but **not deployed** — production ran pre-hardening code. **Live denial-of-wallet.**
- **2026-06-15 (re-probe via `npm run probe:auth`):** `chat` → **401** ✅ and `generate-digest` → **401** ✅. They appear to have been **redeployed** with the hardened code in the interim — the main hole is closed. But `summarize` → **HTTP 200** ❌ — still reachable unauthenticated.

**Remaining gap — `summarize`.** It calls the LLM gateway (`LOVABLE_API_KEY`) with no auth and no credit metering, and **had no caller anywhere in the app** — pure denial-of-wallet surface. It is now hardened **on disk** ([lumi-news-digest/supabase/functions/summarize/index.ts](../../../lumi-news-digest/supabase/functions/summarize/index.ts)) to match `chat` (`validateAuth` + `checkAndConsumeCredit` + shared CORS), but **the fix is not deployed yet.**

**Fix (you must deploy — needs your Supabase creds; the deploy reads the on-disk file, so no commit is strictly required first):**
```powershell
cd C:\Development\Lumi\lumi-news-digest
npx supabase functions deploy summarize
# (re-deploy these too if you haven't already confirmed they're current)
npx supabase functions deploy chat
npx supabase functions deploy notification-ai
npx supabase functions deploy generate-digest
```
**Verify — from the mobile repo, one command:**
```powershell
cd C:\Development\Lumi\lumi-mobile
npm run probe:auth   # all targets must print PASS / HTTP 401
```
**Done when:** `npm run probe:auth` reports all PASS (chat, summarize, generate-digest → 401) and an authenticated call from the app still works. Until `summarize` shows 401, the denial-of-wallet surface is not fully closed.

> ✅ **Full edge-function auth audit (2026-06-15):** all 22 functions verify identity — the 4 LLM functions + `summarize` via `validateAuth`; the user functions (`check-subscription`, `create-checkout`, `customer-portal`, `delete-account`, `track-interaction`, `compute-interests`, `register-device-token`, `sync-badge-count`, `mark-notification-read`) via `getUser`; `ingest` is service-role-only; `stripe-webhook`/`revenuecat-webhook` use signature/secret; the `send-*`/`dispatch-deliveries` functions require service-role. No other code-level auth gaps found.

---

## §0 — What changed in code this session (review & commit first)

I made two sets of changes. **`git` is not installed on this machine**, so I could not commit them — you need to.

### 0.1 Security fix — `shell-quote` critical vulnerability
- **File:** [../../package.json](../../package.json) — added `"shell-quote": "^1.8.4"` to `overrides`.
- **Why:** `npm audit` flagged 1 **critical** (`shell-quote` ≤1.8.3, advisory [GHSA-w7jw-789q-3m8p](https://github.com/advisories/GHSA-w7jw-789q-3m8p)), pulled in transitively by `react-native → react-devtools-core`. The override forces the patched 1.8.4. After this, `npm audit` reports **0 vulnerabilities**.
- Also updated: `package-lock.json` (by `npm install`).

### 0.2 Sentry crash/error reporting — now wired in code (closes red-team A-6 / playbook §1 code half)
Installed `@sentry/react-native@~7.11.0` (via `npx expo install`) and wired it. It is a **no-op until you set a real DSN** (§3) and only runs in release builds, so dev/Expo Go are unaffected.

| File | Change |
|------|--------|
| [../../metro.config.js](../../metro.config.js) | `getDefaultConfig` → `getSentryExpoConfig` (injects Debug IDs for source-mapped stacks; resolver/NativeWind wrapping preserved) |
| [../../app.config.ts](../../app.config.ts) | Added `"@sentry/react-native"` to `plugins` |
| [../../app/_layout.tsx](../../app/_layout.tsx) | `Sentry.init({...})` at module load (PII stripped in `beforeSend`, `enabled: !__DEV__`); `export default Sentry.wrap(RootLayout)` |
| [../../hooks/useAuth.ts](../../hooks/useAuth.ts) | `Sentry.setUser({ id })` on sync (UUID only); `Sentry.setUser(null)` on `SIGNED_OUT` |
| [../../components/ErrorBoundary.tsx](../../components/ErrorBoundary.tsx) | `componentDidCatch` now calls `Sentry.captureException` |
| [../../lib/query-client.ts](../../lib/query-client.ts) | `QueryCache`/`MutationCache` `onError` → `Sentry.captureException` (surfaces silent server failures) |
| [../../package.json](../../package.json) | `@sentry/react-native` dependency |

**Gates after all changes:** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm run test:ci` ✅ (183 tests / 11 suites) · `npx expo export` ✅ iOS + Android.

### 0.3 Commit it
`git` isn't on this machine. Install it once, then commit:
```powershell
winget install --id Git.Git -e            # then reopen the terminal
git checkout -b chore/vuln-fix-and-sentry
git add package.json package-lock.json metro.config.js app.config.ts app/_layout.tsx hooks/useAuth.ts components/ErrorBoundary.tsx lib/query-client.ts docs/runbooks/MANUAL-LAUNCH-STEPS.md
git commit -m "chore: fix shell-quote vuln + wire Sentry crash reporting"
git push -u origin chore/vuln-fix-and-sentry
```

---

## Prerequisites (one-time)

```powershell
# EAS CLI — run via npx (no global install needed); --version warms the cache
npx eas-cli@latest --version
npx eas-cli@latest login                  # your Expo account

# Supabase CLI is already a devDependency of this repo — use npx supabase
npx supabase --version
npx supabase login                        # opens browser for an access token
```
You will run **Supabase function/db commands from the backend repo**, not here:
`cd C:\Development\Lumi\lumi-news-digest` (the edge functions live in `supabase/functions/` there).

Link the backend repo to the project once:
```powershell
cd C:\Development\Lumi\lumi-news-digest
npx supabase link --project-ref artjvjteengcypxngkgw
```

---

## Critical path (do in this order)

```
§1 RLS check (20 min, do first)
   └─> §2 DB migrations + re-copy types  ──┐
                                            ├─> §6 build → internal/TestFlight → §7 device QA → §8 beta → §9 public
§3 Sentry DSN + EAS secrets ───────────────┤
§4 Stripe webhook deploy + register ───────┤
§5 IAP / RevenueCat  ← START NOW (long pole, gates the launch date) ──┘
```

---

## §1 — Confirm the `notifications` RLS INSERT policy (do first, ~20 min)

Closes red-team **CS-4**. In the Supabase dashboard → **SQL Editor**:
```sql
select policyname, cmd, qual, with_check
from pg_policies where tablename = 'notifications';
```
If the INSERT policy is missing or its `with_check` is not `(user_id = auth.uid())`, fix it:
```sql
alter table public.notifications enable row level security;
drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
  on public.notifications for insert to authenticated
  with check (user_id = auth.uid());
```
Confirm SELECT is `using (user_id = auth.uid())` too.
**Done when:** inserting a row with someone else's `user_id` fails.

---

## §2 — Apply DB migrations + re-copy types

The backend repo has pending migrations (entitlements `provider` column for IAP reconciliation; Bites-mode columns). From the backend repo:
```powershell
cd C:\Development\Lumi\lumi-news-digest
npx supabase db push        # applies all pending migrations
```
Migrations expected (per playbook §3d/§5): `..._entitlements_provider.sql`, `..._user_preferences_digest_style.sql`, `..._digests_bites_extras.sql`. If you manage DB via the dashboard instead, paste those files into the SQL Editor.

Then **re-copy the DB types into mobile** (manual-copy rule — no codegen):
- Source of truth: `lumi-news-digest/src/integrations/supabase/types.ts`
- Destination: [../../types/supabase.ts](../../types/supabase.ts)
- Add `entitlements.provider`, `user_preferences.digest_style`, and `digests.hook_text` / `fun_fact` / `fun_fact_source_url`.

After copying:
```powershell
cd C:\Development\Lumi\lumi-mobile
npm run typecheck
```
**Done when:** typecheck passes and the mobile casts for `digest_style` (in `useAuth.ts`) are no longer strictly necessary.

---

## §3 — Sentry: create project, set DSN + auth token (code is already wired)

The code half is done (§0.2). You only need account values.

1. **sentry.io** → create project, platform **React Native**, org `lumi`, project `lumi-mobile`. Copy the **DSN**.
2. Create an **auth token** (Settings → Auth Tokens, scope `project:releases`) for source-map upload.
3. Set both as **EAS secrets** (so they're injected at build time, not committed):
```powershell
cd C:\Development\Lumi\lumi-mobile
npx eas-cli@latest secret:create --scope project --name EXPO_PUBLIC_SENTRY_DSN --value "https://<key>@<org>.ingest.sentry.io/<id>"
npx eas-cli@latest secret:create --scope project --name SENTRY_AUTH_TOKEN --value "<auth-token>"
```
4. **Remove the placeholder** `EXPO_PUBLIC_SENTRY_DSN` line from [../../eas.json](../../eas.json) `build.production.env` (the EAS secret supersedes it — keeping the `replace_me` placeholder would override the secret with junk).

**Done when:** after a production build, a deliberate `throw` in a screen shows up in Sentry with a **source-mapped** stack and **no email/IP** (the `beforeSend` strips PII).

---

## §4 — Stripe webhook: deploy + register (real-time entitlement sync)

From the backend repo:
```powershell
cd C:\Development\Lumi\lumi-news-digest
npx supabase functions deploy stripe-webhook --no-verify-jwt
npx supabase functions deploy revenuecat-webhook --no-verify-jwt
# generate-digest also closes the auth gap in the ⚠️ CRITICAL section above
npx supabase functions deploy generate-digest      # ships style:'bites' support + enforces auth
```
> `--no-verify-jwt` is correct for the **webhooks** (Stripe/RevenueCat authenticate with their own signature/secret, not a Supabase JWT). Do **not** pass it to `chat`/`notification-ai`/`generate-digest` — those must keep JWT verification on (see the ⚠️ CRITICAL section).

Set secrets:
```powershell
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...        # from the Stripe endpoint
npx supabase secrets set REVENUECAT_WEBHOOK_SECRET=<random-strong-secret>
```

**Register the Stripe endpoint** (Stripe Dashboard → Developers → Webhooks → Add endpoint):
`https://artjvjteengcypxngkgw.supabase.co/functions/v1/stripe-webhook`
Subscribe to exactly: `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`, `invoice.payment_failed`.

**Test it.** The Stripe CLI is a standalone binary (not npm). On Windows:
```powershell
winget install Stripe.StripeCLI          # or: scoop install stripe
stripe login
stripe trigger customer.subscription.deleted
```
Or skip the CLI and use the Dashboard's **"Send test webhook"** button on the endpoint.
**Done when:** a real cancel flips `entitlements.tier` to `free` within seconds, and `npx supabase functions logs stripe-webhook` shows success.

---

## §5 — In-App Purchases / RevenueCat (START NOW — gates the launch date)

Apple & Google **require** native IAP for in-app digital subscriptions; Stripe-only PaymentSheet is a rejection risk. The client scaffold (`lib/revenuecat.ts`, `providers/RevenueCatProvider.tsx`, `react-native-purchases@10.2.2`) and the `revenuecat-webhook` are **already in the repo**. Remaining is **config + store review**, which is the long pole — do it first.

### 5a — Store products (config, no code)
- **App Store Connect** → create an auto-renewable subscription (e.g. `lumi_premium_monthly`) + subscription group. Generate an **App Store Connect API key** (in-app purchase).
- **Google Play Console** → create the subscription + a **service account** with Play Developer API access; download its JSON key.

### 5b — RevenueCat dashboard (config, no code)
- Create project → add iOS + Android apps → paste store credentials.
- Create an **Entitlement** named `premium`, and an **Offering** with the monthly package mapped to the store products.
- Copy the **public SDK keys** (one per platform).
- **Integrations → Webhooks** → URL `https://artjvjteengcypxngkgw.supabase.co/functions/v1/revenuecat-webhook`, Authorization header = the `REVENUECAT_WEBHOOK_SECRET` you set in §4.

### 5c — Wire the RC keys as EAS secrets
`app.config.ts` already reads `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` into `extra`:
```powershell
cd C:\Development\Lumi\lumi-mobile
npx eas-cli@latest secret:create --scope project --name EXPO_PUBLIC_RC_IOS_KEY --value "appl_xxx"
npx eas-cli@latest secret:create --scope project --name EXPO_PUBLIC_RC_ANDROID_KEY --value "goog_xxx"
```
(`react-native-purchases` is already installed — no `npx expo install` needed. It is stubbed in Expo Go and only active in EAS/native builds, by design — see `metro.config.js`.)

**Done when:** a sandbox purchase on a real device flips `entitlements.tier` to `premium` (provider `revenuecat`) via the webhook, premium unlocks, **Restore Purchases** (already in Settings) re-grants on a fresh install, and a Stripe cancel does **not** downgrade a RevenueCat-owned row.

---

## §6 — Fill EAS config & build

### 6a — Replace the remaining placeholders in [../../eas.json](../../eas.json)
- `build.production.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`: `pk_live_replace_me` → your **live** key, *or* (preferred) move it to an EAS secret like the others and delete the inline line.
- `submit.production.ios`: real `appleId`, `ascAppId`, `appleTeamId`.
- `submit.production.android.serviceAccountKeyPath`: path to the Google Play service-account JSON from §5a (keep it **out of git** — it's already covered by `.gitignore`).
- Set the EAS project id:
```powershell
npx eas-cli@latest init        # writes the project id; app.config.ts reads EAS_PROJECT_ID/extra.eas.projectId
```

### 6b — Build
```powershell
cd C:\Development\Lumi\lumi-mobile
# Internal test build (both platforms) — needed for IAP/QA (Expo Go can't test IAP or Stripe)
npx eas-cli@latest build --profile preview --platform all
```
> Note: because Sentry and RevenueCat are **native** modules, you must build a **dev/preview client** (not Expo Go) to test them. `npx expo start` in Expo Go remains fine for everything else.

---

## §7 — On-device QA (needs the §6 build; can't be done headlessly)

Run through these on a real device / TestFlight / Play internal build:
- [ ] Auth: email + Google + Apple sign-in; session survives app restart (SecureStore).
- [ ] Onboarding → first digest generates and renders.
- [ ] **Bites mode:** Home shows a Briefing/Bites toggle → tap Bites switches the feed (haptic fires) → kill & relaunch opens in Bites (persists) → "Generate today's Bites" renders all four sections → tapping a BiteCard opens `/story/[id]` → toggle back to Briefing restores the standard feed.
- [ ] **Money path:** purchase via RevenueCat → `entitlements.tier` flips premium → premium features unlock → Restore Purchases works on a fresh install → cancel downgrades.
- [ ] **Push:** permission prompt → token registers → a test notification deep-links to the correct screen.
- [ ] **Sentry:** trigger a deliberate error → it appears in Sentry, source-mapped, no PII.
- [ ] Account deletion (`delete-account`) reachable from Settings; privacy policy linked.

---

## §8 — Closed beta (gate before public; ~1–2 weeks)

Only meaningful once Sentry (§3) is live.
```powershell
npx eas-cli@latest build --profile preview --platform all
npx eas-cli@latest submit --profile production --platform ios       # → TestFlight
npx eas-cli@latest submit --profile production --platform android   # → Play internal track
```
Recruit 20–50 testers (include 2–3 **low-end Android** phones — the `generate-digest` 60 s timeout and cold-start risks surface there). Watch Sentry daily.
**Exit criteria:** crash-free sessions >99% for 5 consecutive days, zero unresolved P0/P1, purchase+restore+cancel verified on both platforms, no edge-function 5xx spikes.

---

## §9 — Public submission

```powershell
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform all
```
Before submitting, complete in the store consoles: listing copy, screenshots, age rating, support URL, **Data Safety (Play)** + **Privacy Nutrition (App Store)** forms. Use a **phased rollout** (10% → 50% → 100%).

---

## Quick verification commands (run anytime, npm/npx)

```powershell
cd C:\Development\Lumi\lumi-mobile
npm audit --audit-level=moderate     # expect: found 0 vulnerabilities
npm run typecheck                    # tsc --noEmit
npm run lint                         # expo lint
npm run test:ci                      # jest — expect 183 passed
npx expo export --platform ios       # production Hermes bundle smoke test
npx expo export --platform android
```

---

## Master checklist

- [ ] §0 Install git; commit the vuln fix + Sentry wiring
- [ ] §1 `notifications` RLS INSERT pins `user_id = auth.uid()`
- [ ] §2 `npx supabase db push`; re-copy `types/supabase.ts`; typecheck green
- [ ] §3 Sentry project + DSN + auth token as EAS secrets; `replace_me` removed from `eas.json`
- [ ] §3 Test crash visible in Sentry, source-mapped, no PII
- [ ] §4 `stripe-webhook` / `revenuecat-webhook` / `generate-digest` deployed; secrets set; Stripe endpoint registered; cancel test passes
- [ ] §5a Store subscription products + Google service account created
- [ ] §5b RevenueCat project/entitlement(`premium`)/offering + webhook registered
- [ ] §5c `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` as EAS secrets
- [ ] §6 `eas.json` placeholders replaced (live Stripe key, Apple IDs, Play service account); `npx eas-cli init`
- [ ] §6 `npx eas-cli build --profile preview --platform all` succeeds
- [ ] §7 Full on-device QA checklist passes
- [ ] §8 Closed beta meets exit criteria
- [ ] §9 Store forms complete; phased public rollout submitted
```
