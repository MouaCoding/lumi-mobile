# Implementation Prompt for RFC-003: External Source Link

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-003: External Source Link in Story Detail. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F036)
- `lumi-mobile/docs/RFCs/RFC-003-External-Source-Link.md` for the specific requirements being implemented

RFC-001 and RFC-002 must be complete before starting this RFC (`expo-web-browser` installed in RFC-002).

## Two-Phase Approach

### Phase 1: Planning (No Code)
1. Analyze the requirements and existing codebase
2. Present a comprehensive implementation plan covering:
   - Files to create or modify
   - Key components, data structures, and APIs
   - Proposed implementation sequence
   - Technical decisions and trade-offs
   - Potential impacts on existing functionality
3. Wait for explicit user approval before proceeding
4. Address any feedback or modifications from the user

### Phase 2: Implementation (After Approval Only)
1. Follow the approved plan, noting any necessary deviations
2. Implement in logical segments as outlined
3. Explain your approach for complex sections
4. Self-review before finalizing

## Implementation Standards
1. Follow all conventions in `lumi-mobile/CLAUDE.md`
2. Do not create workarounds. If you encounter a challenge:
   a. Explain the challenge clearly
   b. Propose a proper architectural solution
   c. If a workaround is truly necessary, explain why, the trade-offs, and how to fix it later
   d. Flag workarounds with `WORKAROUND: [explanation]` in comments
   e. Never implement a workaround without user approval
3. Improve existing methods/components rather than creating duplicates
4. Apply SOLID principles and established design patterns where appropriate

## Problem Solving
When making design decisions on complex problems:
1. Explain alternative approaches considered with pros/cons
2. Make recommendations based on best practices, not expediency
3. Consider edge cases, failure modes, and long-term maintenance implications

## Scope Limitation
Only implement features in RFC-003. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-003

### Reading the Current Story Detail
- Read `app/story/[id].tsx` in full before making any changes
- Identify where citations are currently rendered and what data is available
- Check `types/supabase.ts` to confirm the shape of the `citations` table row

### WebBrowser Options
- Use `WebBrowserPresentationStyle.PAGE_SHEET` on iOS for the half-modal card feel
- On Android, `PAGE_SHEET` is ignored and the browser opens full-screen (acceptable)
- Include `toolbarColor` matching the app's background color (`#faf7f4`) for visual continuity

### Tracking Integration
- `useTrackInteraction` already exists — verify its function signature before calling
- The interaction type should be a string not currently in the enum — add `'external_link_open'` if types are strict

## Final Deliverables
1. All code changes necessary to implement the RFC (primarily `app/story/[id].tsx`)
2. Notes on architectural decisions, especially any deviations from the plan
