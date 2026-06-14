# RFC-011: OpenAI Provider Migration

**ID:** RFC-011
**Title:** Migrate AI provider from Lovable Gateway → OpenAI API
**Priority:** Must Have
**Complexity:** Medium
**Predecessors:** RFC-006 (auth middleware reused), RFC-007 (Stripe webhook — independent)
**Status:** Proposed — 2026-05-31

---

## Summary

All AI calls today route through the Lovable AI Gateway (`https://ai.gateway.lovable.dev/v1/chat/completions`) using `google/gemini-3-flash-preview`. This RFC migrates every AI-touching edge function to call the OpenAI API directly using `OPENAI_API_KEY` (already provisioned as a Supabase secret).

The migration is **scoped to the parent repo edge functions**. The mobile app holds no LLM keys and consumes the AI surface through edge functions only ([architecture rule](../architecture.md#L19)), so the mobile changes are limited to docs + smoke tests.

---

## Motivation

1. **Provider concentration risk.** A single hosted gateway determines availability of every AI feature in the product.
2. **Model agility.** Direct API access lets us choose the right OpenAI model per use case (cheap nano for summaries, mini for digest generation, full model for sensitive synthesis) instead of one Gemini model for everything.
3. **PRD alignment.** [PRD §13](../PRD.md#L617) lists OpenAI API as the confirmed model provider.
4. **Cost visibility.** Direct OpenAI billing makes per-feature cost attribution possible; the gateway abstracts it.

---

## In-scope (parent repo edge functions)

| Function | Current call site | What to migrate |
|---|---|---|
| `generate-digest` | [index.ts:257](../../../lumi-news-digest/supabase/functions/generate-digest/index.ts) | Endpoint + model; preserve JSON-fenced output contract for `parseDigestConfigFromMessage` |
| `chat` | [index.ts:51](../../../lumi-news-digest/supabase/functions/chat/index.ts) | Endpoint + model; preserve SSE streaming shape |
| `chat-digest-config` | [index.ts:62](../../../lumi-news-digest/supabase/functions/chat-digest-config/index.ts) | Same as `chat`; preserves the ```digest_config fenced block |
| `notification-ai` | [index.ts:62](../../../lumi-news-digest/supabase/functions/notification-ai/index.ts) | Endpoint + model |
| `summarize` | [index.ts:16](../../../lumi-news-digest/supabase/functions/summarize/index.ts) | Endpoint + model (uses cheaper Gemini tier today) |

Also: `generate-digest:309` writes `generation_model` to a row — update to the new model string.

## Out of scope (this RFC)

- Mobile app code paths (`lib/stream-chat.ts`, hooks). Their SSE consumer is compatible with OpenAI's stream format; no change needed.
- Prompt rewriting beyond compatibility. Prompts stay verbatim and are re-evaluated post-migration in a follow-up.
- Replacing the gateway for non-AI services (none today).

---

## Architecture

```
                 ┌─────────────────────────────────────────┐
                 │ Supabase Edge Function (Deno)            │
                 │                                          │
 user request ──▶│  validateAuth → buildPrompt → callAI() ─┼──▶ api.openai.com/v1/chat/completions
                 │                                          │     (Authorization: Bearer $OPENAI_API_KEY)
                 │  ← persist results / stream to client ──┤
                 └─────────────────────────────────────────┘
```

`callAI()` becomes a single shared helper in `supabase/functions/_shared/ai.ts` (new file). Every function imports it. This is the leverage point for the feature flag in §6.

---

## Technical approach

### Shared helper — `_shared/ai.ts` (new)

```ts
// supabase/functions/_shared/ai.ts
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export interface ChatRequest {
  model: string;            // e.g. "gpt-4.1-mini"
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  stream?: boolean;
  temperature?: number;
  response_format?: { type: "json_object" } | { type: "text" };
  max_tokens?: number;
}

export async function callAI(req: ChatRequest): Promise<Response> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY not configured");

  return fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(req),
  });
}
```

Both the gateway and OpenAI use the same chat-completions request/response schema, so call sites change from:

```ts
// before
const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
  method: "POST",
  headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, ... },
  body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages: [...] }),
});

// after
const r = await callAI({ model: "gpt-4.1-mini", messages: [...] });
```

### Model selection (proposed — verify with Context7 / OpenAI pricing page before merge)

| Function | Recommended model | Rationale |
|---|---|---|
| `generate-digest` | `gpt-4.1-mini` | Structured output, multi-section synthesis, must respect prompt invariants |
| `chat` | `gpt-4.1-mini` (streamed) | Conversational answers grounded in a digest |
| `chat-digest-config` | `gpt-4.1-mini` (streamed) | Emits a strict ```digest_config fenced JSON block — parser is unforgiving |
| `notification-ai` | `gpt-4.1-nano` | Short prompt → short copy; cost-sensitive |
| `summarize` | `gpt-4.1-nano` | Already on the cheaper Gemini tier; preserve cost target |

**Action item before implementation:** confirm the latest GA model IDs and per-token pricing via `context7` `query-docs` for `/openai/openai` and the OpenAI Pricing page. Update this table in the PR.

