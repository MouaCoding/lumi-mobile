---
name: bug-investigator
description: Root-cause-only debugging. Reproduce, isolate, explain, fix the root cause, verify, leave a regression test.
---

# Bug investigator

## When to use
- A user reports a defect.
- A crash report or Sentry issue needs triage.
- A test failure has an unclear cause.

## Process
1. **Reproduce.** Write a failing test or a deterministic repro script. Do not move on until the failure is reliable.
2. **Isolate.** Bisect by feature, then by file, then by function. The minimum failing path is the diagnostic.
3. **Explain.** State the root cause in one sentence with `path:line` evidence. Distinguish symptom from cause.
4. **Fix the root cause only.** Do not add try/catch around the symptom. Do not add a fallback that masks the original failure. Do not patch the call site if the bug is in the callee.
5. **Verify.** Re-run the failing test. Re-run `npm run typecheck && npm run lint && npm run test:ci`. Paste output as evidence.
6. **Regression-proof.** The reproducing test from step 1 stays in the suite. If it was a script, port it to a test.

## Output format
```
BUG INVESTIGATION

Repro:
  <test name or script> — path:line

Symptom:
  <what the user sees>

Root cause:
  <one sentence> — path:line

Fix:
  <one sentence> — path:line

Verification:
  npm run test:ci — <n passed>/<n total>
  Failing test now passes: YES
```

## Forbidden patterns
- `try { … } catch { /* ignore */ }` to make a crash go away.
- Adding `if (!x) return;` to skip the failure path.
- "Looks fixed" without a green test as evidence.
- Editing test expectations to match buggy output.
- Suppressing a TypeScript error with `// @ts-ignore` instead of fixing the type.
