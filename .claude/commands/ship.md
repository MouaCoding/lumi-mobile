---
description: Pre-flight gates + pr-reviewer; if APPROVE, open a PR with the supplied title.
argument-hint: <PR title>
---

Pre-flight before opening a PR.

The user's PR title: $ARGUMENTS

Steps:

1. Run, in order:
   - `npm run typecheck`
   - `npm run lint`
   - `npm run test:ci`
   If any fail, stop and report.

2. Spawn the `pr-reviewer` subagent on the current diff vs. default branch.

3. If verdict is APPROVE:
   - Generate the PR body by combining:
     - The summary from the agent's verdict.
     - `git log --oneline <default>..HEAD` of commits being shipped.
     - The relevant plan checklist if `docs/plans/*-plan.md` references this work (look for the active in-progress plan).
   - Open the PR via `gh pr create --title "$ARGUMENTS" --body "$BODY"`.
   - Report the PR URL.

4. If verdict is REQUEST CHANGES:
   - Stop. Report the findings. Do not open the PR.

Constraints:
- `git` must be on PATH. If not, stop at step 1.
- `gh` (GitHub CLI) must be installed and authenticated for step 3. If not, prepare the PR body and report it to the user for manual paste.
- Never `git push --force`. Never bypass hooks (`--no-verify`).
