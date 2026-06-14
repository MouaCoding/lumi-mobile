# Payment & Entitlement System

**Status:** Living document — update whenever billing logic, tier rules, or enforcement points change.
**Owner:** Mobile team (shared backend with web at `../`).
**Related:** [PRD.md §10.7, §10.9, §23](PRD.md) · [RFCs/RFC-007-Stripe-Webhook.md](RFCs/RFC-007-Stripe-Webhook.md) · [architecture.md §10](architecture.md)

---

## 1. Purpose

Every paid surface in the Lumi mobile app must be gated by a single, verifiable entitlement check. This document is the contract that defines:

1. **What** counts as Free vs. Premium (per PRD §23).
2. **Where** the tier value lives (source of truth).
3. **How** every gated feature must enforce it (client + server).
4. **When** entitlement state changes (purchase, cancel, refund, expiry).
5. **What is still missing** and must be closed before launch.

Nothing in the app may unlock a Premium feature without going through one of the enforcement points listed in §5.

---

## 2. Tier matrix (mobile)

Maps each capability to the tier required and the enforcement point. **If a row has no enforcement, it is a launch blocker.**

| Capability | Free | Premium | Client enforcement | Server enforcement |
|---|---|---|---|---|
| Topic count cap (max selected categories) | **3** | **9** | [components/TopicSelector.tsx:33](../components/TopicSelector.tsx#L33) (onboarding + `app/settings/topics.tsx`) | RLS / `user_preferences` trigger — **MISSING** (see §7) |
| Topic selection in main Settings tab pills | 3 | 9 | [app/(tabs)/settings.tsx:319](../app/(tabs)/settings.tsx#L319) — **MISSING cap** (see §7) | Same as above |
| Premium tones (Analytical, Optimistic, Direct) | locked | unlocked | [components/ToneCard.tsx:18](../components/ToneCard.tsx#L18) and [app/(tabs)/settings.tsx:362](../app/(tabs)/settings.tsx#L362) | `generate-digest` should refuse premium tone for Free — **MISSING** (see §7) |
| Daily digest | ✓ | ✓ | n/a | n/a |
| Multiple delivery times per day | 1 | many | Schedule editor — **NOT BUILT** (single `deliveryTime` field in `UserPreferences`) | — |
| Weekly deep dive | per PRD Open Q #3 (assume Premium-gated until decided) | ✓ | **NOT ENFORCED** — currently a free toggle in onboarding/settings | `generate-digest` should refuse weekly job for Free tier |
| Cross-topic insight cards | hidden | shown | Filter in feed render — **NOT ENFORCED** today | Block generation in `generate-digest` |
| Opposing-views / deeper synthesis blocks | hidden | shown | Same | Same |
| Historical digest archive depth | 30 days | 90+ days | `useDigests` query filter — **MISSING `gte('created_at', cutoff)`** | RLS policy on `digests` should also cap |
| AI chat (per-digest, per-story) | limited by **AI credit meter** | 200/mo | [hooks/useCredits.ts](../hooks/useCredits.ts) · meter at [app/(tabs)/settings.tsx:287](../app/(tabs)/settings.tsx#L287) | `chat` / `chat-digest-config` should decrement credits before streaming — verify in parent repo |
| Priority sources | filtered set | full set | n/a (server-side ranking) | `generate-digest` source registry filter — verify in parent repo |
| Branding footer in delivered digest | shown | hidden | Email/push template render | Same |

**Read this column:** any row marked **MISSING** or **NOT ENFORCED** is a gap closed in §7.

---

## 3. Source of truth

**Tier is determined in exactly one place:**

```
Stripe (subscription status)
   │  ── webhook ──▶  supabase.entitlements (tier: 'free' | 'premium')   ← canonical
   │
   └── check-subscription edge fn ───┐
                                     ▼
              hooks/useAuth.ts ── setPremium(true|false) ──▶  Zustand isPremium
                                                                    │
                                                                    ▼
                                                       components read isPremium
```

- **DB canonical:** `entitlements.tier` — written by:
  - `create-checkout` (initial success path) via `setPremium(true)` in mobile after `check-subscription` returns,
  - `stripe-webhook` ([RFC-007](RFCs/RFC-007-Stripe-Webhook.md)) on every Stripe state change.
- **Edge function authority:** `check-subscription` (parent repo) — calls Stripe, upserts `entitlements`, returns `{ tier }`.
- **Mobile cache:** `useAppStore.isPremium` ([lib/store.ts:25](../lib/store.ts#L25)) — set by [hooks/useAuth.ts:129](../hooks/useAuth.ts#L129) on every auth-state change, with a 5-minute TTL via `subscriptionLastCheckedAt` to avoid pounding Stripe.
- **TTL bust:** [hooks/useSubscription.ts:80](../hooks/useSubscription.ts#L80) calls `check-subscription` immediately after a successful PaymentSheet to flip the user without waiting for the TTL.

**Mobile must never trust a value computed only on the client.** A user with `isPremium = false` in their local store but `entitlements.tier = 'premium'` in the DB is a stale cache, not a downgrade — the next `check-subscription` round trip will correct it.

---

## 4. Purchase flow

### 4.1 Today — Stripe PaymentSheet (web reuse)

```
User taps Upgrade (settings tab or Paywall modal)
   │
   ▼
hooks/useSubscription.ts → supabase.functions.invoke('create-checkout', { mode: 'payment_sheet' })
   │
   ▼
Edge fn returns { clientSecret, ephemeralKey, customerId }
   │
   ▼
@stripe/stripe-react-native PaymentSheet.initPaymentSheet → presentPaymentSheet
   │
   ▼  (on success)
hooks/useSubscription.ts → check-subscription → setPremium(true) + bust TTL
   │
   ▼
Stripe → stripe-webhook (RFC-007) → entitlements upsert (real-time, server-truth)
```

Reference: [hooks/useSubscription.ts:22](../hooks/useSubscription.ts#L22), [architecture.md §10](architecture.md).

### 4.2 Refund / cancel / downgrade

- Webhook (RFC-007) flips `entitlements.tier` to `'free'`.
- Mobile sees the change on the next `check-subscription` call:
  - cold start (`useAuth` sync),
  - background → foreground (TanStack Query refetch),
  - or 5-minute TTL expiry.
- For an immediate flip, surface a "Restore" or "Refresh" button that bypasses the TTL — **NOT BUILT** today.

### 4.3 Open billing question — App Store IAP

[PRD §10.9 Open Billing Question #1](PRD.md#L492). Apple and Google policies require **native IAP** for digital subscriptions consumed in the app. Stripe-only flow likely violates those rules. Two paths:

| Option | Pros | Cons |
|---|---|---|
| **(A) Native IAP via `react-native-iap` or `expo-in-app-purchases`** | Compliant. Familiar UX. | Two billing systems to reconcile; entitlements table must accept IAP receipts via a new webhook. |
| **(B) Reader app / link-out (Apple's "External Link Account Entitlement")** | Single billing system. | Restricted approval, limited categories, friction-y UX. |

**Recommendation:** assume (A) is required for App Store approval. Spec the IAP-receipt-validation edge function as a follow-up RFC before submission.

---

## 5. Enforcement points — required pattern

Every gated feature must follow this exact pattern. Pick the smallest one that applies.

### 5.1 Client gate (UX friction at the moment of use)

```tsx
const isPremium = useAppStore((s) => s.isPremium);
const [showPaywall, setShowPaywall] = useState(false);

const onTryPremiumFeature = () => {
  if (!isPremium) { setShowPaywall(true); return; }
  doTheThing();
};

return <>
  <Button onPress={onTryPremiumFeature} />
  <Paywall visible={showPaywall} reason="topic-limit" onDismiss={() => setShowPaywall(false)} />
</>;
```

Use [components/ui/Paywall.tsx](../components/ui/Paywall.tsx) — never raise a generic `Alert.alert("Premium", ...)` (today's pattern at [app/(tabs)/settings.tsx:362](../app/(tabs)/settings.tsx#L362) is a regression — fix in §7).

### 5.2 Query gate (don't render what the user can't have)

```tsx
const { data: digests } = useDigests({
  // Premium gets 90 days, Free gets 30
  sinceDays: isPremium ? 90 : 30,
});
```

The query itself enforces, so a Free user with a stale `isPremium = true` local cache still cannot read Premium data because RLS / the edge function rejects it.

### 5.3 Server gate (the only one that matters)

**Edge functions must independently verify entitlement.** Sample pattern for `generate-digest` (parent repo):

```ts
// supabase/functions/generate-digest/index.ts
const { data: { user } } = await supabase.auth.getUser(token);
const { data: entitlement } = await supabase
  .from('entitlements')
  .select('tier')
  .eq('user_id', user.id)
  .maybeSingle();
const isPremium = entitlement?.tier === 'premium';

if (job.kind === 'weekly_deep_dive' && !isPremium) {
  return new Response('Premium required', { status: 402 });
}
if (job.tone in PREMIUM_TONES && !isPremium) {
  return new Response('Premium tone requires upgrade', { status: 402 });
}
```

**Status 402 (Payment Required)** is the convention — the mobile client can intercept and pop the `Paywall`.

---

## 6. AI credit system (Free-tier metering)

Independent of Premium subscription. Tracks AI chat usage for Free users (and gives Premium a higher cap).

- Table: `user_credits` ({ `credits_used`, `credits_limit`, `reset_at` })
- Hook: [hooks/useCredits.ts](../hooks/useCredits.ts) (TanStack Query, 1-min staleTime)
- Store: `useAppStore.creditsUsed / creditsLimit / creditsResetAt` ([lib/store.ts:37](../lib/store.ts#L37))
- UI: meter at [app/(tabs)/settings.tsx:287](../app/(tabs)/settings.tsx#L287); when `creditsRemaining === 0`, copy reads "No credits left · upgrade for 200/month".
- Server: every AI-chat-style edge function (`chat`, `chat-digest-config`, etc.) **must decrement before streaming**. Verify in parent repo.

Defaults: 10/mo Free, 200/mo Premium (matches the settings tab copy at line 313).

---

## 7. Known gaps (must close before launch)

Each item is something the system advertises but does not actually enforce.

| Gap | Where | Risk | Fix |
|---|---|---|---|
| **Settings tab topic pills have no cap** | [app/(tabs)/settings.tsx:319-350](../app/(tabs)/settings.tsx#L319-L350) | Free user can quietly add 9+ topics; the cap is only enforced in onboarding & `/settings/topics`. | Route the pill picker through `TopicSelector` or add the same `isPremium ? 9 : 3` check inline + open `Paywall`. |
| **No server-side topic-count check** | `user_preferences` writes via [lib/userPreferences.ts](../lib/userPreferences.ts) | A client bypass writes >3 topics for a Free user. | Postgres trigger or RLS policy: reject `selected_topics` length > 3 unless `entitlements.tier = 'premium'`. |
| **Premium tone gate is `Alert.alert`, not `Paywall`** | [app/(tabs)/settings.tsx:362-365](../app/(tabs)/settings.tsx#L362-L365) | Inconsistent UX; no upgrade CTA path. | Use `<Paywall reason="premium-tone" />` — same as `ToneCard`. |
| ~~**No tier check in `generate-digest`**~~ ✅ **RESOLVED (2026-06-04)** | `lumi-news-digest/supabase/functions/generate-digest/index.ts` | — | §5.3 pattern is implemented: weekly + premium tones (`professional`/`witty`/`empathetic`) return HTTP 402 `premium_required` for non-premium, non-service-role callers. |
| **No archive depth cap** | [hooks/useDigests.ts](../hooks/useDigests.ts) | Free user gets unlimited history; PRD says 30/90 days. | Pass `sinceDays` based on `isPremium`; mirror with an RLS predicate. |
| **Weekly deep dive is a free toggle** | [app/(onboarding)/schedule.tsx](../app/(onboarding)/schedule.tsx), [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) | Resolve PRD Open Q #3, then either lock the toggle for Free or delete this row. | Decision needed → implementation. |
| **No IAP path** ⏳ **SPEC'D** | Whole purchase flow | App Store/Play rejection risk. | Now specified in [RFC-012](RFCs/RFC-012-In-App-Purchases.md) (RevenueCat + `revenuecat-webhook` + `entitlements.provider`). Execution steps in [runbooks/pre-launch-playbook.md §3](runbooks/pre-launch-playbook.md). |
| **Webhook coded, verify deployed** | `stripe-webhook` function exists in `lumi-news-digest/supabase/functions/` (RFC-007 implemented); deployment + Stripe dashboard registration unverified | Until deployed, cancellations only reflect after 5-min TTL or app restart. | Confirm `supabase functions deploy stripe-webhook` + webhook endpoint registered in Stripe. |
| **No "Restore purchases"** | settings tab | iOS submission requirement when IAP ships. | Add a Settings row calling `check-subscription` + (when IAP exists) `getAvailablePurchases()`. |
| **Cross-topic insight & opposing-views blocks render unconditionally** | feed components | Free user sees Premium-only content. | Wrap render in `{isPremium && ...}` and gate generation server-side. |

---

## 8. Test plan (entitlement-specific)

Adds to [RFC-009](RFCs/RFC-009-Unit-Test-Suite.md).

- **Unit:** `useSubscription.subscribe()` — happy path, user cancel (`PaymentSheetError.Canceled`), init error, missing `clientSecret`.
- **Unit:** `useAuth` sync — TTL respected; cache busted after a successful `subscribe`.
- **Unit:** `TopicSelector` — cap at 3 for Free, 9 for Premium; `Paywall` opens on the 4th tap; selected count never exceeds cap.
- **Unit:** `ToneCard` — premium tones tap-through opens `Paywall`, never mutates state.
- **Integration (jest + msw):** `check-subscription` returning `{ tier: 'free' }` flips `isPremium` to `false`; webhook downgrade path.
- **E2E (later):** purchase → premium feature unlocks; cancel via customer portal → premium feature locks within one app restart.

---

## 9. Operations

- **Stripe product:** `prod_UHThJAJLrSCjt8`, price $9.99/mo (see [CODEBASE_DEVELOPMENT_BRIEF.md:51](../CODEBASE_DEVELOPMENT_BRIEF.md#L51)).
- **Annual SKU:** not created yet — PRD §10.9 mentions ~20% annual discount; add as a separate Stripe price and a UI toggle in the Paywall when ready.
- **Customer portal:** `customer-portal` edge function returns a Stripe-hosted URL; opened via `Linking.openURL` from [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx).
- **Refunds / disputes:** handled in the Stripe dashboard; webhook will downgrade automatically.
- **Manual override:** an admin can `UPDATE entitlements SET tier = 'premium' WHERE user_id = ...` for comped accounts — webhook will not overwrite as long as the corresponding Stripe subscription is `active`.

---

## 10. Change log

| Date | Change |
|---|---|
| 2026-05-31 | Initial doc. Captures current state, identifies §7 gaps, lays out the §5 enforcement pattern. |
| 2026-06-04 | Verified `generate-digest` tier gate is implemented (§7 resolved). `stripe-webhook` exists/coded. IAP path now spec'd in RFC-012 (RevenueCat) with `entitlements.provider` reconciliation; `stripe-webhook` + `revenuecat-webhook` made provider-aware. |
