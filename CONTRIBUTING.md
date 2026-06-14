# Contributing to Lumi Mobile

This is the canonical workflow. Detailed conventions live in [CLAUDE.md](CLAUDE.md); the deeper architecture in [docs/architecture.md](docs/architecture.md).

## TL;DR

```bash
npm install
npm run typecheck
npm run lint
npm run test:ci
npm start    # then run on iOS / Android / web
```

## Working with Claude Code

This repo is configured for Claude Code (`.claude/`). The three slash commands:

| Command | What it does |
|---------|--------------|
| `/plan <prd-or-rfc-path>` | Generates a checkboxed plan under `docs/plans/`. Does not implement. |
| `/review` | Runs the `pr-reviewer` subagent against the current diff vs. default branch. |
| `/ship <PR title>` | Runs typecheck + lint + tests + review; opens a PR if APPROVE. |

Skills (`.claude/skills/`) load on demand. See `.claude/skills/README.md`. Subagents (`.claude/agents/`) run in isolated contexts — use `researcher` for read-only investigation.

## Branches

- `feat/<short-slug>` — new feature
- `fix/<short-slug>` — bug fix
- `chore/<short-slug>` — tooling, deps, no behavior change
- `refactor/<short-slug>` — restructure, no behavior change
- `rfc-NNN-<slug>` — RFC implementation branch

## Commits

Conventional commits:

```
feat(notifications): add quiet hours toggle
fix(auth): handle expired refresh token on cold start
chore(deps): bump expo to 55.0.27
refactor(store): extract bookmarks slice
docs(adr): record SecureStoreAdapter chunking decision
test(digest-config): cover parseDigestConfigFromMessage edge cases
```

## PR checklist

See [.github/pull_request_template.md](.github/pull_request_template.md). Every PR must:

- Pass typecheck, lint, test:ci.
- Add tests for new behavior. Bug fixes land a regression test.
- Include manual-QA notes for UI changes.
- Note bundle / a11y / security impact.

## Code rules (excerpted from CLAUDE.md)

- No hardcoded hex colors — use Tailwind tokens from `tailwind.config.js`.
- No `// @ts-ignore`, no `any`, no swallowed `catch` blocks.
- Press feedback uses `Pressable` + `active:opacity-*`, never `TouchableOpacity`.
- Server reads go through TanStack Query hooks in `hooks/`.
- New top-level route groups require updating `<AuthGate>` in `app/_layout.tsx`.
- `types/supabase.ts` is read-only. Copy from the web app after schema migrations.

## When to write an ADR

A new dependency category, a module boundary change, or a non-obvious workaround. See [docs/adr/README.md](docs/adr/README.md).

## When to write a plan

Anything that takes more than a couple of files or spans multiple commits. Run `/plan <path-or-description>` and check the result into `docs/plans/`.

## When to write a runbook

Any procedure on-call would run under stress. See [docs/runbooks/README.md](docs/runbooks/README.md) for the stub list.

## Reporting issues

For now: open a GitHub issue. Include device + OS, repro steps, and expected vs. actual. If it's a crash, link the Sentry issue (per RFC-008).
