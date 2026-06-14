# Implementation Prompt for RFC-010: Performance & Reliability Hardening

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-010: Performance & Reliability Hardening. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F069, F070, F071, F072)
- `lumi-mobile/docs/RFCs/RFC-010-Performance-Reliability.md` for the specific requirements being implemented

All prior RFCs (RFC-001 through RFC-009) must be complete before starting this RFC.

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
Only implement features in RFC-010. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-010

### Read useAuth First (Critical)
- Read `hooks/useAuth.ts` in full before touching it — this is the most sensitive file in the codebase
- Map out every place where `syncUserData()` is currently called
- Understand the exact timing of `getSession()` vs `onAuthStateChange` before proposing the mutex

### Promise Mutex Correctness
- The promise chain approach (`.then(() => syncUserData())`) must handle errors correctly — a rejected promise breaks the chain unless you add `.catch(() => {})` before each `.then()`
- Test the mutex logic mentally with: "what happens if two calls come in 10ms apart?"

### Subscription Cache State Shape
- Add `subscriptionLastCheckedAt` to the Zustand store — read `lib/store.ts` first to understand the current state shape and where to insert it
- The type must be `number | null` (Unix ms timestamp or null if never checked)

### NetInfo Availability
- Check `package.json` for `@react-native-community/netinfo` before adding it
- If already present, just import it — don't re-install

### Temporary Debugging Logs
- Add `console.log` to verify the race fix works during development
- Remove ALL console.log statements before marking the RFC as complete

## Final Deliverables
1. All code changes necessary to implement the RFC
2. Verification that `syncUserData` is called exactly once on cold start
3. Confirmation that subscription TTL cache works across the 5-minute boundary
4. Notes on any edge cases discovered during implementation
