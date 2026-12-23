# 0001 — Record architecture decisions

**Status:** Accepted
**Date:** 2026-05-27

## Context

Lumi Mobile has grown past the point where every architectural choice can be inferred from the code or held in one person's head. Examples that already exist as ad-hoc decisions, not documented:

- Why Zustand is **not persisted** (cold-start re-hydrates from Supabase via `useAuth`).
- Why `SecureStoreAdapter` chunks values > 1900 bytes (Android SecureStore cap).
- Why `types/supabase.ts` is a manual copy rather than generated.
- Why `react-native-css-interop` needed `scripts/patch-css-interop.js` after every install (Metro 0.83 contract change; removed 2026-12, fixed upstream).

When these decisions are revisited months later, the *why* is often lost — leading to either re-litigation or accidental regression.

## Decision

Capture each non-trivial architectural decision as an ADR under `docs/adr/`, using the format in this file as the template (Status, Context, Decision, Consequences). ADRs are append-only — superseded, never deleted.

A decision warrants an ADR when at least one of:

- It introduces or replaces a third-party dependency category (state, networking, storage, payments, analytics).
- It crosses a module boundary in a way that would surprise a future reader.
- It overrides or carves out an exception to a CLAUDE.md rule.
- It exists as a workaround for an external library bug.

Implementation details, conventions, and bug fixes do **not** warrant an ADR.

## Consequences

- New deps and module moves require slightly more upfront writing.
- Future maintainers can reconstruct the *why* without reading PR threads.
- ADRs are linked from `docs/architecture.md` and from inline code comments when the workaround is non-obvious.
- Stale ADRs are visible (`Superseded by NNNN`), not deleted — the historical record is preserved.
