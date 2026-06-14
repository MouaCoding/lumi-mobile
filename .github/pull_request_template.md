# Summary

<!-- One paragraph: what changed, why, and the user-visible effect. -->

## Linked work
- Plan / RFC: <!-- @docs/plans/<name>.md or docs/RFCs/RFC-NNN -->
- Issue: <!-- if any -->

## Type
- [ ] feat
- [ ] fix
- [ ] refactor (no behavior change)
- [ ] chore / docs / test
- [ ] breaking change <!-- requires migration note below -->

## Verification
- [ ] `npm run typecheck` — PASS
- [ ] `npm run lint` — PASS
- [ ] `npm run test:ci` — PASS (`<n>`/`<m>`)
- [ ] Tests added for new behavior / regression test for fix
- [ ] Manual QA on iOS (device/sim): <!-- model + iOS version -->
- [ ] Manual QA on Android (device/emu): <!-- model + Android version -->
- [ ] Web bundle smoke (`npm run web`): <!-- pass/N/A -->

## Screenshots / recordings
<!-- For any UI change. Before/after for changes to existing screens. -->

## Bundle / perf impact
- [ ] No new dependencies. <!-- or: dep audit attached -->
- [ ] No measurable bundle delta. <!-- or: +<n>KB gzipped, justified by … -->
- [ ] No measurable startup delta.

## Accessibility
- [ ] VoiceOver / TalkBack reach every new interactive element
- [ ] Touch targets ≥44pt iOS / ≥48dp Android
- [ ] WCAG AA contrast on any new text + surface combo

## Security
- [ ] No secrets in source. Env vars only.
- [ ] Edge function calls send `Authorization: Bearer <session>` where applicable.
- [ ] User input sanitized before AI prompts (if applicable).

## Breaking changes / migrations
<!-- If this is a breaking change, describe the migration path. Required for any schema change touching types/supabase.ts. -->

## Reviewer checklist
- [ ] Citations: every architectural claim references `path:line`.
- [ ] No `// @ts-ignore`, no `any`, no swallowed catches.
- [ ] CLAUDE.md / docs/architecture.md updated if architecture changed.
- [ ] ADR written if a new dependency category or boundary changed.
