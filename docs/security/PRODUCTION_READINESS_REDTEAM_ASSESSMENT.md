# Lumi Mobile — Red-Team Security Assessment & Production Readiness Plan

**Classification:** Internal / Confidential
**Scope:** Expo / React Native client at `lumi-mobile/` + shared Supabase backend (`artjvjteengcypxngkgw`) and Stripe billing.
**Date:** 2026-06-03
**Assessors (roles):** Principal Security Engineer · Staff Mobile Architect · DevSecOps Engineer · Production Readiness Reviewer
**Method:** Static source review of the committed repository, architecture/RFC docs, EAS build config, and the documented backend contract. The edge functions themselves live in the parent web project (`../supabase/functions/`) and are **not present on disk in this repo** — findings about them are derived from the documented contract (`docs/architecture.md`, `docs/RFCs/RFC-006`, `docs/PAYMENT_ENTITLEMENT.md`) and the client call sites, and are marked `[BACKEND-UNVERIFIED]` where they could not be confirmed against source.

> **Bottom line up front (original audit):** **NOT READY FOR PRODUCTION.** Two launch-blocking issues dominated: (1) auth session tokens persisted in **plaintext AsyncStorage** instead of the secure keychain the docs claim, and (2) — *as later corrected* — the AI/generation edge functions and premium entitlements appeared to be enforced client-side only.
>
> **⚠️ Correction after backend verification (2026-06-04):** Issue (2) was **over-stated**. The edge functions (`../supabase/functions/`, i.e. `lumi-news-digest/supabase/functions/`) were not on disk during the first pass and were assessed from stale RFC *plans*. On verification they are **already hardened**: `chat`/`notification-ai`/`generate-digest` enforce `validateAuth`, `chat` consumes AI credits, `ingest` is service-role-only, `generate-digest` already implements the PAYMENT_ENTITLEMENT §5.3 tier gate (HTTP 402 `premium_required`), and a `stripe-webhook` function exists. The true launch-blocker was **(1) plaintext tokens**, now fixed. See the [Remediation Status](#remediation-status-2026-06-04) section immediately below, which supersedes the per-finding severities in Phases 1–2 where they conflict.

---

## Table of Contents

1. [Phase 1 — Architecture Risk Report](#phase-1--architecture-risk-report)
2. [Phase 2 — Red Team Security Assessment](#phase-2--red-team-security-assessment)
3. [Phase 3 — Production Readiness Scorecard](#phase-3--production-readiness-scorecard)
4. [Phase 4 — Production Deployment Plan](#phase-4--production-deployment-plan)
5. [Phase 5 — Top 20 Attack Scenarios](#phase-5--top-20-attack-scenarios)
6. [Phase 6 — Executive Summary](#phase-6--executive-summary)
7. [Appendix A — Dependency Audit](#appendix-a--dependency-audit)
8. [Appendix B — Deployment Architecture Diagram](#appendix-b--deployment-architecture-diagram)

---

## Remediation Status (2026-06-04)

This section records what was actually fixed/verified after the audit. **Where it conflicts with the original severities in Phases 1–6, this section is authoritative.**

| ID | Original | Status | What changed |
|---|---|---|---|
| **A-1 / CS-1** Plaintext token storage | 🔴 Critical | ✅ **FIXED** | New [lib/secureStorageAdapter.ts](../../lib/secureStorageAdapter.ts) (chunked SecureStore) + [lib/supabase.ts](../../lib/supabase.ts) now uses it; AsyncStorage only in Expo Go dev. 7 unit tests in [lib/__tests__/secureStorageAdapter.test.ts](../../lib/__tests__/secureStorageAdapter.test.ts). |
| **A-2** "Server-side authz unshipped" | 🔴 Critical | ⬇️ **CORRECTED → Not a finding** | Verified `validateAuth` on `chat`/`notification-ai`/`generate-digest`; service-role gate on `ingest`; credit metering in `chat`. Over-stated due to off-disk functions. |
| **A-3 / CS-2** Hardcoded/duplicated anon key | 🟠 High | ✅ **FIXED** | Centralized in [lib/config.ts](../../lib/config.ts); `supabase.ts` + `stream-chat.ts` import it; overridable via `EXPO_PUBLIC_SUPABASE_*` ([app.config.ts](../../app.config.ts)). |
| **A-4** RLS-only reads | 🟠 High | ✅ **FIXED** | `useStory` now filters `moderation_status='approved'` + `published_at` ([useStories.ts](../../hooks/useStories.ts)); `fetchNotifications`/`fetchUnreadCount` now scope by `user_id` ([notificationService.ts](../../features/notifications/services/notificationService.ts)). |
| **A-5** No CI/CD gate | 🟠 High | ✅ **FIXED** | [.github/workflows/ci.yml](../../.github/workflows/ci.yml): typecheck/lint/test + `npm audit` + osv-scanner + gitleaks + semgrep. |
| **A-6** Webhook/observability | 🟡 Medium | 🟡 **PARTIAL** | `stripe-webhook` exists on disk (RFC-007 shipped) — verify it's deployed + Stripe-dashboard-registered. Sentry DSN still a placeholder in [eas.json](../../eas.json) → wire real DSN via EAS secret (open). |
| **A-7** Optimistic premium flip | 🟡 Medium | ✅ **FIXED** | [useSubscription.ts](../../hooks/useSubscription.ts) now sets premium only when `check-subscription` returns `tier==='premium'`. |
| **A-8** No cert pinning | 🟢 Low | ⏳ **DEFERRED** | Optional for v1 (documented residual risk). |
| **A-9** Console logs in release | 🟢 Low | ✅ **FIXED** | `babel-plugin-transform-remove-console` (excl. error/warn) in production env only ([babel.config.js](../../babel.config.js)). |
| **CS-3** Deep-link/push id trust | 🟡 Medium | ✅ **FIXED** | `isSafeId` token validation in [deepLinking.ts](../../features/notifications/utils/deepLinking.ts) + regression tests. |
| **CS-4** Client notification insert | 🟡 Medium | ✅ **MITIGATED** | UI is already `__DEV__`-gated ([NotificationSettings.tsx:160](../../features/notifications/screens/NotificationSettings.tsx#L160)) and self-stamps `user_id`. Residual: confirm `notifications` RLS INSERT has `WITH CHECK (user_id = auth.uid())`. |
| **Backend SSRF** in `ingest` | (sub-finding) | ✅ **HARDENED** | `assertSafeFeedUrl` blocks non-http(s) + private/link-local/metadata IPs; `redirect:"manual"` ([ingest/index.ts](../../../lumi-news-digest/supabase/functions/ingest/index.ts)). |

**Gates after fixes:** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm run test:ci` ✅ (178 tests, 11 suites).

**Revised verdict:** with the criticals fixed and backend authz verified, the app moves from **NOT READY** to **READY WITH CONDITIONS** — remaining conditions: wire a real Sentry DSN + EAS secrets (A-6), confirm `stripe-webhook` is deployed, resolve the App-Store **IAP** question (PAYMENT_ENTITLEMENT §4.3), and confirm the `notifications` RLS INSERT check (CS-4).

---

## Phase 1 — Architecture Risk Report

Severity legend: 🔴 Critical · 🟠 High · 🟡 Medium · 🟢 Low.

### A-1 🔴 Auth tokens persisted in plaintext (AsyncStorage), not secure storage

- **Risk Description:** [lib/supabase.ts:15-22](../../lib/supabase.ts#L15-L22) configures the Supabase client with `storage: AsyncStorage`. The access token **and the long-lived refresh token** are written to AsyncStorage, which on Android is an unencrypted SQLite file (`RKStorage`) and on iOS an unencrypted plist in the app sandbox. This directly contradicts the architecture docs, which describe a `SecureStoreAdapter` backed by the iOS Keychain / Android Keystore ([docs/architecture.md:81](../architecture.md#L81), [:88-95](../architecture.md#L88-L95)) and the CLAUDE.md "Auth/DB" section. The `expo-secure-store` plugin is still declared in [app.config.ts:35](../../app.config.ts#L35) but is unused for sessions. The in-code comment (lib/supabase.ts:10-14) documents the switch as a deliberate workaround for an Expo Go keychain hang.
- **Attack Scenario:** On a rooted Android / jailbroken iOS device, via an unencrypted device backup (`adb backup`, iTunes/Finder backup), or via any RCE/path-traversal in another app sharing the device, an attacker reads the refresh token and mints unlimited fresh access tokens — full account takeover that survives password changes until the refresh token is explicitly revoked.
- **Business Impact:** Account takeover, PII exposure (email, reading history, preferences), reputational and potential GDPR/CCPA breach-notification exposure.
- **Recommended Fix:** Restore a SecureStore-backed adapter with the documented chunking (refresh tokens exceed Android SecureStore's ~2 KB cap). Resolve the Expo Go hang by guarding SecureStore behind `Constants.executionEnvironment !== "storeClient"` and only falling back to AsyncStorage **in Expo Go dev**, never in release builds. See [F-CS-1 remediation](#cs-1--auth-tokens-in-plaintext-asyncstorage) for the concrete adapter.

### A-2 🔴 Server-side authorization is documented-but-unshipped; trust sits in the client

- **Risk Description:** The entire authorization model leans on Supabase RLS plus *planned* edge-function checks. Per [RFC-006](../RFCs/RFC-006-Edge-Function-Security.md) the `chat`, `notification-ai`, `generate-digest`, and `ingest` functions "accept unauthenticated requests" today — JWT validation is a proposal, not code. Per [PAYMENT_ENTITLEMENT.md §7](../PAYMENT_ENTITLEMENT.md) every premium gate (`generate-digest` tier check, topic-count cap, archive depth, weekly deep-dive, credit decrement) is marked **MISSING / NOT ENFORCED** server-side. The client treats `isPremium` (Zustand, [lib/store.ts:25](../../lib/store.ts#L25)) as the gate.
- **Attack Scenario:** An attacker extracts the anon key from the binary (it is hardcoded — see A-3), then `curl`s `generate-digest` / `chat` directly with a premium tone or weekly job, bypassing all client UI. A free user calls `check-subscription`-independent endpoints and consumes premium-only generation and AI credits at will.
- **Business Impact:** Unbounded AI/LLM spend (direct cost), revenue leakage (premium features for free), and denial-of-wallet.
- **Recommended Fix:** Ship RFC-006 (JWT `validateAuth` on every function) and the PAYMENT_ENTITLEMENT §5.3 server gate (402 on tier mismatch) **before** launch. Treat the client `isPremium` as UX hint only.

### A-3 🟠 Supabase URL + anon key hardcoded and duplicated in source

- **Risk Description:** The project URL and anon JWT are inlined in [lib/supabase.ts:6-8](../../lib/supabase.ts#L6-L8) **and again** in [lib/stream-chat.ts:3-5](../../lib/stream-chat.ts#L3-L5). The anon key is, by design, a public client credential — but (a) it ships in the JS bundle regardless, (b) duplication invites drift, and (c) it is only "safe" if RLS + edge-function JWT validation are airtight, which A-2 shows they are not. The anon key's `exp` is `2089` (effectively non-expiring).
- **Attack Scenario:** `npx react-native-decompiler` / `apktool` on the IPA/APK trivially recovers both values; combined with A-2 the anon key becomes an abuse key.
- **Business Impact:** Lowers the bar for every backend-abuse scenario.
- **Recommended Fix:** Centralize to a single module reading `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` from `app.config.ts → extra` (as is already done for the Stripe key, [app.config.ts:57](../../app.config.ts#L57)). This does not make the anon key secret, but it removes duplication and lets you rotate without a code edit. Real protection comes from A-2.

### A-4 🟠 Client-side reads depend entirely on RLS with no defense-in-depth

- **Risk Description:** Several reads issue unscoped queries that rely 100% on RLS for tenant isolation:
  - [features/notifications/services/notificationService.ts:29-39](../../features/notifications/services/notificationService.ts#L29-L39) selects from `notifications` with **no `user_id` filter**.
  - [hooks/useStories.ts:37-46](../../hooks/useStories.ts#L37-L46) `useStory` selects `*` by `id` only, with **no `moderation_status`/`published_at` filter** — unlike the list query at [:20-22](../../hooks/useStories.ts#L20-L22). A direct `/story/[id]` deep link to an unapproved/unpublished story would render it if RLS on `stories` permits row read by id.
- **Attack Scenario:** A single RLS policy regression (common during schema migrations — the docs warn types are a *manual copy*, [docs/SITEMAP.md Types section]) silently exposes all users' notifications or pre-moderation stories. There is no second layer to catch it.
- **Business Impact:** Mass IDOR / data exposure on a single policy mistake.
- **Recommended Fix:** Add explicit `.eq("user_id", userId)` to user-scoped queries and `.eq("moderation_status","approved").not("published_at","is",null)` to `useStory`, mirroring the list query. Defense-in-depth, not a replacement for RLS.

### A-5 🟠 No CI/CD pipeline → no automated security gate

- **Risk Description:** The only `.github` artifact is [a PR template](../../.github/pull_request_template.md); there are no GitHub Actions workflows. The testing contract in CLAUDE.md ("run typecheck && lint && test:ci after any change set") is **manual and unenforced**. There is no dependency scan, no secret scan, no SAST, no build provenance.
- **Attack Scenario:** A poisoned dependency or a committed secret reaches `main` with no gate; a regression in RLS/entitlement logic ships untested.
- **Business Impact:** Supply-chain and regression risk on every merge.
- **Recommended Fix:** Add the pipeline in [Phase 4 — CI/CD Design](#cicd-design-secure-pipeline).

### A-6 🟡 Stripe webhook + observability specced but not deployed

- **Risk Description:** [RFC-007](../RFCs/RFC-007-Stripe-Webhook.md) (real-time entitlement sync) and [RFC-008](../RFCs/RFC-008-Error-Tracking-Observability.md) (Sentry) are plans. [PAYMENT_ENTITLEMENT.md §7](../PAYMENT_ENTITLEMENT.md) confirms "No webhook in production yet." The Sentry DSN in [eas.json](../../eas.json) production env is `https://replace_me.ingest.sentry.io/replace_me`. Downgrades/cancellations only reflect after the 5-min TTL ([useAuth.ts:120-122](../../hooks/useAuth.ts#L120-L122)) or app restart.
- **Attack Scenario:** A user cancels/refunds but retains premium for the TTL window across restarts if the client never re-checks; production crashes are invisible (no telemetry).
- **Business Impact:** Revenue leakage edge cases; blind operations at launch.
- **Recommended Fix:** Ship RFC-007 and RFC-008; replace the placeholder DSN with a real project DSN injected via EAS secret.

### A-7 🟡 Optimistic premium flip before server confirmation

- **Risk Description:** [hooks/useSubscription.ts:80-83](../../hooks/useSubscription.ts#L80-L83) calls `check-subscription` but does **not await/branch on its result** — it unconditionally `setPremium(true)` and shows "Welcome to Premium" immediately after `presentPaymentSheet()` returns without error. PaymentSheet success ≠ subscription active (3DS/async methods, webhook lag).
- **Attack Scenario:** Less an attack than a correctness/UX hole, but a user can briefly hold premium state the backend never granted; with A-2 (no server gate) that brief state is fully usable.
- **Business Impact:** Revenue/UX inconsistency; reinforces A-2.
- **Recommended Fix:** Gate `setPremium` on the actual `{ tier }` returned by `check-subscription`; never derive entitlement from PaymentSheet alone.

### A-8 🟢 No TLS certificate pinning

- **Risk Description:** All traffic uses `@supabase/supabase-js` over system-trusted TLS with no pinning.
- **Attack Scenario:** On a device with a malicious/installed root CA (corporate MDM, mitmproxy), traffic — including the bearer token — is observable.
- **Business Impact:** Targeted MITM in hostile network environments.
- **Recommended Fix:** Optional for v1; if pursued, pin via `expo-build-properties` / native config against the Supabase + Stripe certs and plan a rotation runbook (pinning breakage is a self-inflicted outage risk).

### A-9 🟢 No root/jailbreak detection; debug log suppression

- **Risk Description:** No integrity/root detection. [app/_layout.tsx:24-27](../../app/_layout.tsx#L24-L27) suppresses LogBox warnings; multiple `console.error/warn` paths exist (e.g. [useAuth.ts:197](../../hooks/useAuth.ts#L197)). No secrets are logged (good), but verbose logs persist in release unless stripped.
- **Recommended Fix:** Strip `console.*` in production via `babel-plugin-transform-remove-console`; optionally add a soft root/jailbreak signal for high-value flows.

---

## Phase 2 — Red Team Security Assessment

### Mobile App — Client Side

#### CS-1 🔴 Auth tokens in plaintext AsyncStorage
Covered in [A-1](#a-1--auth-tokens-persisted-in-plaintext-asyncstorage-not-secure-storage). **Remediation (concrete adapter):**

```ts
// lib/supabase.ts — restore secure storage with Expo Go fallback
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

const CHUNK = 1900; // Android SecureStore caps ~2KB; refresh tokens exceed it
const isExpoGo = Constants.executionEnvironment === "storeClient";

const SecureStoreAdapter = {
  async getItem(key: string) {
    const countRaw = await SecureStore.getItemAsync(`${key}_chunks`);
    if (!countRaw) return null;
    const count = parseInt(countRaw, 10);
    let out = "";
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}_chunk_${i}`);
      if (part == null) return null;        // corrupt — force re-auth
      out += part;
    }
    return out;
  },
  async setItem(key: string, value: string) {
    const chunks = value.match(new RegExp(`.{1,${CHUNK}}`, "g")) ?? [];
    await SecureStore.setItemAsync(`${key}_chunks`, String(chunks.length));
    await Promise.all(chunks.map((c, i) => SecureStore.setItemAsync(`${key}_chunk_${i}`, c)));
  },
  async removeItem(key: string) {
    const countRaw = await SecureStore.getItemAsync(`${key}_chunks`);
    const count = countRaw ? parseInt(countRaw, 10) : 0;
    await SecureStore.deleteItemAsync(`${key}_chunks`);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${key}_chunk_${i}`);
  },
};

// Only fall back to AsyncStorage inside Expo Go dev (keychain hang); never in release.
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: isExpoGo ? AsyncStorage : SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```
Then update [docs/architecture.md:88-95](../architecture.md#L88-L95) so docs and code agree.

#### CS-2 🟠 Hardcoded anon key / URL
Covered in [A-3](#a-3--supabase-url--anon-key-hardcoded-and-duplicated-in-source). Move to `extra` config; deduplicate `lib/supabase.ts` and `lib/stream-chat.ts`.

#### CS-3 🟡 Deep-link & push-payload trust → navigation injection
[features/notifications/utils/deepLinking.ts](../../features/notifications/utils/deepLinking.ts) (`parseDeepLinkUrl`, `resolveNotificationTarget`) routes on **attacker-influenceable** data: any app can fire `lumi://story/<id>` ([:69-97](../../features/notifications/utils/deepLinking.ts#L69-L97)), and a push notification's `data.storyId/digestId/topicId` ([:14-24](../../features/notifications/utils/deepLinking.ts#L14-L24)) drives `router.push`. Impact is currently bounded (params are IDs fed into RLS-filtered queries), but there is **no validation** — a malformed `id` flows straight into a route param.
- **PoC:** `adb shell am start -a android.intent.action.VIEW -d "lumi://story/$(python -c 'print("../"*50)')"` — exercises the router with a traversal-style id.
- **Fix:** Validate ids are UUIDs before navigating; reject unknown schemes/segments; treat all push `data` as untrusted.

#### CS-4 🟡 Client can insert arbitrary notification rows
[notificationService.ts:111-135](../../features/notifications/services/notificationService.ts#L111-L135) `sendTestNotification` does a raw client `INSERT` into `notifications`. It self-stamps `user_id` from `getUser()`, but if the `notifications` RLS INSERT policy does not pin `user_id = auth.uid()`, a modified client could spoof rows for other users (notification phishing). **Verify the RLS INSERT policy `WITH CHECK (user_id = auth.uid())` and ensure this dev panel is excluded from release builds** (`__DEV__` guard).

#### CS-5 🟢 No reverse-engineering hardening
Standard RN bundle; no Hermes bytecode obfuscation called out, no console stripping (A-9). Acceptable for v1 but document the residual risk.

#### Clipboard / Intent hijacking
No clipboard writes of sensitive data were found. OAuth uses a custom scheme `lumi` with PKCE ([lib/auth/googleAuth.ts:9-31](../../lib/auth/googleAuth.ts#L9-L31), `exchangeCodeForSession`), which mitigates code interception — **good**. Note custom-scheme redirects are theoretically claimable by another app; prefer Universal/App Links + verified `applinks` for the OAuth callback before launch (defense-in-depth; PKCE already blocks code theft).

### Authentication

| Test | Result | Evidence |
|---|---|---|
| Session hijacking | 🔴 **Exposed** | Plaintext token storage (CS-1) makes local theft trivial |
| JWT manipulation | 🟢 Mitigated | Supabase validates JWT signature server-side; client never trusts unsigned claims |
| Token replay | 🟠 Partial | No pinning (A-8); stolen token replayable until refresh-token revocation |
| Refresh-token abuse | 🔴 **Exposed** | Long-lived refresh token in plaintext (CS-1); `autoRefreshToken` mints new access tokens |
| MFA bypass | n/a | No MFA implemented (acceptable for consumer app; note for compliance) |
| Password reset | `[BACKEND-UNVERIFIED]` | Handled by Supabase Auth; verify rate-limit + no user enumeration in reset response |
| Account enumeration | 🟡 Verify | Sign-in/sign-up error copy must be generic; confirm Supabase "email exists" responses aren't leaked in `app/(auth)/sign-in.tsx` |

`useAuth` race handling is reasonably defended — `syncLockRef` serializes `INITIAL_SESSION`/`SIGNED_IN` ([useAuth.ts:47](../../hooks/useAuth.ts#L47), [:179-184](../../hooks/useAuth.ts#L179-L184)) and there's an 8 s safety net ([:174-177](../../hooks/useAuth.ts#L174-L177)). This addresses the race noted in the parent CLAUDE.md.

### Authorization

- **IDOR / horizontal:** Primary control is RLS only; no defense-in-depth (A-4). `useStory` ([useStories.ts:32-47](../../hooks/useStories.ts#L32-L47)) and notification reads are the highest-risk queries.
- **Vertical (privilege escalation to premium):** **Confirmed exploitable by design** — entitlement is client-state (A-2, PAYMENT_ENTITLEMENT §7). Free→premium feature access requires only editing client state or calling the function directly.
- **Role escalation:** `user_roles` is the documented single source of truth (CLAUDE.md invariant); no client write path to roles was found — **good**, pending RLS confirmation.

### API Security — OWASP API Top 10 (against the documented edge-function surface)

> Functions are in the parent repo; mapped from the client call sites and contract. `[BACKEND-UNVERIFIED]` throughout.

| OWASP API risk | Status | Evidence / PoC |
|---|---|---|
| **API1 Broken Object Level Auth (BOLA/IDOR)** | ✅ Fixed | A-4 added explicit `user_id` / moderation filters as defense-in-depth atop RLS |
| **API2 Broken Authentication** | ✅ Verified OK | `validateAuth` enforced on `chat`/`notification-ai`/`generate-digest`; `ingest` service-role-only. Original "Open" verdict **withdrawn** |
| **API3 Broken Object Property Level Auth** | 🟡 Verify | `sendTestNotification` raw insert is `__DEV__`-gated + self-stamps `user_id`; confirm RLS `WITH CHECK` (CS-4) |
| **API4 Unrestricted Resource Consumption** | 🟢 Mitigated | `chat` consumes AI credits per request ([_shared/credits.ts](../../../lumi-news-digest/supabase/functions/_shared/credits.ts)); recommend edge rate-limit (Cloudflare) as additional layer |
| **API5 Broken Function Level Auth** | ✅ Verified OK | `generate-digest` enforces tier gate (402 `premium_required`) for weekly + premium tones. Original "Open" verdict **withdrawn** |
| **API6 Unrestricted access to sensitive business flows** | 🟢 Mitigated | Credit decrement is implemented in `chat` (`checkAndConsumeCredit`) |
| **API7 SSRF** | ✅ Hardened | `ingest` now validates `feed_url` scheme + blocks private/metadata IPs + `redirect:"manual"` |
| **API8 Security Misconfiguration** | 🟠 | CORS `*` (RFC-006 cors.ts); no WAF; functions documented to lack input validation |
| **API9 Improper Inventory Mgmt** | 🟡 | No central API catalog; functions enumerated only in `docs/architecture.md §6` |
| **API10 Unsafe consumption of 3rd-party APIs** | 🟡 | LLM output parsed in [lib/digest-config-types.ts](../../lib/digest-config-types.ts); prompt-injection sanitization is proposed only (RFC-006 §"Prompt Injection") |

**PoC — unauthenticated AI abuse (API2/API4/API5):**
```bash
# Anon key recovered from the app bundle (lib/supabase.ts:8). If RFC-006 is unshipped,
# this triggers LLM generation with no user session and no tier check.
curl -s -X POST "https://artjvjteengcypxngkgw.supabase.co/functions/v1/chat" \
  -H "Authorization: Bearer <ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"...repeat to burn tokens..."}]}'
# Loop → unbounded LLM spend. Same shape for /generate-digest with a premium tone.
```
The client itself falls back to the anon key when no session exists — [lib/stream-chat.ts:38-39](../../lib/stream-chat.ts#L38-L39) — proving the endpoint is reachable without a user JWT.

**Injection classes:**
- **SQLi:** Not directly reachable from the client — all DB access is via parameterized PostgREST (supabase-js). Watch the raw `.or()` cursor strings in [useStories.ts:171-174](../../hooks/useStories.ts#L171-L174) / [:214-216](../../hooks/useStories.ts#L214-L216): values are server-derived (timestamps/UUIDs), so not user-injectable today, but never interpolate user input into `.or()` filter strings.
- **NoSQL / Command / XXE / Deserialization:** No Mongo, no `eval`, no XML parsing, no native deserialization in the client. `JSON.parse` of SSE deltas ([stream-chat.ts:19](../../lib/stream-chat.ts#L19),[:92](../../lib/stream-chat.ts#L92)) is wrapped in try/catch — safe.
- **Prompt injection:** RSS content flows into LLM prompts server-side; sanitization is **proposed not shipped** (RFC-006). Treat as open until confirmed in `generate-digest/index.ts`.

### Infrastructure Security

Lumi runs **serverless on Supabase** (managed Postgres + Auth + Edge Functions) — there is no self-managed Kubernetes, Docker, VPC, load balancer, or storage bucket in this repo. The relevant surface:

| Area | Finding | Severity |
|---|---|---|
| Edge function CORS | `Access-Control-Allow-Origin: *` (RFC-006 cors.ts) | 🟡 acceptable for public API but pair with auth |
| WAF / rate limiting | None documented in front of edge functions | 🟠 add Supabase rate limits / Cloudflare in front |
| Secrets management | Edge secrets (`SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `LOVABLE_API_KEY`/OpenAI) in Supabase dashboard env (parent CLAUDE.md) — **not in repo**, good. `.gitignore` correctly excludes `.env`, `*.p8/.p12/.jks`, `google-services.json`, `*.aab/.ipa` ([.gitignore](../../.gitignore)) | 🟢 |
| Service-role exposure | RFC-006 §Edge Cases proposes a `Bearer ${SERVICE_ROLE_KEY}` bypass branch in functions — **dangerous pattern**: a single function that echoes errors could leak it; prefer a dedicated internal function or signed cron tokens | 🟠 |
| Storage buckets / CDN | None referenced from mobile (`image_url` is read-only field) — confirm Supabase Storage buckets, if any, are private with RLS | 🟡 verify |
| Lateral movement | Service role key = full DB bypass. Its only safe home is edge-function env; the RFC-006 bypass-branch idea widens blast radius | 🟠 |

### CI/CD Security
No pipeline exists ([A-5](#a-5--no-cicd-pipeline--no-automated-security-gate)). Build/secrets flow through EAS: [eas.json](../../eas.json) currently has **placeholder** values committed (`pk_test_replace_me`, `pk_live_replace_me`, `https://replace_me.ingest.sentry.io/replace_me`). These are placeholders, not live secrets (good), but they must be moved to **EAS secrets** (`eas secret:create`) rather than inline `env` before production, so the live publishable key and DSN are not committed.

### Dependency Security
See [Appendix A](#appendix-a--dependency-audit). No lockfile-based scan runs anywhere today.

---

## Phase 3 — Production Readiness Scorecard

> **Scores below are the original audit.** Post-remediation deltas are in the right-hand note and reflect the [Remediation Status](#remediation-status-2026-06-04) section.

| Category | Score (0-10) | Notes |
|---|---|---|
| Security | **3 → 7** | Original: plaintext tokens, presumed-missing authz, hardcoded key. **After fixes:** tokens in SecureStore, backend authz/entitlement **verified present**, key centralized, defense-in-depth filters, CI security gate, console stripping. Remaining: cert pinning (deferred), Sentry DSN, RLS INSERT check. |
| Reliability | **6** | Solid auth-race handling (`syncLockRef`, safety net), graceful degradation, retry/backoff in push reg. No webhook (A-6) and optimistic premium flip (A-7) hurt correctness. |
| Scalability | **6** | Serverless Supabase scales; infinite-scroll pagination implemented ([useStories.ts:188](../../hooks/useStories.ts#L188)). Sequential inserts in `generate-digest` risk 60 s timeout (parent CLAUDE.md Known Issues). No rate limiting. |
| Monitoring | **2** | Sentry specced (RFC-008) but DSN is a placeholder; no APM, no dashboards wired. |
| Logging | **3** | Only `console.*`; no structured logging, no aggregation, no PII scrubbing policy; logs not stripped in release. |
| Disaster Recovery | **3** | Relies on Supabase managed backups (verify PITR enabled); no documented restore runbook for app-level data, no rollback drill. |
| CI/CD | **2** | No pipeline; manual gates only (A-5). EAS build profiles exist and are well-structured. |
| Infrastructure | **6** | Managed serverless lowers ops burden; secrets hygiene in `.gitignore` is correct; service-role bypass pattern is a risk. |
| Mobile Quality | **5** | Strict TS, NativeWind, clean architecture, good Expo Go/dev guards. Near-zero test coverage (only `features/notifications/__tests__` + a few `lib` tests) caps confidence. |
| Compliance | **3** | No privacy policy / data-deletion flow verified from mobile (a `delete-account` function is referenced), no App Store IAP (PAYMENT_ENTITLEMENT §4.3 — **rejection risk**), `ITSAppUsesNonExemptEncryption:false` set ([app.config.ts:17](../../app.config.ts#L17)). |

### Overall Production Readiness Score: **3.6 / 10 (original) → ~6.5 / 10 (after remediation)**

### Go / No-Go: ~~**🔴 NO-GO**~~ → **🟡 GO WITH CONDITIONS** (see [Remediation Status](#remediation-status-2026-06-04) and revised Phase 6)

---

## Phase 4 — Production Deployment Plan

### Environment Strategy

| Env | Purpose | Supabase project | Stripe | Distribution |
|---|---|---|---|---|
| **Development** | Local dev, Expo Go | dev project (separate from prod) | test mode | `eas build --profile development` (dev client) |
| **QA** | Integration tests, manual QA | staging project | test mode | `preview` channel, internal distribution |
| **UAT** | Stakeholder acceptance | staging project (seeded) | test mode | `preview` channel TestFlight / Internal track |
| **Staging** | Prod-like, pre-release smoke | **prod-mirror** project | test mode w/ live-like data | `preview` channel |
| **Production** | Live | `artjvjteengcypxngkgw` | **live mode** | `production` channel, store release |

> Today there is a **single shared Supabase project for web + mobile** (architecture.md §12). Stand up at least a separate **staging** project so RLS/migration changes are validated before touching production data.

### Infrastructure Setup — recommendation

**Stay on Supabase (managed)** as the primary backend — it already provides Postgres, Auth, RLS, and Edge Functions, and a re-platform pre-launch is unjustified risk. Augment with **one cloud edge layer for protection and delivery**:

- **Recommended: Cloudflare in front of Supabase Edge Functions** — WAF, rate limiting, bot mitigation, and caching at low cost, directly addressing API4 (denial-of-wallet) and the missing-WAF gap. Rationale over AWS/Azure/GCP: you are not running your own compute, so a full hyperscaler footprint adds ops surface you don't need; Cloudflare bolts protection onto the serverless stack you already have.
- **If a hyperscaler is mandated** (procurement/compliance): **GCP** is the natural fit (Supabase runs on AWS infra, but your AI is Google Gemini per parent CLAUDE.md / OpenAI per RFC-011 — keep the LLM vendor decision explicit). Use **API Gateway + Cloud Armor (WAF)** in front of functions and **Secret Manager** for keys. Choose AWS only if the org is already AWS-centric (then Secrets Manager + WAF + CloudFront).

### Secrets Management — recommendation

- **Mobile build secrets (publishable Stripe key, Sentry DSN, EAS project id):** **EAS Secrets** (`eas secret:create --name EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY --value pk_live_…`). Remove the inline `env` values from [eas.json](../../eas.json).
- **Backend secrets (service role, Stripe secret, LLM key):** keep in **Supabase Function Secrets** (`supabase secrets set`), which is the managed equivalent. If you adopt a hyperscaler edge layer, mirror to **GCP Secret Manager** / **AWS Secrets Manager** / **HashiCorp Vault** with rotation:
  - **Vault** if you want provider-agnostic, dynamic, short-TTL secrets and you already run Vault.
  - **GCP Secret Manager / AWS Secrets Manager** if you pick a hyperscaler — native IAM integration, automatic rotation hooks, cheaper to operate than self-hosted Vault.
- **Rotation policy:** Stripe secret + LLM key every 90 days; service-role key on any suspected exposure; document in `docs/runbooks/`.

### CI/CD Design (secure pipeline)

```
┌─ 1. Pull Request ─────────────────────────────────────────────────────────┐
│  trigger: PR → main                                                        │
├─ 2. Automated Testing ────────────────────────────────────────────────────┤
│  npm ci · npm run typecheck · npm run lint · npm run test:ci               │
├─ 3. Security Scanning (SAST + secrets) ───────────────────────────────────┤
│  - gitleaks (secret scan, fail on find)                                    │
│  - semgrep --config p/react-native --config p/owasp-top-ten                │
│  - eslint-plugin-security                                                  │
├─ 4. Dependency Scanning (SCA) ────────────────────────────────────────────┤
│  - npm audit --audit-level=high (fail on high/critical)                    │
│  - osv-scanner -r .  (cross-ecosystem CVEs)                                │
│  - license check (deny GPL/AGPL surprises)                                 │
├─ 5. Build Verification ───────────────────────────────────────────────────┤
│  eas build --profile preview --non-interactive (both platforms)           │
│  upload source maps to Sentry                                              │
├─ 6. Staging Deployment ───────────────────────────────────────────────────┤
│  EAS Update → preview channel; deploy edge fns to staging project         │
├─ 7. Smoke Testing ────────────────────────────────────────────────────────┤
│  scripts/e2e-digest.mjs against staging + Detox/Maestro happy-path         │
├─ 8. Production Deployment ────────────────────────────────────────────────┤
│  manual approval gate → eas build --profile production → eas submit        │
│  deploy edge fns to prod; phased store rollout (10% → 50% → 100%)          │
├─ 9. Rollback Strategy ────────────────────────────────────────────────────┤
│  - JS-only regressions: `eas update --rollback` (instant OTA revert)       │
│  - Native regressions: halt phased rollout, resubmit prior build           │
│  - Backend: `supabase functions deploy` previous version; DB: PITR restore │
└────────────────────────────────────────────────────────────────────────────┘
```
A starter `.github/workflows/ci.yml` should implement steps 2-5 on every PR and block merge on any failure.

### Monitoring

| Layer | Tool | What |
|---|---|---|
| Crash reporting | **Sentry** (`@sentry/react-native`, RFC-008) | JS + native crashes, source-mapped; real DSN via EAS secret |
| App performance | **Sentry Performance** or **Datadog RUM** | screen TTI, network spans, stream-chat latency |
| Infra / backend | **Supabase observability** + **Grafana** on the Postgres/Function metrics | query latency, function invocations, error rate |
| Security monitoring | **Cloudflare WAF events** + Supabase auth logs → SIEM | anomalous anon-key usage (A-2 abuse), failed-auth spikes |
| Alerting | Sentry → PagerDuty/Slack | crash-rate spike, function 5xx, denial-of-wallet token spend |

### Mobile Release Checklist

**Security**
- [ ] Tokens in SecureStore, not AsyncStorage (CS-1); docs updated
- [ ] RFC-006 JWT validation live on `chat`, `notification-ai`, `generate-digest`, `ingest`
- [ ] PAYMENT_ENTITLEMENT §5.3 server tier checks (402) live; client gates are UX-only
- [ ] Anon key/URL centralized to `extra`; no duplication
- [ ] User-scoped queries carry explicit `user_id` filters (A-4)
- [ ] Dev-only panels (`sendTestNotification`) `__DEV__`-guarded
- [ ] `console.*` stripped in release; LogBox suppression scoped to dev

**Performance**
- [ ] `generate-digest` parallelized (`Promise.all`) to avoid 60 s timeout (parent Known Issues)
- [ ] Cold-start < 3 s; bundle measured; Hermes enabled
- [ ] Image/list virtualization verified on low-end Android

**Reliability**
- [ ] Stripe webhook (RFC-007) deployed; entitlement flips real-time
- [ ] Premium flip gated on `check-subscription` result, not PaymentSheet (A-7)
- [ ] Offline/error states for all queries; `ErrorBoundary` covers root

**Privacy**
- [ ] Privacy policy + data-deletion flow (`delete-account`) reachable from Settings
- [ ] Data Safety (Play) / Privacy Nutrition (App Store) forms filled
- [ ] PII not logged; analytics consented

**Compliance**
- [ ] **IAP decision resolved** (PAYMENT_ENTITLEMENT §4.3) — Stripe-only digital subs risk store rejection
- [ ] "Restore Purchases" present (iOS requirement)
- [ ] Export-compliance (`ITSAppUsesNonExemptEncryption`) accurate

**App Store Readiness**
- [ ] EAS secrets set (live Stripe key, Sentry DSN); `eas.json` placeholders removed
- [ ] Store listings, screenshots, age rating, support URL
- [ ] Phased rollout configured

**Disaster Recovery**
- [ ] Supabase PITR verified; restore drill executed and timed
- [ ] OTA rollback (`eas update --rollback`) rehearsed

**Incident Response**
- [ ] On-call + escalation defined; Sentry→PagerDuty wired
- [ ] Token-compromise runbook (revoke refresh tokens, rotate anon key)
- [ ] Denial-of-wallet runbook (rate-limit, disable function, rotate key)

---

## Phase 5 — Top 20 Attack Scenarios

| # | Scenario | Attack path | Difficulty | Likelihood | Impact | Detection | Prevention |
|---|---|---|---|---|---|---|---|
| 1 | Refresh-token theft → ATO | Root/backup → read AsyncStorage → reuse refresh token | Low | High | Critical | Auth-log anomaly (new IP/device) | CS-1 SecureStore |
| 2 | Denial-of-wallet on AI | Extract anon key → loop `chat`/`generate-digest` | Low | High | Critical | Token-spend spike, function invocations | RFC-006 auth + rate limit |
| 3 | Free→premium escalation | Call `generate-digest` with premium tone/weekly | Low | High | High | Tier-mismatch logs (after gate) | PAYMENT_ENTITLEMENT §5.3 server gate |
| 4 | Premium unlock via client state | Patch app / set `isPremium=true` | Low | Med | High | None client-side | Server gate (#3) |
| 5 | IDOR on stories/notifications | RLS regression + unfiltered `useStory`/notifications read | Med | Med | High | RLS audit, anomalous row reads | A-4 explicit filters + RLS tests |
| 6 | MITM token capture | Malicious root CA / corp proxy | Med | Low | High | TLS-error telemetry | Cert pinning (A-8) |
| 7 | Pre-moderation story leak | Deep-link `/story/<id>` to unapproved row | Low | Med | Med | Access logs on unpublished ids | Filter `moderation_status` in `useStory` |
| 8 | Notification phishing | Spoofed `notifications` insert if RLS weak | Med | Med | Med | Insert audit | RLS `WITH CHECK (user_id=auth.uid())` (CS-4) |
| 9 | Deep-link nav injection | `lumi://` from another app | Low | Med | Low | — | Validate UUID params (CS-3) |
| 10 | SSRF via `ingest` | Submit internal URL to RSS ingest | Med | Med | High | Egress logs from function | URL allow-list in `ingest` |
| 11 | Prompt injection via RSS | Malicious feed content steers LLM output | Med | Med | Med | Output anomaly review | RFC-006 `sanitizeForPrompt` |
| 12 | Refund-retain premium | Cancel/refund, keep premium for TTL across restarts | Low | Med | Med | Stripe vs entitlements drift | RFC-007 webhook |
| 13 | Service-role leakage | Error path echoes `SERVICE_ROLE_KEY` from bypass branch | Med | Low | Critical | Secret-scan logs | Drop RFC-006 bypass; use signed cron |
| 14 | Supply-chain (dep) | Malicious transitive npm package | Med | Med | High | SCA diff in CI | osv-scanner/npm audit gate (A-5) |
| 15 | Committed secret | Live key pushed in `eas.json`/`.env` | Low | Med | High | gitleaks | EAS secrets + secret-scan gate |
| 16 | OAuth callback hijack | Another app claims `lumi` scheme | High | Low | Med | — | Universal/App Links + PKCE (already) |
| 17 | Account enumeration | Distinct sign-in error for existing email | Low | Med | Low | Auth-log probing pattern | Generic auth errors |
| 18 | Function-timeout DoS | Force `generate-digest` to 60 s serial inserts | Med | Med | Med | Function duration p99 | Parallelize inserts |
| 19 | Stale-cache premium probe | Exploit optimistic `setPremium(true)` window | Low | Low | Low | — | Gate on `check-subscription` (A-7) |
| 20 | Reverse-engineer business logic | Decompile bundle, map endpoints | Low | High | Low | — | Hermes + console strip; rely on server authz |

---

## Phase 6 — Executive Summary

### Critical Issues (block launch)
1. ~~**Plaintext auth-token storage**~~ — ✅ **FIXED** (SecureStore adapter; see [Remediation Status](#remediation-status-2026-06-04)). Was the one confirmed launch-blocker.
2. ~~**No server-side authentication on AI/generation functions**~~ — ❌ **WITHDRAWN.** Verified: `validateAuth` is enforced on `chat`/`notification-ai`/`generate-digest`; `ingest` is service-role-only. Original claim assessed from stale RFC plans with functions off-disk.
3. ~~**No server-side entitlement enforcement**~~ — ❌ **WITHDRAWN.** Verified: `generate-digest` implements the §5.3 tier gate (402 `premium_required`) for weekly + premium tones.

**No remaining launch-blockers after remediation.** Remaining conditions are listed under "High Priority" below.

### High Priority (fix before production)
4. Centralize/stop duplicating the anon key & URL ([lib/supabase.ts:6-8](../../lib/supabase.ts#L6-L8), [lib/stream-chat.ts:3-5](../../lib/stream-chat.ts#L3-L5)). (A-3)
5. Add defense-in-depth filters to RLS-only reads ([useStories.ts](../../hooks/useStories.ts), [notificationService.ts](../../features/notifications/services/notificationService.ts)). (A-4)
6. Stand up CI/CD with SAST + SCA + secret scanning. (A-5)
7. Ship Stripe webhook (RFC-007) and gate premium flip on `check-subscription`. (A-6, A-7)
8. Wire real Sentry DSN + monitoring (RFC-008); move EAS secrets out of `eas.json`. (A-6)
9. Resolve the **IAP / App Store billing** question (PAYMENT_ENTITLEMENT §4.3) — rejection risk.
10. Confirm `ingest` SSRF allow-listing and `generate-digest` prompt sanitization in the parent repo.

### Nice-to-Have (post-launch)
- TLS certificate pinning (A-8); root/jailbreak signal; `console.*` stripping (A-9).
- Universal/App Links for OAuth callback hardening.
- Broaden test coverage per RFC-009; parallelize `generate-digest` inserts.

### Final Recommendation: **🟡 READY WITH CONDITIONS** *(revised 2026-06-04, supersedes the original 🔴 NOT READY)*

**Confidence: 85%.** Justification: the one confirmed launch-blocker (plaintext tokens, CS-1/A-1) is fixed and tested; the two originally-"Critical" backend findings were verified to be already implemented and are withdrawn. All client-side high/medium findings (A-3, A-4, A-5, A-7, A-9, CS-3) are fixed with gates green (typecheck/lint/178 tests). The 15% residual reflects items that can't be closed from source review alone:

- **Wire a real Sentry DSN** + move EAS secrets out of `eas.json` (A-6).
- **Confirm `stripe-webhook` is deployed** and registered in the Stripe dashboard (exists on disk; deployment unverifiable here).
- **Resolve the App Store / Google Play IAP question** (PAYMENT_ENTITLEMENT §4.3) — Stripe-only digital subscriptions risk store rejection. This is a **store-policy** condition, not a security one.
- **Confirm the `notifications` RLS INSERT policy** pins `user_id = auth.uid()` (CS-4 residual).

**Path to unconditional GO:** close the four conditions above. None require app-code changes already shipped here; they are config/deployment/policy verifications.

---

## Appendix A — Dependency Audit

> An authoritative CVE list requires running the scanners below against the committed lockfile in CI — **no such scan exists today (A-5)**, and I will not fabricate CVE numbers. Run:
> ```bash
> npm audit --audit-level=moderate --json
> npx osv-scanner --lockfile=package-lock.json
> ```

Notable observations from [package.json](../../package.json):

| Package | Version | Note / action |
|---|---|---|
| `expo` | `~55.0.26` | Bleeding-edge SDK; track Expo security advisories closely |
| `react` / `react-native` | `19.2.0` / `0.83.6` | Latest majors — ensure all native deps are RN 0.83-compatible (new arch on) |
| `@supabase/supabase-js` | `^2.106.0` | Keep current; auth fixes ship here — pin a known-good and bump deliberately |
| `@stripe/stripe-react-native` | `0.63.0` | Pinned (good for a payment lib); review changelog before bumping |
| `lucide-react-native` | `^1.16.0` | Unusual major for this package — confirm it's the intended fork/version, not a typo-squat |
| `zustand` | `^5.0.13` | Fine |
| `uuid` (override) | `^11.1.1` | Forced via `overrides` ([package.json:68-71](../../package.json#L68-L71)) — document why; overrides can silently mask a transitive vuln or introduce incompatibility |
| `react-native-worklets` | `^0.7.4` | Pre-1.0; reanimated 4 dependency — pin and watch |

**Other ecosystems (CocoaPods / Swift PM / Gradle / Maven / Docker):** Not directly managed in this repo — they are generated by `expo prebuild` / EAS from the JS deps. Add `osv-scanner` over the generated `Podfile.lock` and `gradle` deps in the EAS build step to cover the native layer. No Docker images are used by the mobile build.

**Supply-chain hardening:** enable npm provenance/`--ignore-scripts` review for the `postinstall` patch ([scripts/patch-css-interop.js](../../scripts/patch-css-interop.js)) — a `postinstall` script is a supply-chain entry point and should be code-reviewed on every dependency bump.

---

## Appendix B — Deployment Architecture Diagram

```
                                  ┌───────────────────────────┐
                                  │      App Stores           │
                                  │  App Store / Google Play  │
                                  └─────────────┬─────────────┘
                                                │ phased rollout (10→50→100%)
                                                ▼
   ┌──────────────────────────── Mobile Client (Expo / RN 0.83) ───────────────────────────┐
   │  expo-router routes · Zustand (lib/store.ts) · TanStack Query · NativeWind             │
   │  Auth session → [FIX] SecureStore (Keychain/Keystore), not AsyncStorage  (CS-1)        │
   │  Stripe PaymentSheet (@stripe/stripe-react-native)                                      │
   └───────────────┬───────────────────────────────────────────────┬───────────────────────┘
                   │ HTTPS (anon key + user JWT)                    │ EAS Update (OTA, rollback)
                   ▼                                                ▼
        ┌──────────────────────────┐                      ┌──────────────────────┐
        │  Cloudflare (NEW)        │  WAF · rate limit ·  │  EAS Build/Submit     │
        │  in front of edge fns    │  bot mgmt → API4 fix │  + EAS Secrets        │
        └───────────┬──────────────┘                      └──────────────────────┘
                    ▼
   ┌──────────────────────────── Supabase (artjvjteengcypxngkgw) ───────────────────────────┐
   │  Auth (JWT)   Postgres + RLS   Edge Functions (Deno)                                     │
   │                                ├─ chat / notification-ai   [FIX] JWT validate (RFC-006)  │
   │                                ├─ generate-digest / ingest [FIX] JWT + tier gate (402)   │
   │                                ├─ check-subscription / create-checkout / customer-portal │
   │                                ├─ stripe-webhook           [SHIP] RFC-007                │
   │                                └─ register-device-token / mark-notification-read         │
   │  Secrets: Function Secrets (SERVICE_ROLE_KEY, STRIPE_SECRET_KEY, LLM key)                │
   │  Backups: PITR (verify enabled) → DR restore runbook                                     │
   └───────────────┬───────────────────────────────┬─────────────────────────┬───────────────┘
                   ▼                                ▼                         ▼
            ┌────────────┐                  ┌───────────────┐         ┌──────────────┐
            │   Stripe   │  webhook ───────▶│ entitlements  │         │  LLM (OpenAI/ │
            │  (billing) │                  │   (tier)      │         │  Gemini)      │
            └────────────┘                  └───────────────┘         └──────────────┘

   Observability (NEW): Sentry (crashes+perf) · Grafana on Supabase metrics ·
                        Cloudflare WAF events → SIEM → PagerDuty/Slack alerts
```

---

*End of assessment. Items marked `[BACKEND-UNVERIFIED]` must be confirmed against `../supabase/functions/` source before the go/no-go decision. This document references concrete files and lines as of 2026-06-03; re-verify after any change to the cited paths.*
