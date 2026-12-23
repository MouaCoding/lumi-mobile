# Pre-Launch Conditions — Execution Playbook

**Status:** Active · gates public launch
**Date:** 2026-06-04
**Owner:** Mobile team
**Related:** [docs/security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md](../security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md) · [PAYMENT_ENTITLEMENT.md](../PAYMENT_ENTITLEMENT.md) · [RFC-007 Stripe Webhook](../RFCs/RFC-007-Stripe-Webhook.md) · [RFC-008 Observability](../RFCs/RFC-008-Error-Tracking-Observability.md)

This playbook closes the four remaining **READY-WITH-CONDITIONS** items from the red-team assessment. All security code fixes are already merged; these are config / deployment / policy / store items that can't be resolved from source review alone.

Each step is grounded against the verified backend:
- `stripe-webhook` ([lumi-news-digest/supabase/functions/stripe-webhook/index.ts](../../../lumi-news-digest/supabase/functions/stripe-webhook/index.ts)) verifies the signature and upserts the canonical `entitlements` table keyed on `customer.metadata.supabase_uid`.
- `create-checkout` uses PaymentSheet with a hardcoded `PRICE_ID`.
- `entitlements` schema: `{ user_id, tier, updated_at }`.
- ⚠️ RFC-008's Sentry instructions are **stale** — they name the deprecated `sentry-expo` package. Use `@sentry/react-native` directly (per current Sentry docs).

### Order of execution
1. **§0 RLS check** — 20 min, do first (prerequisite).
2. **§1 Sentry** ∥ **§2 Stripe webhook verification** — this week, can run in parallel.
3. **§3 IAP** — long pole; **start §3a–3b today** (gates launch date via store review).
4. **§4 Closed beta** — only meaningful after §1 (Sentry) is live.

> Critical path: RLS (today) → **IAP RFC + store/RevenueCat setup started now** ∥ Sentry + webhook verification (this week) → closed beta → public submission. The IAP store-review timeline is most likely to slip — kick off §3a–3b before the code is written.

---

## §-1 — Production bundle blocker (FIXED 2026-06-04) — keep an eye on it

While verifying the happy path, the **production Hermes bundle (`expo export`, and therefore EAS release builds) was failing** with `error: Invalid expression encountered`. Root cause: **`@supabase/supabase-js` 2.106.0** ships an optional OpenTelemetry loader `import(/* webpackIgnore: true *//* @vite-ignore */ OTEL_PKG)`. The `webpackIgnore` comment makes Metro externalize it, leaving a raw dynamic `import()` that Hermes cannot compile. **This was pre-existing — not caused by the IAP work** (no RevenueCat package contains it).

**Fix applied:** `scripts/patch-supabase-otel.js` (run from `postinstall`) rewrites the dynamic import to `Promise.resolve(null)` in `dist/index.cjs` + `index.mjs` (the loader is optional; callers treat null as "otel not installed"). Also `metro.config.js` stubs `@opentelemetry/*` and the RevenueCat web SDK on native.

**Update (2026-12-22):** fixed upstream. `@supabase/supabase-js` 2.121 no longer ships the raw `import()`, so the patch script and its `postinstall` hook were removed.

**Verified:** `npx expo export --platform ios` and `--platform android` both succeed after the patch.

**Watch for:** if `npm install` bumps `@supabase/supabase-js`, re-confirm the patch still matches (the script logs "no otel dynamic import found" if the pattern changed) and re-run an `expo export` smoke test. Long-term, track the upstream supabase-js issue and drop the patch when fixed.

---

## §0 — Confirm the `notifications` RLS INSERT policy (20 min, do first)

Closes the residual behind **CS-4**. `sendTestNotification` does a client-side insert; without `with check (user_id = auth.uid())` a modified client could spoof notification rows for other users.

In Supabase dashboard → **Database → Policies → `notifications`** (or SQL editor), inspect current policies:

