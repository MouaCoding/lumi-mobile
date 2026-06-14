# Implementation Prompt for RFC-009: Unit Test Suite

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-009: Unit Test Suite. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F065, F066)
- `lumi-mobile/docs/RFCs/RFC-009-Unit-Test-Suite.md` for the specific requirements being implemented

RFC-001 through RFC-008 must be complete before starting this RFC.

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
Only implement features in RFC-009. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-009

### Read Source Files First
- Read each source file before writing tests for it — don't assume function signatures from the RFC
- The RFC contains test *intent*; the actual test code must match the real function signatures

### Jest Configuration
- Read the current `package.json` jest config before adding anything — it may already have the correct preset
- The `transformIgnorePatterns` list is critical for NativeWind and Expo modules — don't omit it

### Testing Pure Functions
- Start with the pure utility functions (`digest-config-types.ts`, `userPreferences.ts`) — no mocking needed
- These should be the easiest tests to write and the most valuable

### Module Mocks
- Many Expo modules (expo-secure-store, expo-haptics, expo-notifications) cannot run in Node.js
- Create module-level mocks in `__mocks__/` or use `jest.mock()` at the top of each test file
- The Supabase client mock is the trickiest — use a manual mock that can be configured per-test

### Run Tests After Each File
- After writing each test file, run `npm test -- --testPathPattern=<file>` to verify it passes
- Fix any import or mock issues before moving to the next file

## Final Deliverables
1. All 5+ test files created and passing
2. Updated jest config in `package.json` if needed
3. Module mocks in `__mocks__/` directory
4. `npm test` output showing all tests pass
5. Coverage report showing target metrics met
