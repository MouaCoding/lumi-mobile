# RFC-006: Edge Function Security Hardening

**ID:** RFC-006  
**Title:** Edge Function Security Hardening (JWT Validation + Input Validation)  
**Priority:** Must Have  
**Complexity:** Medium  
**Features:** F011, F012  
**Predecessors:** RFC-005  
**Successors:** RFC-007

---

## Summary

Mobile-facing Supabase edge functions (`chat`, `notification-ai`, `generate-digest`, `ingest`) accept unauthenticated requests. Any actor with the anon key can trigger AI generation and consume credits. This RFC adds JWT validation via a shared auth middleware and Zod input validation to all affected functions.

All functions in `../supabase/functions/` (relative to the `lumi-mobile/` directory — the parent Lumi web app's supabase directory, which is shared with mobile).

---

## Architecture

### Shared Auth Middleware

Create a shared utility imported by all edge functions:

```typescript
// supabase/functions/_shared/auth.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export async function validateAuth(req: Request): Promise<{ userId: string }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new AuthError('Missing or invalid Authorization header');
  }
  const token = authHeader.slice(7);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
  );
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    throw new AuthError('Invalid or expired token');
  }
  return { userId: data.user.id };
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export function unauthorizedResponse(message = 'Unauthorized'): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
```

### Usage Pattern in Each Function

```typescript
import { validateAuth, AuthError, unauthorizedResponse } from '../_shared/auth.ts';
import { corsHeaders } from '../_shared/cors.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  
  try {
    const { userId } = await validateAuth(req);  // ← NEW: throws AuthError if invalid
    // ... existing function logic, now has userId available
  } catch (err) {
    if (err instanceof AuthError) return unauthorizedResponse(err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
```

### Shared CORS Headers

If a `_shared/cors.ts` doesn't exist yet, create it:

```typescript
// supabase/functions/_shared/cors.ts
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
```

---

## Input Validation (Zod)

Zod is available in Deno via ESM:

```typescript
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
```

### `chat` function schema

```typescript
const ChatRequestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(10000),
  })).min(1).max(100),
  functionName: z.string().optional(),
});
```

### `generate-digest` function schema

```typescript
const GenerateDigestRequestSchema = z.object({
  category_slug: z.enum(['ai', 'technology', 'finance', 'startups', 'politics', 'sports', 'gaming', 'science', 'business']),
  digest_type: z.enum(['daily', 'weekly']).default('daily'),
  force: z.boolean().default(false),
});
```

### `notification-ai` function schema

```typescript
const NotificationAIRequestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(5000),
  })).min(1).max(50),
});
```

### `ingest` function schema

```typescript
const IngestRequestSchema = z.object({
  source_id: z.string().uuid(),
});
```

### Validation Helper

```typescript
function validateBody<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.errors.map(e => e.message).join('; '));
  }
  return result.data;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
```

---

## Prompt Injection Sanitization

The `generate-digest` function passes raw `source_items` content into the AI prompt. Sanitize before insertion:

```typescript
function sanitizeForPrompt(text: string, maxLength = 500): string {
  return text
    .replace(/```/g, '` ` `')              // Break code fences (common injection vector)
    .replace(/<\/?[a-z][^>]*>/gi, '')      // Strip HTML tags
    .replace(/\n{3,}/g, '\n\n')            // Collapse excessive newlines
    .trim()
    .slice(0, maxLength);
}
```

Apply to `title`, `description`, and `content_snippet` fields before they enter the AI prompt.

---

## Functions to Modify

| Function | Changes |
|----------|---------|
| `supabase/functions/chat/index.ts` | Add `validateAuth` + `ChatRequestSchema` validation |
| `supabase/functions/notification-ai/index.ts` | Add `validateAuth` + `NotificationAIRequestSchema` |
| `supabase/functions/generate-digest/index.ts` | Add `validateAuth` + `GenerateDigestRequestSchema` + sanitize |
| `supabase/functions/ingest/index.ts` | Add `validateAuth` + `IngestRequestSchema` |
| `supabase/functions/_shared/auth.ts` | Create (new) |
| `supabase/functions/_shared/cors.ts` | Create if not exists |

---

## Mobile Client Changes

The mobile Supabase client already sends the JWT in the `Authorization` header for all authenticated requests (this is the default behavior of `supabase-js`). No mobile-side changes required for the auth check.

For `generate-digest`, verify in `app/(onboarding)/preview.tsx` that the fetch call includes the auth header:
```typescript
const { data: session } = await supabase.auth.getSession();
const response = await fetch(`${supabaseUrl}/functions/v1/generate-digest`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${session.session?.access_token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ category_slug }),
});
```

---

## Acceptance Criteria

- [ ] Calling `chat` without Authorization header returns HTTP 401
- [ ] Calling `chat` with expired JWT returns HTTP 401
- [ ] Calling `chat` with valid JWT and malformed body returns HTTP 400
- [ ] Calling `generate-digest` without JWT returns 401
- [ ] Calling `generate-digest` with invalid `category_slug` returns 400
- [ ] Calling `ingest` without JWT returns 401
- [ ] Calling `ingest` with non-UUID `source_id` returns 400
- [ ] Existing mobile app flows (chat, onboarding preview, notifications) continue to work
- [ ] Prompt sanitization: titles with ```` ``` ```` are escaped before reaching AI

---

## Edge Cases

- **OPTIONS preflight:** Must bypass JWT check (no credentials in preflight). Already handled by early return before `validateAuth`.
- **Service-role calls (cron/admin):** Edge functions called via cron or admin scripts may not have a user JWT. These calls should use the service role key — add `SUPABASE_SERVICE_ROLE_KEY` bypass: if `Authorization: Bearer ${SERVICE_ROLE_KEY}`, skip user validation.
- **Token refresh race:** If the mobile client's token is refreshed mid-request, the old token may be invalid. The client retries automatically (supabase-js handles this) — functions should return 401 cleanly, not 500.

---

## Security Considerations

- Never log the JWT token or any part of it
- The `validateAuth` function uses the anon key (not service role) for `getUser()` — this is correct; JWT validation does not require service role
- Zod schemas reject unexpected fields by default (`z.object` strips unknown keys with `.strict()`) — consider whether unknown fields should error or be stripped
