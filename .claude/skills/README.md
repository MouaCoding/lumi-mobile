# Skills

Skills are domain prompts loaded **on demand** when a task requires them. They live longer than CLAUDE.md so they can include process steps and rules, but each one stays focused (<80 lines).

## Available skills

| Skill | When to load |
|-------|--------------|
| `architecture-review` | Before / during a change that touches multiple modules, providers, or state boundaries |
| `test-writer` | Writing unit, integration, or hook tests in jest-expo |
| `code-reviewer` | Pre-merge review of a diff (used by the `/review` command) |
| `bug-investigator` | Reproducing and root-causing a defect |
| `prd-to-tasks` | Turning a PRD or RFC into a checkboxed plan under `docs/plans/` |
| `mobile-qa` | Manual QA pass on iOS / Android builds (Expo Go or dev client) |
| `web-qa` | Manual QA pass on the Metro web bundle |
| `security-auditor` | OWASP / mobile-permission / Supabase edge function review |
| `performance-profiler` | Bundle size, startup, list virtualization, re-render audits |
| `accessibility-auditor` | WCAG 2.2 AA, VoiceOver, TalkBack, dynamic type |
| `refactor-planner` | Sequencing a multi-commit refactor with rollback gates |
| `api-contract` | Schema-first work against Supabase or a new edge function |
| `dependency-auditor` | Evaluating any `npm install <pkg>` before it lands |
| `doc-writer` | JSDoc / TSDoc, READMEs, ADRs |
| `release-engineer` | Pre-release checklist for EAS Build / store submission |

## Loading a skill

> "Load the `bug-investigator` skill. Bug: …"

Or via a command (`/plan`, `/review`, `/ship`) which loads the right skills automatically.

## Authoring rules

- Lead with **When to use**, then numbered **Process**, then **Output format**, then **Rules and constraints**.
- Cite `path:line` in any concrete reference.
- Never re-state CLAUDE.md content — link to it.