```sql
select policyname, cmd, qual, with_check
from pg_policies
where tablename = 'notifications';
```

If the INSERT policy is missing or permissive, fix it:

```sql
alter table public.notifications enable row level security;

drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
on public.notifications for insert
to authenticated
with check (user_id = auth.uid());
```

Also confirm SELECT is `using (user_id = auth.uid())`.

**Done when:** a manual insert using someone else's `user_id` fails.

---

## §1 — Sentry: crash/error reporting (~½ day)

`eas.json` already reserves `EXPO_PUBLIC_SENTRY_DSN` (currently the placeholder `replace_me`). **Ignore RFC-008's package list** (`sentry-expo` is deprecated).

### 1.1 Create the project & get the DSN
- sentry.io → create project → platform **React Native** → org slug `lumi`, project `lumi-mobile`. Copy the DSN.
- Create an **auth token** (Settings → Auth Tokens, scope `project:releases`) for source-map upload in CI.

### 1.2 Install (current SDK)
```bash
npx expo install @sentry/react-native
```

### 1.3 Config plugin — [app.config.ts](../../app.config.ts) `plugins`
```ts
[
  "@sentry/react-native/expo",
  { organization: "lumi", project: "lumi-mobile" }, // authToken comes from env in CI
],
```

### 1.4 Init + wrap root — top of [app/_layout.tsx](../../app/_layout.tsx)
```ts
import * as Sentry from "@sentry/react-native";

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: __DEV__ ? "development" : "production",
  enabled: !__DEV__,                 // don't spam Sentry from dev
  tracesSampleRate: __DEV__ ? 1.0 : 0.1,
  beforeSend(event) {
    if (event.user) { delete event.user.email; delete event.user.username; delete event.user.ip_address; }
    return event;
  },
});

// ...at the bottom, change the default export:
export default Sentry.wrap(RootLayout);
```

### 1.5 User context (UUID only, no PII) — [hooks/useAuth.ts](../../hooks/useAuth.ts)
- After sync: `Sentry.setUser({ id: user.id })`
- In the `SIGNED_OUT` branch: `Sentry.setUser(null)`

### 1.6 Source maps + secrets in CI
```bash
eas secret:create --scope project --name SENTRY_AUTH_TOKEN --value "<auth-token>"
eas secret:create --scope project --name EXPO_PUBLIC_SENTRY_DSN --value "https://<key>@<org>.ingest.sentry.io/<id>"
```
The `@sentry/react-native/expo` plugin auto-uploads source maps during `eas build`. Then **delete** the `EXPO_PUBLIC_SENTRY_DSN` line from `eas.json`'s `production.env` (use the EAS secret instead of the committed placeholder).

### 1.7 Error boundaries
You already have [components/ErrorBoundary.tsx](../../components/ErrorBoundary.tsx) — confirm its `componentDidCatch` calls `Sentry.captureException`. Add a QueryClient `onError` → `Sentry.captureException` so silent query failures are visible.

**Done when:** a deliberate `throw` in a screen appears in Sentry with a readable (source-mapped) stack and no email/IP.

---

## §2 — Confirm the Stripe webhook is deployed (~1–2 hrs)

The code is solid; deployment + registration is unverified.

### 2.1 Deploy (from `lumi-news-digest/`)
```bash
supabase functions deploy stripe-webhook --no-verify-jwt
```
> `--no-verify-jwt` is correct: Stripe calls with a signature header, not a Supabase JWT, and the function verifies the signature itself. Not a hole.

### 2.2 Register the endpoint
Stripe Dashboard → Developers → Webhooks → add endpoint:
`https://artjvjteengcypxngkgw.supabase.co/functions/v1/stripe-webhook`
Subscribe to exactly the events the handler switches on:
`customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`, `invoice.payment_failed`.

### 2.3 Set secrets
```bash
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...   # endpoint "Signing secret"
```
Confirm `STRIPE_SECRET_KEY` is set for the same (live) mode.

