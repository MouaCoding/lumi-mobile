---
name: refactor-planner
description: Plans safe multi-commit refactors — characterize behavior with tests, identify seams, sequence small commits, define rollback gates.
---

# Refactor planner

## When to use
- The user wants to restructure code without changing behavior (e.g., extract `lib/store.ts` into slices; move a screen from `app/(tabs)/` into a feature folder).
- Before any change > 300 lines or touching > 5 files that isn't a vertical feature add.

## Process
1. **Characterize current behavior** with tests. Add golden-master or characterization tests for any module without coverage. The refactor is safe only after these are green.
2. **Identify seams.** Where does the boundary land cleanly? Look for: type boundaries, props interfaces, hook return shapes, Zustand selectors.
3. **Sequence.** Break into a series of small commits, each shippable in isolation:
   - Step 0: characterization tests (this commit, this PR).
   - Step 1: introduce the new shape alongside the old (parallel structure).
   - Step 2: migrate one call site, ship, verify in production.
   - Step 3: migrate the rest.
   - Step 4: delete the old shape.
4. **Rollback gate** after each step. Define the signal you'd watch (Sentry error rate, key metric, user report).
5. **No big-bang.** If a step requires touching more than 10 files, sub-divide it.

## Output format
Write the plan to `docs/plans/refactor-<slug>-plan.md`:

```markdown
# Refactor: <name>

## Current shape
<file:line refs>

## Target shape
<file:line proposed>

## Characterization tests required
- [ ] <test name>

## Commit sequence
1. [ ] Add characterization tests — touches: <paths>
2. [ ] Introduce <new> alongside <old> — touches: <paths>
3. [ ] Migrate <call site 1> — touches: <paths>
   - Rollback signal: <metric>
4. [ ] ...
N. [ ] Delete old shape — touches: <paths>

## Risks
- <risk> — mitigation: <one line>

## Out of scope
- <item>
```

## Forbidden patterns
- Mixing refactor and behavior changes in the same commit.
- Renaming files in the same commit as restructuring their internals.
- "Shotgun" find-and-replace across unrelated modules.
- Removing the old shape before all call sites are migrated.
