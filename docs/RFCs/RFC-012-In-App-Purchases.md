# RFC-012: In-App Purchases (App Store / Play Compliance)

**ID:** RFC-012
**Title:** Native In-App Purchases via RevenueCat
**Priority:** Must Have (launch blocker for store approval)
**Complexity:** High
**Features:** F023 (Premium subscription)
**Predecessors:** RFC-007 (Stripe webhook → `entitlements` pattern this mirrors)
**Successors:** —

---

## Summary

The mobile app currently sells the Premium subscription through Stripe PaymentSheet (`create-checkout` `mode: "payment_sheet"`). Apple App Store and Google Play **require native IAP** for digital subscriptions consumed in-app — a Stripe-only flow is a near-certain rejection. This RFC adds native IAP via **RevenueCat** (`react-native-purchases`), reusing the existing `entitlements` table as the single canonical entitlement store, with a `revenuecat-webhook` edge function that mirrors `stripe-webhook`.

Scope: client purchase + restore flow, RevenueCat configuration, a new edge function, and an `entitlements` schema change for cross-provider reconciliation.

---

## Why RevenueCat (decision)

| Option | Verdict |
|---|---|
| **RevenueCat (`react-native-purchases`)** ✅ | Wraps StoreKit 2 + Play Billing, does server-side receipt validation, gives a webhook that maps onto `entitlements` exactly like `stripe-webhook`. ~1 new edge function. Free < $2.5k/mo tracked revenue, then ~1%. |
| Raw `react-native-iap` | Reject — owning receipt validation, renewal tracking, grace periods is weeks of error-prone work. |
| `expo-in-app-purchases` | Reject — deprecated. |

---

## Entitlement reconciliation (design up front)

`entitlements` is one row per `user_id` (upsert on conflict, see `stripe-webhook`). If both Stripe (web) and RevenueCat (mobile) write to it, a Stripe `subscription.deleted` could downgrade a user who still has an active IAP sub, and vice-versa.

**v1 model (chosen):** mobile purchases go **only** through RevenueCat; Stripe remains for the web app only. Add a `provider` column so each webhook only downgrades entitlements it owns.

```sql
-- migration: add provider to entitlements
alter table public.entitlements
  add column if not exists provider text not null default 'stripe'
    check (provider in ('stripe', 'revenuecat', 'manual'));
```

Reconciliation rule (both webhooks):
- **Grant** (active): upsert `{ tier: 'premium', provider: <this provider> }`.
- **Revoke** (expired/cancelled): set `tier = 'free'` **only if** the current row's `provider` is this provider (or `manual` is never auto-touched). If another provider owns an active entitlement, leave it.

> Long-term cleaner path (out of scope for v1): make RevenueCat the single source of truth for all billing (it can ingest Stripe via RC Web Billing) and retire the direct `stripe-webhook → entitlements` write. Documented as a follow-up.

---

## Architecture

```
iOS/Android purchase
  → StoreKit2 / Play Billing  (native, via react-native-purchases)
    → RevenueCat backend  (receipt validation, renewal tracking)
      → revenuecat-webhook edge fn  ──upsert──▶  entitlements (provider='revenuecat')
                                                      │
client: Purchases.purchasePackage()                   ▼
  → customerInfo.entitlements.active['premium']   check-subscription / useAuth → isPremium
```

RevenueCat is configured with `appUserID = supabase user id`, so the webhook's `event.app_user_id` maps directly to `entitlements.user_id`.

---

## Store + RevenueCat setup (config, no code)

1. **App Store Connect** — auto-renewable subscription `lumi_premium_monthly` ($9.99) + subscription group; generate an **App Store Connect API key** (in-app purchase).
2. **Google Play** — subscription product + **service account** with Play Developer API access.
3. **RevenueCat** — project → add iOS + Android apps → paste store credentials → **Entitlement** `premium` → **Offering** `default` with monthly (and optional annual) packages mapped to store products. Copy the **public SDK keys** (one per platform).

---

## Client changes

### Install (requires a dev build — not Expo Go)
```bash
npx expo install react-native-purchases react-native-purchases-ui
```

### Config (`app.config.ts → extra`)
```ts
revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY,
revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY,
```

