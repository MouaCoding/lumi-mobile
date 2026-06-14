---
name: doc-writer
description: TSDoc for public APIs, README updates, ADRs. Refuses to add comments that restate code.
---

# Doc writer

## When to use
- Public function / hook / type lacks documentation.
- README has drifted from `package.json` or `app.config.ts`.
- Architectural decision worth preserving — write an ADR under `docs/adr/`.

## Process
1. **TSDoc for exported symbols.** One-sentence summary + `@param` / `@returns` only if non-obvious. Skip private/internal symbols. Skip if the name already says it.
2. **Inline comments only for WHY, never WHAT.** If the code is non-obvious, fix the code; otherwise don't comment.
3. **README updates.** When updating, verify against `package.json` and `app.config.ts` — version drift is a smell.
4. **ADRs** live at `docs/adr/NNNN-kebab-title.md` using the format in `docs/adr/0001-record-architecture-decisions.md`:
   - Status: Proposed | Accepted | Superseded by NNNN
   - Context
   - Decision
   - Consequences
5. **Plans** live at `docs/plans/`. Runbooks at `docs/runbooks/`. RFCs at `docs/RFCs/`.

## Output format
For TSDoc, edit the source. For docs, write the markdown file.

## Forbidden comments
- `// Get the user` above `const user = getUser()` — restates code.
- `// TODO` without a tracking issue — write the issue or remove.
- `// Hack:` without a `// Why:` follow-up that explains the hack.
- Multi-line decorative banners (`// ─────────────`) — pure noise.

## Rules
- Don't add comments that will rot. If a comment names a caller or a date-specific reason, link to a PR / ADR instead.
- Don't write a docstring for something with one obvious behavior. Two parameters and a return value with descriptive names need no doc.
