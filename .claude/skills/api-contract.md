---
name: api-contract
description: Schema-first work for Supabase tables and edge functions — types match shape on both ends, breaking changes flagged.
---

# API contract

## When to use
- Adding a new edge function (callee lives in the parent web project at `../supabase/functions/`).
- Adding or changing a Supabase table / column that the mobile app reads.
- Adding a new RPC.

## Process
1. **Schema first.** For a new edge function, write the request and response shapes as TypeScript types in `types/edge-functions.ts` (create if missing) before any client or server code.
2. **Generate / copy DB types.** After any schema migration in the web project, re-copy `../src/integrations/supabase/types.ts` → `types/supabase.ts`. There is no codegen. Diff before committing.
3. **Write a contract test.** Build a minimal jest test that calls the edge function (in dev) and asserts the response matches the type. For pure DB queries, the contract is captured by reading `types/supabase.ts` — confirm queries use `Database['public']['Tables']['<name>']['Row']` types.
4. **Client code uses the types.** Hooks in `hooks/` return typed React Query results. No `any` at the seam.
5. **Breaking change detection.** Compare the new shape to the previous shape:
   - Field removal → BREAKING.
   - Required field added → BREAKING.
   - Optional field added → safe.
   - Field type narrowed → BREAKING.
6. **If breaking:** require a coordinated rollout with the web app, gated behind an app version check.

## Output format
```
API CONTRACT — <endpoint or table>

Shape:
  Request:  <inline type>
  Response: <inline type>

Diff vs. previous:
  Added (optional): <list>
  Added (required): <list>  ← BREAKING
  Removed: <list>           ← BREAKING
  Narrowed: <list>          ← BREAKING

Verdict: SAFE | BREAKING
Contract test: <path>
```

## Rules
- Don't write the implementation before the types exist.
- Don't add `as` casts to make types fit at the seam — fix the type.
- `types/supabase.ts` is read-only; copy-only from the web project.