### Configure once after auth (e.g. in `hooks/useAuth.ts` sync, or a dedicated provider)
```ts
import Purchases from "react-native-purchases";
import { Platform } from "react-native";

Purchases.configure({
  apiKey: Platform.OS === "ios" ? RC_IOS_KEY : RC_ANDROID_KEY,
  appUserID: session.user.id, // == entitlements.user_id == webhook app_user_id
});
```

### Migrate `hooks/useSubscription.ts`
Replace the Stripe PaymentSheet body of `subscribe()` with:
```ts
const offerings = await Purchases.getOfferings();
const pkg = offerings.current?.availablePackages[0];
if (!pkg) throw new Error("No subscription package available");
const { customerInfo } = await Purchases.purchasePackage(pkg);
const isPremium = typeof customerInfo.entitlements.active["premium"] !== "undefined";
setPremium(isPremium);
```
Handle `e.userCancelled` silently (matches current PaymentSheet cancel handling).

### Restore Purchases (App Store requirement)
Add a Settings row → `await Purchases.restorePurchases()` → re-derive `isPremium` from `customerInfo.entitlements.active['premium']`.

### Stripe on mobile
Remove the PaymentSheet path from mobile (keep `create-checkout` for the web app), or leave it behind a web-only guard. Per the reconciliation model, mobile entitlements come only from RevenueCat.

---

## Server changes — `revenuecat-webhook` edge function

New function `lumi-news-digest/supabase/functions/revenuecat-webhook/index.ts` (scaffold committed alongside this RFC). Mirrors `stripe-webhook`:
- Verifies a shared secret from RevenueCat's configurable `Authorization` header (`REVENUECAT_WEBHOOK_SECRET`).
- Maps event `type` → grant/revoke, upserts `entitlements` with `provider='revenuecat'`, reuses `syncCreditsLimit`.
- Deploy with `--no-verify-jwt` (RevenueCat is not a Supabase JWT caller; the function does its own auth).

Secrets:
```bash
supabase secrets set REVENUECAT_WEBHOOK_SECRET=<value-set-in-revenuecat-dashboard>
supabase functions deploy revenuecat-webhook --no-verify-jwt
```
RevenueCat → Integrations → Webhooks → URL `…/functions/v1/revenuecat-webhook`, Authorization header = the same secret.

---

## Acceptance criteria

- [ ] `entitlements.provider` column added; existing rows backfilled to `'stripe'`
- [ ] Sandbox purchase on a real iOS device flips `entitlements.tier` → `premium` (provider `revenuecat`) via the webhook
- [ ] Sandbox purchase on a real Android device does the same
- [ ] Premium features unlock after purchase; `useAuth`/`check-subscription` reflect it
- [ ] "Restore Purchases" re-grants premium on a fresh install
- [ ] Subscription expiration (sandbox accelerated renewal) flips tier → `free`
- [ ] A Stripe `subscription.deleted` does NOT downgrade a user whose active entitlement provider is `revenuecat`
- [ ] Webhook rejects requests without the correct `Authorization` secret (401)
- [ ] App Store + Play review passes with IAP present

---

## Edge cases

- **TRANSFER events:** RevenueCat can move a subscription between `app_user_id`s (e.g. restore on a new account). Handle by re-keying on the event's current `app_user_id`.
- **BILLING_ISSUE:** keep premium during the grace period; do not downgrade.
- **CANCELLATION:** user disabled auto-renew but retains access until expiration — keep premium; downgrade only on `EXPIRATION`.
- **Sandbox vs production:** webhook payload includes `environment`; optionally branch logging, but entitlement logic is identical.
- **Anonymous → identified:** always `Purchases.configure({ appUserID })` with the Supabase id; avoid anonymous IDs so the webhook can map to a user.

---

## Security considerations

- The shared-secret check is the only auth on the webhook — store it as a Supabase secret, never in code.
- Never trust the client `customerInfo` for server entitlement decisions — `entitlements` (written by the webhook) remains canonical, consistent with [PAYMENT_ENTITLEMENT.md §3](../PAYMENT_ENTITLEMENT.md).
- Public RevenueCat SDK keys are client-visible by design (like the Stripe publishable key); receipt validation happens on RevenueCat's servers.
