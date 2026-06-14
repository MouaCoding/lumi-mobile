---
name: prd-to-tasks
description: Turns a PRD or RFC into a checkboxed plan at docs/plans/<slug>-plan.md. Flags ambiguities before any code is written.
---

# PRD → tasks

## When to use
- The user provides a PRD or RFC path and wants a plan.
- Triggered by `/plan <path>`.

## Process
1. Read the source document end-to-end. If under `docs/RFCs/`, also read its predecessor RFCs (the chain is in `docs/RFCs/RFCS.md`).
2. Extract: **Goals**, **User Flows**, **Non-functional Requirements**, **Out of Scope**.
3. Map each requirement to **Files Touched** by grepping the repo for the affected modules.
4. Group work into **Milestones** sized 0.5–2 days each, with explicit dependencies.
5. For each milestone, list **Tests Required** (jest unit, hook integration, manual mobile-qa pass).
6. Collect **Open Questions** — anything ambiguous, missing, or in conflict with existing code. Flag these before any code is written.
7. Write the plan to `docs/plans/<kebab-slug>-plan.md` with `[ ]` checkboxes.

## Output format (file)
```markdown
# <feature-name> plan

Source: <path to PRD/RFC>
Author: Claude · Date: <YYYY-MM-DD>

## Goals
- [ ] <goal>

## User flows
1. <flow>

## Non-functional requirements
- <req>

## Milestones
### M1 — <name>
Deps: <none | M0>
- [ ] <task> — affects: path/to/file
- [ ] Tests: <unit | hook | qa>

## Files touched
- <path> — <reason>

## Tests required
- [ ] <test description>

## Open questions
- [ ] <question> — block: yes/no

## Out of scope
- <item>
```

## Rules and constraints
- One plan per feature. If a PRD spans multiple features, produce multiple plan files.
- Plans live in `docs/plans/`. Completed plans move to `docs/plans/archive/`.
- Cite `path:line` for every "affects" reference.
- Do NOT implement during this skill — exit after the plan is written.
