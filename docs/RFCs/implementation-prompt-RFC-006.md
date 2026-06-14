# Implementation Prompt for RFC-006: Edge Function Security Hardening

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-006: Edge Function Security Hardening. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F011, F012)
- `lumi-mobile/docs/RFCs/RFC-006-Edge-Function-Security.md` for the specific requirements being implemented

RFC-001 through RFC-005 must be complete before starting this RFC.

**Note:** This RFC modifies files in `supabase/functions/` (the parent directory `c:\Development\Lumi\supabase\functions\`), not in `lumi-mobile/`. Read the existing functions carefully before making changes.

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
Only implement features in RFC-006. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-006

### Read All Target Functions First
- Read all four target edge functions in full before planning
- Note existing CORS patterns, error handling, and response shapes
- Check if `_shared/` directory and `cors.ts` already exist

### OPTIONS Preflight Handling
- The early `OPTIONS` return MUST remain before `validateAuth()` — preflights don't send credentials
- Verify each function already has this pattern; if not, add it

### Deno Import for Zod
- Use `https://deno.land/x/zod@v3.22.4/mod.ts` — pin to a specific version to avoid breaking changes
- Test that Zod is available in the Supabase Deno runtime before relying on it

### Service Role Bypass
- Cron-triggered functions (`ingest`, `generate-digest`) may be called without user JWTs
- Implement the service role bypass as described in the RFC
- NEVER log or expose the service role key in error messages

### Mobile App Verification
- After implementing JWT validation, test that the existing mobile flows still work
- The onboarding preview, chat, and notification setup flows all call these functions
- Verify auth headers are correctly sent by the Supabase client (they should be automatic)

## Final Deliverables
1. All code changes in `supabase/functions/`
2. `_shared/auth.ts` and `_shared/cors.ts` utilities
3. Notes on which functions were modified and what validation was added
4. List of any functions NOT covered by this RFC that may need security review later
