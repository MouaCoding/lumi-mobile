---
description: Load prd-to-tasks skill; produce a checkboxed plan under docs/plans/ from a PRD or RFC path.
argument-hint: <path-to-prd-or-rfc> | <feature-description>
---

Load the `prd-to-tasks` skill from `.claude/skills/prd-to-tasks.md`.

The user's argument: $ARGUMENTS

If `$ARGUMENTS` looks like a path (contains `/` or ends in `.md`):
1. Read the document end-to-end.
2. If it's under `docs/RFCs/`, read its predecessor RFCs too (chain in `docs/RFCs/RFCS.md`).
3. Follow the skill's process and write the output to `docs/plans/<kebab-slug>-plan.md`.

If `$ARGUMENTS` is a feature description:
1. Confirm the slug to use with the user before writing.
2. Follow the skill's process. Note the source as "verbal description from user, <today's date>" in the plan.

**Do not implement.** Exit after the plan is written. The user will follow up with the next step.