### 2.4 Test end-to-end
```bash
stripe listen --forward-to https://artjvjteengcypxngkgw.supabase.co/functions/v1/stripe-webhook
stripe trigger customer.subscription.deleted
```
Check the `entitlements` row flips to `free` and `supabase functions logs stripe-webhook` shows the success line.

**Done when:** a real cancel in Stripe flips `entitlements.tier` within seconds (not the 5-min TTL).

---

## §3 — In-App Purchases (the long pole, ~1–2 weeks incl. store review)

### The decision (make first)
Apple/Google require **native IAP** for digital subscriptions consumed in-app. The current Stripe-only PaymentSheet flow (`create-checkout` `mode: "payment_sheet"`) is a **rejection risk**.

**Recommendation: RevenueCat (`react-native-purchases`), not raw `react-native-iap`.**
- Wraps StoreKit 2 + Play Billing, does server-side receipt validation, and provides a **webhook** that maps cleanly onto the existing `entitlements` table — exactly like `stripe-webhook`. You write ~one new edge function and reuse the rest.
- `expo-in-app-purchases` is deprecated; raw `react-native-iap` means owning receipt validation, renewal tracking, and grace-period logic — weeks of error-prone work.
- Cost: free under $2.5k/mo tracked revenue, then ~1%.

> ⚠️ **Reconciliation gotcha — design for it up front.** `entitlements` is one row per `user_id` (upsert on conflict). If both Stripe (web) and RevenueCat (mobile) write to it, a Stripe `subscription.deleted` could downgrade a user who still has an active IAP sub (and vice-versa). Pick one:
> - **(Simplest, recommended v1):** mobile purchases go *only* through RevenueCat; Stripe only for web. Add a `provider text` column; a webhook only downgrades if it owns the active entitlement.
> - **(Cleanest long-term):** make RevenueCat the single source of truth for all billing (it can ingest Stripe via RC Web Billing) and retire the direct `stripe-webhook → entitlements` write.

### Step 3a — Write the RFC first
Create `docs/RFCs/RFC-012-In-App-Purchases.md` covering: provider choice (RevenueCat), the reconciliation model above, the `entitlements` schema change, the new `revenuecat-webhook` edge function, the client purchase flow replacing `useSubscription.subscribe()`, and the **"Restore Purchases"** requirement (iOS mandates it). Use the `/plan` skill against it.

### Step 3b — Store + RevenueCat setup (config, no code)
1. **App Store Connect** → create the auto-renewable subscription product (e.g. `lumi_premium_monthly`, $9.99) + subscription group. Generate an **App Store Connect API key** (in-app purchase).
2. **Google Play** → create the subscription + a **service account** with Play Developer API access.
3. **RevenueCat dashboard** → create project → add iOS + Android apps → paste store credentials → create an **Entitlement** `premium` → an **Offering** with monthly/annual packages mapped to the store products. Copy the **public SDK API keys** (one per platform).

### Step 3c — Client integration (requires a **dev build**, not Expo Go)
```bash
npx expo install react-native-purchases react-native-purchases-ui
```
Store the public keys in `app.config.ts → extra` from `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` (same pattern as the Stripe key). Configure once, after auth, keyed to the **Supabase user id** so the webhook maps back to `entitlements`:
```ts
import Purchases from "react-native-purchases";
import { Platform } from "react-native";

Purchases.configure({
  apiKey: Platform.OS === "ios" ? RC_IOS_KEY : RC_ANDROID_KEY,
  appUserID: session.user.id,          // == entitlements.user_id == webhook app_user_id
});
```
Replace the body of `useSubscription.subscribe()` ([hooks/useSubscription.ts](../../hooks/useSubscription.ts)) with:
```ts
const offerings = await Purchases.getOfferings();
const pkg = offerings.current?.availablePackages[0];
const { customerInfo } = await Purchases.purchasePackage(pkg);
const isPremium = typeof customerInfo.entitlements.active["premium"] !== "undefined";
setPremium(isPremium);
```
Add a **"Restore Purchases"** settings row → `Purchases.restorePurchases()` (App Store submission requirement). Keep the Stripe PaymentSheet path only for the web build, or remove it from mobile per the reconciliation choice.

