# Runbooks

Operational procedures: deploy, rollback, incident response, secret rotation, on-call. Each is a self-contained file an on-call engineer can follow without context.

## Format

Files live at `docs/runbooks/<kebab-slug>.md`. Skeleton:

```markdown
# <runbook title>

**When to run:** <trigger>
**Pre-reqs:** <access, env vars, tools>
**Estimated time:** <n minutes>

## Steps
1. <step>
2. <step>
...

## Verification
- <check>

## Rollback
- <step>
```

## Recommended runbooks (stubs — write before you need them)

- [x] [`release-mobile.md`](release-mobile.md) — EAS Build + App Store / Play submission
- [ ] `rollback-mobile.md` — revert a bad release on App Store Connect + Play Console
- [ ] `rotate-supabase-keys.md` — anon/service keys, edge function secrets
- [ ] `rotate-stripe-keys.md` — publishable + secret + webhook signing
- [ ] `rotate-sentry-token.md` — `SENTRY_AUTH_TOKEN` for EAS source maps
- [ ] `incident-response.md` — Sentry alert → triage → comms
- [ ] `supabase-migration-coordination.md` — re-copy `types/supabase.ts` after a schema change

## Index

- [news-refresh.md](news-refresh.md) — The hourly news fetch behind digests and Bites: check it, repair it, lock it.
- [push-notifications.md](push-notifications.md) — Set up push for Android and iPhone, and find out why one doesn't arrive.
- [sign-in-providers.md](sign-in-providers.md) — Switch on Google, Facebook and Apple sign-in; help someone locked out of two-step verification; make password reset emails work.
- [release-mobile.md](release-mobile.md) — Ship a new build to Apple App Store and Google Play via EAS Build + Submit.
