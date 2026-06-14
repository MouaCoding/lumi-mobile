---
name: architecture-review
description: Reviews a proposed change against Lumi Mobile's architecture rules — pattern consistency, module boundaries, shared-with-web placement, perf surface.
---

# Architecture review

## When to use
- Before opening a PR that touches more than one of: `app/`, `hooks/`, `lib/`, `features/`, `components/`, or `types/`.
- When a change adds a new top-level route group, provider, store slice, or feature folder.
- When deciding whether code belongs in `lib/` (cross-feature utility) or `features/<name>/` (feature-local).

## Process
1. Read the diff. For each file, locate the module it belongs to (route, hook, lib, feature, component).
2. Check **boundary rules**:
   - `app/` is route/screen glue only — business logic lives in hooks/lib/features.
   - `features/<name>/` is self-contained (its own hooks, services, stores, types). Cross-feature imports go through `lib/` or React Query hooks under `hooks/`.
   - `lib/` is shared, no React imports allowed in pure-data modules (`digest-config-types.ts`, `userPreferences.ts`).
   - `components/` is presentational; data fetching goes via `hooks/`.
3. Check **state rules**:
   - Server state → React Query (`hooks/`).
   - Global app state → Zustand `lib/store.ts` (NOT persisted — relies on `useAuth` to rehydrate from Supabase).
   - Feature-local store → `features/<name>/stores/<name>Store.ts`.
4. Check **auth gate impact**: any new top-level route group requires updating `<AuthGate>` segment checks in `app/_layout.tsx`.
5. Check **shared-with-web invariants**: if the change touches `types/supabase.ts`, the change must be made in the web app first and re-copied — verify the source matches `../src/integrations/supabase/types.ts`.
6. Check **perf surface**: new list screens use `FlatList`/`FlashList` with stable `keyExtractor`; new providers don't re-render the whole tree on unrelated updates.

## Output format
```
ARCHITECTURE REVIEW
Verdict: PASS | WARN | FAIL

Findings:
- [SEVERITY] <one line> — path:line
  Why: <one sentence>
  Fix: <one sentence>
```

Severities: BLOCKER, MAJOR, MINOR, NIT.

## Rules and constraints
- Cite `path:line` for every finding.
- If a rule was introduced by an RFC, link it: `docs/RFCs/RFC-XXX-*.md`.
- Don't restate CLAUDE.md rules — assume they apply.
- Do not propose architectural pivots inside a feature-scoped PR. File an ADR proposal instead (`docs/adr/`).
