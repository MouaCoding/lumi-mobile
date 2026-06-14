# Implementation Prompt for RFC-004: Infinite Scroll & Pagination

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-004: Infinite Scroll & Pagination. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F028, F043, F045)
- `lumi-mobile/docs/RFCs/RFC-004-Infinite-Scroll-Pagination.md` for the specific requirements being implemented

RFC-001, RFC-002, RFC-003 must be complete before starting this RFC.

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
Only implement features in RFC-004. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-004

### ScrollView → FlatList Migration (Critical)
- The feed currently uses `ScrollView` with arbitrary content structure
- Migrating to `FlatList` is the largest change in this RFC
- All existing feed content (header, greeting, category pills, digest summary, emerging signals, cross-topic insights, actionable takeaways, story list) must be mapped to `ListHeaderComponent` and `ListFooterComponent`
- Read `app/(tabs)/index.tsx` carefully before planning the migration — document the current scroll structure in Phase 1

### Ranking Algorithm Preservation  
- `useRankedStories` receives a flat array and returns a ranked flat array
- With pagination, you have `data.pages[].items[]` — flatten before ranking or rank per-page
- Document your chosen approach in Phase 1 and explain the trade-offs
- Deduplication must still work across all loaded pages (pass recentlyViewedIds to each rank call)

### Backwards Compatibility
- Keep existing `useStories`, `useDigests`, `useBookmarks` hooks intact — do not modify them
- Add new `useStoriesInfinite`, `useDigestsInfinite`, `useBookmarksInfinite` alongside
- Only the three target screens use the new infinite variants

### Supabase Cursor Query
- The OR filter for cursor-based pagination uses Supabase's `.or()` with nested AND — verify the syntax against Supabase JS v2 docs before implementing
- Test with actual data to confirm page boundaries are stable (no gaps, no duplicates)

## Final Deliverables
1. All code changes necessary to implement the RFC
2. Notes on FlatList migration decisions and any layout differences from the ScrollView version
3. Potential improvements or scaling considerations for the future