### Step 3d — Edge function + reconciliation (server-side scaffold already committed)
The server-side foundation is **already in the repo** — remaining work is apply / deploy / configure:

| Already committed | Remaining |
|---|---|
| `lumi-news-digest/supabase/functions/revenuecat-webhook/index.ts` (shared-secret auth, grant/revoke mapping, `provider='revenuecat'`, reuses `syncCreditsLimit`) | `supabase functions deploy revenuecat-webhook --no-verify-jwt` |
| Migration `…/migrations/20260604120000_entitlements_provider.sql` (adds `entitlements.provider`) | Apply via `supabase db push` (or dashboard) |
| `stripe-webhook` made provider-aware (stamps `provider='stripe'`, won't downgrade a `revenuecat`-owned row) | Re-deploy `stripe-webhook` |
| RFC-012 reconciliation model | RevenueCat dashboard → Integrations → Webhook → URL `…/functions/v1/revenuecat-webhook`, Authorization header = secret; `supabase secrets set REVENUECAT_WEBHOOK_SECRET=…` |

After applying the migration, **re-copy** the entitlements type into `types/supabase.ts` per the manual-copy rule (mobile only `select`s `tier`, so reads are unaffected, but keep types in sync).

**Done when:** a sandbox purchase on a real device flips `entitlements.tier` to `premium` (provider `revenuecat`) via the webhook, premium features unlock, "Restore" re-grants on a fresh install, and a Stripe cancel does NOT downgrade a `revenuecat`-owned entitlement.

---

## §4 — Closed beta (1–2 weeks, gate before public launch)

Only meaningful **after** Sentry (§1) is live — the point is watching real telemetry.

1. **Build & distribute:** `eas build --profile preview` → TestFlight (iOS) + Play **Internal testing** track (already configured in [eas.json](../../eas.json) `submit.production.android.track: "internal"`). Use **sandbox/test** Stripe + RevenueCat keys for the beta.
2. **Recruit 20–50 real testers** on a mix of devices — explicitly include 2–3 **low-end Android** phones (the `generate-digest` 60s-timeout risk and cold-start perf only surface there).
3. **Watch daily, for real:**
   - Sentry: crash-free session rate (target **>99%**), top issues, cold-start crashes.
   - Full money path on device: purchase → `entitlements` flips → premium unlocks → cancel → downgrades. Both Stripe (if kept) and RevenueCat.
   - Push: token registration success, deep-link open → correct screen.
4. **Exit criteria:** crash-free >99% for 5 consecutive days, zero unresolved P0/P1 in Sentry, the purchase+restore+cancel loop verified on both platforms, and no edge-function 5xx spikes in `supabase functions logs`.

---

## §5 — RFC-013 Bites Digest Mode (feature deploy + QA)

Code is fully implemented and green (typecheck/lint/183 tests/iOS export). Remaining work is **apply migrations → deploy the function → device QA**. Spec: [RFC-013](../RFCs/RFC-013-Bites-Digest-Mode.md); plan: [bites-digest-mode-plan.md](../plans/bites-digest-mode-plan.md).

### 5.1 Apply migrations (from `lumi-news-digest/`)
```bash
supabase db push   # applies user_preferences.digest_style + digests hook/fun_fact columns
```
Migrations: `20260605120000_user_preferences_digest_style.sql`, `20260605120100_digests_bites_extras.sql`.
If managed via dashboard, paste both files into the SQL editor instead.

### 5.2 Re-copy DB types
After the migration, regenerate/copy `types/supabase.ts` (add `digest_style` to `user_preferences` and `hook_text`/`fun_fact`/`fun_fact_source_url` to `digests`). The mobile client currently reads these via casts (column exists; type lags), so the app works either way — this is hygiene to drop the casts.

### 5.3 Deploy the generation function
```bash
supabase functions deploy generate-digest   # now accepts `style: 'bites'`
```
> Daily-only by design: a `style:'bites'` request with `digest_type:'weekly'` is ignored and renders standard. Bites forces the free `casual` tone (never the premium `witty`), so no entitlement change.

### 5.4 Manual on-device QA (needs a dev build — Bites UI can't be verified headlessly)
Run `eas build --profile development` (or `npm run ios`/`android` with a dev client), then:
1. Home feed shows a **"Briefing / Bites"** toggle. Tap **Bites** → feed switches to the compact view; haptic fires.
2. Kill + relaunch the app → it **opens in Bites** (persistence via `user_preferences.digest_style` → `useAuth` hydration).
3. Tap **"Generate today's Bites"** → after generation, the digest shows **"Today's number"** (hook), 1–3 `BiteCard`s (headline → The Gist → Why it matters), **"Also worth a bite"** quick-hits, and **"Today's morsel"** (fun fact) when present.
4. Tap a `BiteCard` → opens `/story/[id]` with full citations.
5. Confirm **no sensational headlines** (sanitizer) and that a fun fact only appears **with** a source link.
6. Toggle back to **Briefing** → standard feed returns unchanged.

**Done when:** the toggle persists across restart, a generated Bites digest renders all four sections, and story navigation + the sanitizer behave as above.

---

## Tracking checklist

- [ ] §0 `notifications` RLS INSERT pins `user_id = auth.uid()`
- [ ] §1 Sentry installed, wrapped, DSN + auth token in EAS secrets, placeholder removed from `eas.json`
- [ ] §1 Test crash visible in Sentry, source-mapped, no PII
- [ ] §2 `stripe-webhook` deployed `--no-verify-jwt` + endpoint registered + secrets set
- [ ] §2 Real cancel flips `entitlements.tier` in seconds
- [x] §3a RFC-012 written
- [ ] §3b Store products + RevenueCat project/entitlement/offering configured
- [x] §3c Client scaffold committed: `lib/revenuecat.ts` wrapper, `providers/RevenueCatProvider.tsx` (wired into `app/_layout.tsx`), `useSubscription` migrated to IAP (`subscribe`/`restore`), RC keys in `app.config.ts extra` — typechecks/lints with the package absent
- [ ] §3c Run `npx expo install react-native-purchases react-native-purchases-ui` + set `EXPO_PUBLIC_RC_IOS_KEY`/`EXPO_PUBLIC_RC_ANDROID_KEY`
- [x] §3c "Restore Purchases" Settings row added ([app/(tabs)/settings.tsx](../../app/(tabs)/settings.tsx))
- [x] §3d `revenuecat-webhook` function + `entitlements.provider` migration + provider-aware `stripe-webhook` committed
- [ ] §3d Migration applied (`supabase db push`); both webhooks deployed; `REVENUECAT_WEBHOOK_SECRET` set; RevenueCat webhook registered
- [ ] §3d `types/supabase.ts` re-copied after migration
- [ ] §3 Sandbox purchase flips entitlement; Restore works on fresh install; Stripe cancel doesn't downgrade a RevenueCat-owned row
- [ ] §4 Closed beta meets all exit criteria
- [x] §5 RFC-013 Bites: code implemented + gates green (typecheck/lint/183 tests/iOS export)
- [ ] §5 Migrations applied (`supabase db push`) + `types/supabase.ts` re-copied
- [ ] §5 `generate-digest` deployed (accepts `style:'bites'`)
- [ ] §5 On-device QA: toggle persists, Bites digest renders all four sections, story nav + sanitizer OK
