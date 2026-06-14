---
name: release-engineer
description: Pre-release checklist for EAS Build and store submission — version bump, build numbers, store metadata, rollback.
---

# Release engineer

## When to use
- Cutting an EAS Build for internal / TestFlight / Play Console.
- Submitting a new app version to the App Store or Google Play.
- After landing the last commit before a release branch is cut.

## Process — pre-build
1. **Branch.** Working on `release/<version>` cut from a green `main`.
2. **Version bump.** Update `package.json` `version` (semver). Confirm `app.config.ts` `version` matches.
3. **Build number bump.** iOS `buildNumber` and Android `versionCode` are monotonically increasing. Document the policy if it changes.
4. **Changelog.** Generate from commits since last tag (conventional commits). Write to `CHANGELOG.md` and `docs/runbooks/release-<version>.md`.
5. **Migration notes.** Any schema change requiring coordination with the web app's `types/supabase.ts` — call it out.
6. **Breaking changes.** Listed prominently. Each one cites the PR.
7. **Env vars.** Confirm `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SENTRY_DSN`, `EAS_PROJECT_ID` are set in the EAS environment.

## Process — build
8. **Quality gates.** `npm run typecheck && npm run lint && npm run test:ci` all green.
9. **Manual QA.** `mobile-qa` skill passes on at least one iOS and one Android device. Capture screenshots.
10. **EAS Build.** Trigger preview build, run smoke test on internal distribution. Then production build.

## Process — submission
11. **Store metadata.** Screenshots refreshed per locale. App description, what's new, privacy policy URL, support URL — verified.
12. **Permissions.** Match what's in `app.config.ts:26` — Notifications, ReceiveBootCompleted, Vibrate. Privacy descriptions match.
13. **Sentry release.** Tag the release in Sentry; upload source maps via the EAS post-build hook (per RFC-008).
14. **Rollback plan.** Documented: previous build identifiers, store rollback steps, hotfix branch policy.

## Output format
A signed-off `docs/runbooks/release-<version>.md` containing each step with PASS / FAIL and notes.

## Rules
- Never submit without a green test run on `release/<version>`.
- Never bump the major version without an ADR.
- Never ship Sentry without source maps — the stack traces are unusable.
