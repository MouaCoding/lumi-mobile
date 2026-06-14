# Subagents

Subagents run in isolated context windows. Use them when:

- **Parallelizing** independent investigations.
- **Protecting the main session** from large search results.
- **Constraining a task** to read-only or to specific tools.

Each subagent is spawned with `Task(subagent_type="<name>", prompt="...")`. The subagent returns a single message summary; raw search output stays in its window.

## Available subagents

| Agent | Mode | Purpose |
|-------|------|---------|
| `researcher` | read-only | Investigate a codebase question, return citations + answer |
| `test-runner` | acceptEdits | Run tests for a path; diagnose failures (don't fix) |
| `pr-reviewer` | plan | Full pre-merge review of `git diff main...HEAD` |
| `security-scanner` | plan | OWASP + supply chain pass on diff or full repo |
| `perf-profiler` | plan | Measured perf baseline (bundle, startup, re-renders) |

## Git dependency

`pr-reviewer` and `security-scanner` use `git diff`. **`git` is not currently on PATH** in this environment (see CLAUDE.md). Install Git for Windows + restart your shell before relying on these agents. Until then, they will report `[UNVERIFIED]` for git-derived inputs.

## When to spawn vs. inline

- Inline: 1-3 grep / read operations. The cost of spawning isn't justified.
- Subagent: 4+ searches, or open-ended "find every place X is wired up" tasks. Or any task that would dump a lot of output back into the main session.

Don't spawn for tasks the main session can do in two tool calls.
