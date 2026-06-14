---
name: security-auditor
description: OWASP-aligned + mobile-specific security review — auth, secrets, permissions, edge function trust boundaries, supply chain.
---

# Security auditor

## When to use
- Before merging any change to `lib/supabase.ts`, `hooks/useAuth.ts`, billing flows, or edge function callers.
- Spawned by the `security-scanner` agent against a diff.
- After adding any new dependency that handles secrets, networking, or storage.

## Checks
1. **Secrets in source.** Grep for `pk_live`, `sk_`, `eyJ` (JWT), `SUPABASE_SERVICE_ROLE`. No hardcoded keys. Publishable Stripe key must come from `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`app.config.ts:57`).
2. **Edge function auth.** Every mobile call to `../supabase/functions/<fn>` must send `Authorization: Bearer <session>` — see `lib/stream-chat.ts` for the pattern. Anon-key fallback is only acceptable for explicitly anonymous endpoints.
3. **Session storage.** Supabase session lives in `expo-secure-store` via `SecureStoreAdapter` (`lib/supabase.ts`). Confirm: no session in AsyncStorage, no session in Zustand, no session logged.
4. **Input validation.** Any user input shipped to an edge function must be schema-validated client-side. Confirm payloads in `hooks/useGenerateDigest.ts`, `hooks/useSubscription.ts`, and chat composer.
5. **AI prompt injection.** Story titles / snippets fed into AI prompts must be truncated and stripped of control characters before going to the edge function. Cite the sanitizer (or flag its absence).
6. **RLS reliance.** Mobile only uses anon + user JWT — never service role. Confirm `lib/supabase.ts` uses only the publishable anon key.
7. **Deep link handling.** `lumi://...` URLs are parsed defensively. No `eval`-like behavior. Path params validated before use (`features/notifications/utils/deepLinking.ts`).
8. **Permissions.** `app.config.ts:26` declares only `NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `VIBRATE`. Any new permission requires explicit justification.
9. **iOS `ITSAppUsesNonExemptEncryption: false`** (`app.config.ts:17`) — confirm true; no custom crypto in app.
10. **Supply chain.** New deps in `package.json` reviewed via the `dependency-auditor` skill. Lockfile diff inspected for unexpected transitive changes.
11. **Logging.** `console.log` does not include tokens, emails, PII. Sentry breadcrumbs (`EXPO_PUBLIC_SENTRY_DSN`) scrub PII per RFC-008.
12. **Stripe webhook.** When touched, signature verification must use the raw body — no JSON-parsed-then-rehashed shortcuts.

## Output format
```
SECURITY AUDIT — <scope>

Findings:
- [CRITICAL] <one line> — path:line
  Risk: <one sentence>
  Fix: <one sentence>
- [HIGH] ...
- [MEDIUM] ...
- [LOW] ...
- [INFO] ...

Audited:
- Files: <n>
- Deps changed: <n>
```

## Rules
- Cite `path:line` for every finding.
- Do not propose fixes that change behavior outside the diff scope without flagging.
- A clean audit isn't "no findings" — it's "every check executed, none triggered."
