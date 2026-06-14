# Architecture Decision Records

ADRs capture decisions that shape the codebase: what was chosen, what was rejected, and why. They make architectural intent durable — code shows *what*, ADRs show *why*.

## Format

Each ADR lives at `docs/adr/NNNN-kebab-title.md` where `NNNN` is a zero-padded sequence number. Use the template in [0001-record-architecture-decisions.md](0001-record-architecture-decisions.md).

Sections (always in this order):

1. **Status** — Proposed | Accepted | Superseded by NNNN | Deprecated
2. **Context** — what forces are at play, what constraints exist
3. **Decision** — what we're doing
4. **Consequences** — what becomes easier, what becomes harder

## When to write one

- A new external dependency category (state library, networking, storage, payments, analytics).
- A boundary change (a feature module moves to / from `lib/`).
- A non-obvious workaround that future readers will question (e.g., `SecureStoreAdapter` chunking).
- A decision that overrides a CLAUDE.md rule for a specific subsystem.

## When not to write one

- Routine implementation details — those belong in code or `docs/architecture.md`.
- One-off bug fixes — the commit message is the record.
- Coding conventions — those go in CLAUDE.md.

## Index

| # | Title | Status |
|---|-------|--------|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |

## Workflow

1. Open a new ADR as `Proposed` in a feature branch.
2. Discuss in the PR.
3. Merge with `Accepted` once consensus lands. If rejected, leave the file as `Proposed` and `Superseded by` it later.
4. Never delete an ADR — supersede it.
