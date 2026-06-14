# Implementation Prompt for RFC-005: Chat Message Persistence

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-005: Chat Message Persistence. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F039)
- `lumi-mobile/docs/RFCs/RFC-005-Chat-Message-Persistence.md` for the specific requirements being implemented

RFC-001 through RFC-004 must be complete before starting this RFC.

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
Only implement features in RFC-005. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-005

### Check AsyncStorage Availability First
- Run `cat package.json | grep async-storage` before writing code — it may already be installed
- If already present, skip the install step

### Zustand Persist Middleware
- `zustand/middleware` `persist` with `createJSONStorage(() => AsyncStorage)` is the standard pattern
- The `partialize` function is critical — it strips `isStreaming` fields to prevent persisting incomplete messages
- Test that the store hydrates correctly on cold start before marking complete

### Streaming State Management
- The current `chat.tsx` likely manages streaming via local state with `useRef` for accumulated content
- Read the file carefully to understand the current streaming pattern before replacing it
- The `updateLastMessage` action must be called on every SSE chunk for real-time UI updates

### Isolation
- Create `lib/chatStore.ts` as a separate file, not merged into `lib/store.ts`
- This keeps concerns separate and makes the store easier to test independently

## Final Deliverables
1. All code changes necessary to implement the RFC
2. Notes on streaming state management approach
3. Confirmation that AsyncStorage hydration works correctly on cold start
