---
name: test-writer
description: Writes unit and hook tests in jest-expo with the project's conventions — failing test first, no over-mocking.
---

# Test writer

## When to use
- Adding tests for a new function, hook, or screen.
- Landing a regression test for a bug fix (always before the fix).
- Backfilling coverage for `lib/`, `hooks/`, or a `features/<name>/` module.

## Process
1. Identify the **unit under test**. Prefer the smallest function/hook that captures the behavior.
2. Place the file next to the source: `features/<name>/__tests__/<name>.test.ts` for feature code, `lib/__tests__/<name>.test.ts` for `lib/`, `hooks/__tests__/<hook>.test.ts` for hooks. Mirror the existing pattern at `features/notifications/__tests__/`.
3. Write tests in a **failing-first** style. For bug fixes, run the test to confirm it fails reproducing the bug before writing the fix.
4. Name tests `should <behavior> when <condition>`.
5. Cover: happy path, error path, edge cases (empty, max, null), boundary conditions.
6. Mock only at **external boundaries**: Supabase, fetch, Stripe, expo-secure-store, expo-notifications. Use the existing mock at `__mocks__/expo-secure-store.ts` as a pattern.
7. For hooks: use `@testing-library/react-hooks` or `@testing-library/react-native`'s `renderHook`. Wrap in `QueryClientProvider` if React Query is involved.
8. Snapshot tests only for stable serialized output (config parser results, normalized prefs). Never snapshot rendered components.

## Output format
- Test file(s) only. Do not modify source under test inside the same task unless the goal is TDD'ing a fix.
- Run order to validate: `npm run typecheck && npx jest <new test path>`.

## Rules and constraints
- No `jest.useFakeTimers()` unless the unit under test reads `Date.now()` or `setTimeout`.
- No `setTimeout` waits — use `waitFor` / `act` from testing-library.
- Path alias `@/*` works in jest via the `moduleNameMapper` in `package.json:73-75`. Prefer it over `../../..`.
- Tests must pass with `npm run test:ci`. If they need a watch loop, they're not deterministic.
- Don't mock TanStack Query itself — provide a `QueryClient` and let it run.
