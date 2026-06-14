# Implementation Prompt for RFC-007: Stripe Webhook Integration

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-007: Stripe Webhook Integration. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F058)
- `lumi-mobile/docs/RFCs/RFC-007-Stripe-Webhook.md` for the specific requirements being implemented

RFC-001 through RFC-006 must be complete before starting this RFC.

**Note:** This RFC creates a new edge function in `supabase/functions/stripe-webhook/` (the parent directory).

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
Only implement features in RFC-007. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-007

### Raw Body is Critical
- Stripe signature verification requires the raw request body as a string
- Use `await req.text()` NOT `await req.json()` — parsing JSON first breaks the signature
- This is the most common webhook implementation mistake

### Database Schema Verification
- Read `types/supabase.ts` to check if `profiles` has `stripe_customer_id` column
- Read `supabase/functions/create-checkout/index.ts` to see if customer ID is currently saved
- If `stripe_customer_id` does not exist on profiles, you MUST document this as a prerequisite migration and flag it clearly — do not create the migration without explicit user approval

### Stripe Deno Import
- Use `https://esm.sh/stripe@14.0.0?target=deno` — the `?target=deno` is required
- The `httpClient: Stripe.createFetchHttpClient()` option is required for Deno (no Node.js `http` module)

### CORS on Webhook
- Stripe doesn't send CORS preflight — the `OPTIONS` handler is for browser testing only
- Keep it for consistency with other functions, but it's not called in practice

## Final Deliverables
1. `supabase/functions/stripe-webhook/index.ts`
2. Documentation of required Stripe dashboard configuration (manual steps)
3. Documentation of required `STRIPE_WEBHOOK_SECRET` Supabase secret
4. Note if `stripe_customer_id` migration is needed
