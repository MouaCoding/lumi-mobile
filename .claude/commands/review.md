---
description: Spawn the pr-reviewer subagent on the current branch's diff vs. default branch.
---

Spawn the `pr-reviewer` subagent (definition at `.claude/agents/pr-reviewer.md`) on the current branch's diff against the default branch.

Pass it this prompt:

> Review the diff of the current branch vs. the default branch. Run `npm run typecheck`, `npm run lint`, and `npm run test:ci` as part of the review. Apply the skills declared in your agent definition based on the file paths that changed. Produce a single APPROVE / REQUEST CHANGES verdict with severity-tagged findings.

When it returns, summarize for the user:
- Verdict.
- Top 3 blockers / majors with `path:line`.
- Quality gate results.

If git is not on PATH, report this and stop before spawning the agent.
