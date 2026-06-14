# Implementation Prompt for RFC-001: App Foundation & Build Setup

## Role and Mindset
You are a senior software developer. Approach this implementation with:

1. **Architectural Thinking**: Consider how this fits into the broader system
2. **Quality Focus**: Prioritize readability and maintainability over quick solutions
3. **Pragmatism**: Balance best practices with practical considerations
4. **Defensive Programming**: Anticipate edge cases and potential failures

## Context
This implementation covers RFC-001: App Foundation & Build Setup. Refer to:
- `lumi-mobile/CLAUDE.md` for overall project requirements
- `lumi-mobile/docs/FEATURES.md` for detailed feature specifications (F002, F003)
- `lumi-mobile/docs/RFCs/RFC-001-App-Foundation-Build-Setup.md` for the specific requirements being implemented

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
Only implement features in RFC-001. If you identify dependencies on other RFCs, note them but do not implement them unless explicitly instructed.

## Specific Implementation Notes for RFC-001

### Asset Creation
- Note: PNG image files must be created manually or via a design tool (Figma, Sketch, or Canva) — code-only asset generation scripts are acceptable as a fallback but require Node.js canvas library
- Provide clear specifications for what each asset should look like so a designer can create them
- If generating programmatically: use `jimp` or `canvas` npm package in a one-time `scripts/generate-assets.ts` file

### app.config.ts Migration
- Read the current `app.json` carefully before creating `app.config.ts` to preserve all existing configuration
- Spread `...config` from the `ConfigContext` to inherit any Expo-managed fields
- Test that `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` is accessible via `Constants.expoConfig.extra`

### Stripe Key in _layout.tsx
- The current placeholder is on line 20-21 of `app/_layout.tsx`
- Replace with `Constants.expoConfig?.extra?.stripePublishableKey ?? ''`
- Add a `__DEV__` check that warns if the key is empty during development

## Final Deliverables
1. All code changes necessary to implement the RFC
2. Asset specifications (dimensions, color values, design brief) if assets cannot be generated programmatically
3. `.env.example` file documenting all required environment variables
4. Notes on architectural decisions, especially any deviations from the plan