### Streaming compatibility

OpenAI's SSE format (`data: <json>\n\n` chunks ending in `data: [DONE]`) is what [lib/stream-chat.ts](../../lib/stream-chat.ts) already consumes — no mobile change needed. The streaming branches in `chat` and `chat-digest-config` keep their existing `ReadableStream` pipe pattern.

### `generation_model` column

`generate-digest` writes the model name to `generation_jobs.generation_model` for moderation/audit. Update the string to the OpenAI model ID per the helper call.

### Response-format guarantees

OpenAI supports `response_format: { type: "json_object" }` to force valid JSON output. Use it in:

- `generate-digest` — already expects structured JSON; this hardens it.
- `chat-digest-config` — still needs the fenced `digest_config` block (a markdown convention, not JSON-mode), so keep `text` here.

---

## Feature flag (rollback safety)

Add an env-gated provider switch so we can roll back without redeploy:

```ts
// _shared/ai.ts
const PROVIDER = Deno.env.get("AI_PROVIDER") ?? "openai"; // 'openai' | 'lovable'
```

`callAI` branches on `PROVIDER`. Default `openai`; flip to `lovable` in the Supabase dashboard to revert. Remove the branch after one stable week.

---

## Required secrets (Supabase Edge Functions → Secrets)

| Secret | Value | Notes |
|---|---|---|
| `OPENAI_API_KEY` | from OpenAI dashboard | Already provisioned, currently unreferenced |
| `LOVABLE_API_KEY` | existing | Keep until feature flag is removed; then delete |
| `AI_PROVIDER` (optional) | `openai` | Omit for default; set to `lovable` to roll back |

---

## File changes

| Action | File | Notes |
|---|---|---|
| Create | `supabase/functions/_shared/ai.ts` | Shared OpenAI helper + feature flag |
| Modify | `supabase/functions/generate-digest/index.ts` | Replace fetch; update `generation_model` write |
| Modify | `supabase/functions/chat/index.ts` | Replace fetch; preserve SSE |
| Modify | `supabase/functions/chat-digest-config/index.ts` | Replace fetch; preserve SSE + fenced block |
| Modify | `supabase/functions/notification-ai/index.ts` | Replace fetch |
| Modify | `supabase/functions/summarize/index.ts` | Replace fetch |
| Modify (mobile) | `scripts/e2e-digest.mjs` | Add assertion that generated digest still parses via `parseDigestConfigFromMessage` |
| Modify (mobile) | `lib/__tests__/digest-config.test.ts` (RFC-009) | Add fixture from OpenAI response if format diverges |

---

## Verification gate

Before flipping the flag to `openai` in production:

1. **Local edge:** `supabase functions serve generate-digest`, hit it with a test payload, assert response shape is unchanged.
2. **Mobile smoke:** `node scripts/e2e-digest.mjs` — must pass green.
3. **Manual:** generate a daily digest on a staging device, open it, run an AI chat over it (covers `generate-digest` + `chat`).
4. **Manual:** trigger `notification-ai` and `summarize` via their cron / debug routes.
5. **Cost check:** confirm a $0.50 spend cap is set in the OpenAI dashboard for the staging key before the first run.

After production cutover, monitor for 7 days:
- AI-error rate in Sentry (RFC-008 instrumentation).
- Average tokens / digest vs. the Lovable baseline.
- Any new "JSON parse failed" log lines from the digest-config parser.

If clean, remove the `lovable` branch from `callAI`, delete `LOVABLE_API_KEY` from Supabase secrets, and close this RFC.

---

## Acceptance criteria

- [ ] All 5 edge functions call OpenAI via `_shared/ai.ts` when `AI_PROVIDER` is unset or `openai`.
- [ ] `LOVABLE_API_KEY` remains a valid rollback for at least one week post-cutover.
- [ ] `generation_jobs.generation_model` records the new OpenAI model ID.
- [ ] `parseDigestConfigFromMessage` parses every generated config in the smoke test.
- [ ] No new "premium_required" or "credits_exhausted" false positives (entitlement gate untouched).
- [ ] Sentry shows no new error class introduced by the migration over the first 24h.
- [ ] After 7 stable days: feature flag branch deleted, `LOVABLE_API_KEY` secret removed, no Lovable references remain in the parent repo.

---

## Security considerations

- `OPENAI_API_KEY` lives only as a Supabase Edge Function secret. It must never be returned in a function response or logged.
- `sanitizeForPrompt` (already in `_shared/auth.ts`) continues to apply to user-controlled prompt input. Prompt injection surface is unchanged by the provider swap.
- OpenAI's data-retention default: API requests are not used for training. Verify Org-level setting matches before launch.

---

## Open questions

1. Which OpenAI model IDs are GA at cutover? (Verify via Context7.)
2. Should we adopt OpenAI's `response_format: json_schema` for `generate-digest` to remove the need for the prohibited-language sanitizer's JSON-recovery codepath?
3. Per-feature token budgets — set hard `max_tokens` caps now or after baseline measurement?
4. Do we want a streaming variant of `generate-digest` to surface partial digest content during the 30–60s generation window (UX win, larger refactor)?
