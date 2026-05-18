# Codebase Development Brief — Lumi

**Generated:** 2026-04-08  
**Repo:** Lumi AI-Powered News Digest App  
**Stack:** React 18 + Vite 5 + TypeScript + Supabase + Stripe  

---

## 1. Executive Summary

### What It Is
Lumi is an AI-powered personalized news digest app. Users select topics during onboarding, an AI companion (Lumi) curates and summarizes news from RSS sources, and delivers structured digests via the app. A premium tier ($9.99/mo via Stripe) unlocks unlimited topics, custom tones, and deeper synthesis.

### How It Is Structured
- **Frontend:** React 18 SPA with Zustand state, React Query for data fetching, Framer Motion for animations, Tailwind CSS with a warm copper/teal design system
- **Backend:** Supabase (Postgres + Auth + RLS + Edge Functions). No custom server.
- **Edge Functions (Deno):** `ingest` (RSS), `generate-digest` (AI via Lovable Gateway), `chat-digest-config` (conversational digest setup), `create-checkout` / `check-subscription` / `customer-portal` (Stripe billing), `chat`, `summarize`, `notification-ai`, `delete-account`
- **AI:** Lovable AI Gateway → Google Gemini 3 Flash Preview

### Top 5 Strengths
1. **Clean data model** — well-normalized schema with proper enum types, RLS on all tables, content pipeline from RSS → source_items → stories → digests
2. **Idempotent digest generation** — `idempotency_key` in `generation_jobs` prevents duplicate runs
3. **Moderation pipeline** — low-confidence and sensitive stories auto-flagged; pending/approved/rejected flow
4. **Streaming AI chat** — real-time streamed responses with structured config extraction
5. **Layered subscription check** — Stripe API → DB entitlement fallback, checked on every auth state change

### Top 5 Risks
1. **No route guards** — all routes are accessible regardless of auth/onboarding state (routing relies on `/` redirect only)
2. **Edge functions lack JWT validation** — `chat-digest-config`, `ingest`, `generate-digest` accept unauthenticated requests
3. **Sequential DB inserts in generate-digest** — N stories × M citations = many serial awaits, risking timeouts
4. **Zustand store not persisted** — full page refresh loses auth state until Supabase session re-initializes
5. **No test coverage** — only a placeholder test exists; zero integration or component tests

### Overall Maintainability: **B-**
Clean patterns and good separation of concerns, but brittle due to lack of tests, missing auth guards, and several edge functions without input validation.

---

## 2. Stack and Runtime Model

| Layer | Technology |
|-------|-----------|
| Language | TypeScript 5 |
| UI Framework | React 18 |
| Bundler | Vite 5 |
| Styling | Tailwind CSS v3 + custom design tokens |
| State | Zustand (global), React Query (server) |
| Animation | Framer Motion 11 |
| Router | React Router 6 |
| Auth/DB/Functions | Supabase (hosted @ artjvjteengcypxngkgw) |
| Payments | Stripe (product: `prod_UHThJAJLrSCjt8`, price: $9.99/mo) |
| AI | Lovable AI Gateway → Gemini 3 Flash Preview |
| Edge Runtime | Deno (Supabase Edge Functions) |
| Testing | Vitest + Testing Library (configured, unused) |
| E2E | Playwright (configured, unused) |

### Build Commands
```bash
bun run dev      # local dev server
bun run build    # production build
bun run test     # vitest
```

### Environment
- `.env` auto-populated: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`
- Edge function secrets: `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `STRIPE_SECRET_KEY`, `OPENAI_API_KEY`

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────┐
│              React SPA                   │
│  ┌──────┐ ┌──────────┐ ┌─────────────┐ │
│  │Zustand│ │React Query│ │ React Router│ │
│  └───┬───┘ └────┬─────┘ └──────┬──────┘ │
│      │          │              │         │
│      └──────────┼──────────────┘         │
│                 │                        │
│         supabase-js client               │
└─────────────────┬───────────────────────┘
                  │
    ┌─────────────┴─────────────┐
    │      Supabase Platform     │
    │  ┌────────┐ ┌──────────┐  │
    │  │  Auth   │ │ Postgres │  │
    │  └────────┘ │  + RLS   │  │
    │             └──────────┘  │
    │  ┌─────────────────────┐  │
    │  │   Edge Functions     │  │
    │  │ ingest, generate,    │  │
    │  │ chat, billing...     │  │
    │  └──────────┬──────────┘  │
    └─────────────┼─────────────┘
                  │
    ┌─────────────┴─────────────┐
    │   External Services        │
    │  ┌───────┐ ┌────────────┐ │
    │  │Stripe │ │AI Gateway  │ │
    │  └───────┘ │(Gemini)    │ │
    │            └────────────┘ │
    │  ┌──────────────────────┐ │
    │  │  RSS Feeds (10+)     │ │
    │  └──────────────────────┘ │
    └───────────────────────────┘
```

### Data Flow
1. **Ingestion:** `ingest` edge function fetches RSS → parses items → deduplicates via `content_hash` → stores in `source_items`
2. **Generation:** `generate-digest` reads recent `source_items` → sends to AI Gateway → creates `digests`, `stories`, `citations`, `summary_blocks` → auto-moderates
3. **Delivery:** Frontend queries `stories` table filtered by user's selected topics via React Query
4. **Billing:** `create-checkout` → Stripe Checkout → `check-subscription` syncs status to `entitlements` table

### State Management
- **Zustand (`useAppStore`):** Auth state, user preferences, premium status, bookmarks, reactions — ephemeral (not persisted)
- **React Query:** All server data (stories, digests, categories, citations) — cached with 5min staleTime
- **Supabase Auth:** Session persistence via localStorage (configured in client.ts)

---

## 4. Important Files and Why They Matter

| File | Role | Leverage | Notes |
|------|------|----------|-------|
| `src/App.tsx` | Routing, provider tree | High | All routes defined here. No auth guards. |
| `src/lib/store.ts` | Global state (Zustand) | High | Auth/premium/prefs state. Not persisted. |
| `src/hooks/useAuth.tsx` | Auth state sync | Critical | Initializes all user state from Supabase + Stripe. Race condition risk. |
| `src/pages/DigestFeed.tsx` | Main feed page | High | 273 lines, needs refactoring. Core UX. |
| `src/hooks/useStories.ts` | Story data fetching | Medium | Clean React Query pattern. |
| `src/lib/digest-config-types.ts` | Config types + parser | Medium | Parses AI-generated JSON. Validation logic. |
| `src/integrations/supabase/client.ts` | Supabase client init | Critical | Read-only. Hardcoded URL/anon key. |
| `src/integrations/supabase/types.ts` | DB type definitions | Critical | Read-only. Auto-generated from schema. |
| `supabase/functions/generate-digest/index.ts` | AI digest generation | Critical | 303 lines. Orchestrates entire content pipeline. |
| `supabase/functions/ingest/index.ts` | RSS ingestion | High | Simple regex RSS parser. Works for RSS/Atom. |
| `supabase/functions/chat-digest-config/index.ts` | AI chat for config | Medium | Streaming proxy to AI Gateway with system prompt. |
| `supabase/functions/create-checkout/index.ts` | Stripe checkout | Medium | Creates Stripe session. |
| `supabase/functions/check-subscription/index.ts` | Subscription sync | Medium | Queries Stripe, updates entitlements. |
| `src/index.css` | Design system tokens | High | All HSL color tokens, gradients, shadows. |
| `docs/PRD.md` | Product requirements | Reference | 913-line comprehensive PRD. |

---

## 5. Domain Model and Core Concepts

### Entity Hierarchy
```
sources → source_items → (AI) → stories → summary_blocks, citations
                                    ↓
categories ←── stories ──→ digest_stories ──→ digests
                                    ↓
                              bookmarks, reactions, shares
                              
users → profiles, user_preferences, user_roles, entitlements, digest_configs
```

### Key Enums (Confirmed from types.ts)
- `category_slug`: ai, technology, finance, startups, politics, sports, gaming, science, business
- `confidence_level`: high, medium, low
- `moderation_status`: pending, approved, rejected, suppressed
- `tone_key`: neutral, casual, professional, witty, empathetic
- `subscription_tier`: free, premium
- `source_type`: rss, api, web
- `source_reliability`: tier_1, tier_2, tier_3

### Key Invariants
1. Stories require `moderation_status = 'approved' AND published_at IS NOT NULL` to be visible
2. Low-confidence stories get `published_at = null` and are auto-flagged for moderation
3. `content_hash` on `source_items` enforces deduplication (unique constraint)
4. `idempotency_key` on `generation_jobs` prevents duplicate digest runs per day/category
5. `user_roles` is the ONLY place roles are stored (not on profiles)

---

## 6. Local Engineering Patterns

### Naming Conventions
- **Files:** PascalCase for components/pages, camelCase for hooks/utils
- **DB columns:** snake_case
- **Enums:** snake_case (matching Postgres enums)
- **CSS:** Tailwind utility-first + custom classes (`lumi-card`, `lumi-card-elevated`, `gradient-teal`)

### Data Fetching
- Always use React Query with `useQuery`/`useMutation`
- Query keys follow `['entity', ...params]` pattern
- `staleTime: 5min` for story data
- `maybeSingle()` for optional single-row queries

### Edge Function Pattern
```typescript
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try { /* logic */ } catch (e) { /* error response */ }
});
```
- All functions manually define CORS headers
- Service role key used for DB access
- No JWT validation in most functions (risk)

### Error Handling
- Frontend: try/catch → `toast.error()` via Sonner
- Edge functions: try/catch → JSON error response with status code
- No structured error types or error boundary

### State Management
- Global mutable state: Zustand (`useAppStore`)
- Server state: React Query
- Auth state: synced in `useAuth` hook via `onAuthStateChange`

### Animation
- Framer Motion throughout
- Standard pattern: `initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}`
- Staggered delays via `transition={{ delay: 0.1 + i * 0.08 }}`

---

## 7. Change Risk Map

### Safe to Modify
- UI components in `src/components/ui/` (shadcn primitives)
- `src/pages/NotFound.tsx`, `src/pages/Welcome.tsx` (standalone pages)
- `src/lib/analytics.ts` (fire-and-forget)
- `docs/` (documentation only)

### Requires Caution
- `src/pages/DigestFeed.tsx` — complex state, AI chat integration, digest generation triggers
- `src/hooks/useAuth.tsx` — auth state initialization order matters; race conditions possible
- `supabase/functions/generate-digest/index.ts` — orchestrates stories/citations/blocks/moderation
- `src/lib/store.ts` — many components depend on this shape
- `src/index.css` — design tokens affect entire app

### High-Risk / High-Blast-Radius
- `src/integrations/supabase/types.ts` — READ ONLY. Auto-generated.
- `src/integrations/supabase/client.ts` — READ ONLY. Breaking this breaks everything.
- `src/App.tsx` — routing tree; all navigation depends on it
- Any Supabase migration — schema changes cascade to types.ts and all queries

### Legacy / Brittle
- `src/lib/mock-data.ts` — likely dead code from pre-Supabase era; needs verification
- Regex RSS parser in `ingest/index.ts` — fragile for edge cases (namespaces, CDATA)

---

## 8. Security Review

### Critical Findings (Fixed)
| Finding | Status | Migration |
|---------|--------|-----------|
| `user_roles` self-assignment | ✅ Fixed | FORCE ROW LEVEL SECURITY applied |
| `citations` readable for unpublished stories | ✅ Fixed | RLS restricts to published+approved |
| `summary_blocks` readable for unpublished | ✅ Fixed | Same as above |
| `digest_stories` readable for unpublished digests | ✅ Fixed | RLS restricts to published digests |
| `tone_presets.prompt_modifier` exposed to anon | ✅ Fixed | Removed anon SELECT policy |

### Remaining Warnings
| Finding | Severity | Action Required |
|---------|----------|-----------------|
| Leaked password protection disabled | Warn | Enable in Supabase Dashboard → Auth → Settings |

### Active Concerns

**1. Edge functions lack JWT validation (Severity: High)**
- `chat-digest-config`, `generate-digest`, `ingest` accept any request
- **Evidence:** No `Authorization` header check in these functions
- **Exploit:** Anyone can trigger digest generation or ingest, consuming AI credits
- **Fix:** Add `supabase.auth.getUser(token)` check; difficulty: low

**2. No input validation in edge functions (Severity: Medium)**
- `generate-digest` trusts `category_slug` from request body without validation
- `ingest` trusts `source_id` without verifying it exists before creating a run
- **Fix:** Add Zod schemas; difficulty: low

**3. AI prompt injection via `source_items` (Severity: Medium)**
- `generate-digest` passes raw article titles/snippets into the AI prompt
- Malicious RSS content could manipulate AI output
- **Fix:** Sanitize/truncate article content before prompt construction; difficulty: medium

**4. No CSRF protection (Severity: Low)**
- SPA with `*` CORS origin — standard for Supabase but allows any origin to call edge functions
- Mitigated by JWT when properly implemented

---

## 9. Reliability and Failure Modes

### Error Handling Gaps
- **`useAuth` race condition:** `getSession()` and `onAuthStateChange` can fire simultaneously, causing double `syncUserData` calls. The `initialized` ref prevents double-setup but not double-sync. **Likely impact:** duplicate Stripe API calls.
- **`generate-digest` timeout risk:** Serial inserts for stories, citations, and summary_blocks. With 8 stories × 3 citations each = ~24+ sequential DB calls plus AI API call. Edge function timeout is 60s by default. **Probable issue.**
- **No retry logic in frontend:** Failed API calls show a toast but don't retry. React Query's default retry (3x) covers query failures but not mutations.

### Idempotency
- ✅ `generation_jobs.idempotency_key` prevents duplicate daily digests
- ✅ `source_items.content_hash` unique constraint prevents duplicate articles
- ⚠️ `citations` table has no unique constraint — duplicate citations possible on retry

### Partial Write Risk
- `generate-digest` creates digest → stories → citations → blocks in sequence without a transaction. If it fails mid-way, orphaned stories exist without a digest link. **Confirmed risk.**

---

## 10. Performance Review

### Confirmed Issues
- **Sequential DB inserts in `generate-digest`:** Could be parallelized with `Promise.all` for citations and summary_blocks within each story.
- **`useAuth` calls `check-subscription` on every session init:** This hits Stripe API on every page load. No caching.

### Probable Issues
- **No pagination in `useStories`:** `limit(20)` is hardcoded. As content grows, users can't load more.
- **`AnimatePresence` on all routes:** Every route transition triggers mount/unmount animations, which may feel sluggish with complex pages.
- **Framer Motion bundle size:** ~30KB gzipped. Significant for mobile-first app.

### Cache Opportunities
- `check-subscription` result could be cached for 5-10 minutes instead of re-checking every load
- Categories and tone_presets rarely change — could use longer staleTime (30min+)

---

## 11. Testing and Observability

### Current State
- **Unit tests:** 1 placeholder test (`src/test/example.test.ts`)
- **E2E:** Playwright configured but no test files
- **Coverage:** Effectively 0%

### Most Needed Tests
1. **`parseDigestConfigFromMessage`** — pure function, easy to test, critical for config extraction
2. **`generate-digest` edge function** — integration test with mock AI response
3. **Auth flow** — test `useAuth` state transitions
4. **RLS policies** — verify unpublished stories are not accessible
5. **Stripe checkout flow** — integration test

### Observability
- **Edge functions:** `console.log`/`console.error` only (Supabase captures these)
- **Frontend:** Custom `trackEvent()` sends to `analytics_events` table
- **No structured logging, metrics, or error tracking (e.g., Sentry)**

---

## 12. Refactoring Opportunities

### Quick Wins (Low Effort, High Payoff)
1. **Add route guards** — wrap authenticated routes in a `<ProtectedRoute>` component. Prevents accessing `/digest`, `/settings`, etc. without auth. **Risk: low.**
2. **Extract DigestFeed sub-components** — split header, story list, config section into separate files. File is 273 lines. **Risk: none.**
3. **Add input validation to edge functions** — Zod schemas for request bodies. **Risk: none.**
4. **Cache subscription check** — store result in Zustand with TTL. **Risk: low.**

### Medium Effort / High Payoff
5. **Add JWT validation to all edge functions** — standardize auth check. **Risk: low, but requires testing all functions.**
6. **Batch DB inserts in `generate-digest`** — use `Promise.all` for citations/blocks per story. **Risk: medium (error handling changes).**
7. **Persist Zustand store** — use `zustand/middleware` persist to localStorage. Eliminates flash of unauthenticated state. **Risk: medium (stale state edge cases).**
8. **Write core unit tests** — `digest-config-types.ts`, `store.ts`, `analytics.ts`. **Risk: none.**

### Large Strategic Improvements
9. **Replace regex RSS parser** — use a proper XML parser (DOMParser in Deno). Current regex fails on edge cases. **Risk: medium.**
10. **Add webhook for Stripe** — currently relies on polling via `check-subscription`. A webhook would provide real-time subscription updates. **Risk: medium (requires endpoint + signature verification).**

---

## 13. Guidance for Future AI Agents

### Before Making Changes
1. **Read first:** `src/App.tsx`, `src/lib/store.ts`, `src/hooks/useAuth.tsx`, and the relevant page/component
2. **Check types.ts** for DB schema before any Supabase query changes
3. **Never edit:** `src/integrations/supabase/types.ts`, `src/integrations/supabase/client.ts`

### Invariants to Preserve
- Stories must have `moderation_status = 'approved' AND published_at IS NOT NULL` to be user-visible
- `user_roles` is the only source of role data (never store roles on profiles)
- All edge functions must include CORS headers in every response (including errors)
- `content_hash` uniqueness on `source_items` is the dedup mechanism
- Design tokens are in `src/index.css` using HSL — never hardcode colors in components

### Patterns to Imitate
- React Query hooks in `src/hooks/` — follow `useStories` pattern
- Edge function structure — follow `chat-digest-config` for new AI functions
- UI components — use shadcn/ui components from `src/components/ui/`

### Anti-Patterns to Avoid
- Don't add backend logic to the frontend (no API keys in React code)
- Don't use `supabase.rpc("execute_sql")` or raw SQL from client
- Don't store sensitive data in Zustand (it's not encrypted)
- Don't skip CORS headers in edge function error responses
- Don't use `any` type casts without documenting why

### Validation After Changes
1. Run `bun run build` — must succeed with zero errors
2. Check that the modified edge function deploys successfully
3. For DB changes: verify RLS policies still work for both authenticated and admin roles
4. For UI changes: verify on mobile viewport (375px width)

---

## 14. Guidance for Human Developers

### Onboarding Order
1. Read `docs/PRD.md` for product context
2. Read this brief
3. Review `src/App.tsx` for routing structure
4. Review `src/lib/store.ts` for state shape
5. Review `src/hooks/useAuth.tsx` for auth flow
6. Review `src/pages/DigestFeed.tsx` for main UX
7. Review `supabase/functions/generate-digest/index.ts` for content pipeline
8. Run the app locally and complete onboarding

### Debugging Strategy
- **Stories not appearing?** Check `moderation_status` and `published_at` in stories table. Check RLS.
- **Auth issues?** Check Supabase dashboard → Auth → Users. Check email verification settings.
- **Edge function errors?** Check logs at `https://supabase.com/dashboard/project/artjvjteengcypxngkgw/functions/{name}/logs`
- **Stripe issues?** Check `STRIPE_SECRET_KEY` secret is set. Check `entitlements` table.

### Code Review Checklist
- [ ] All edge function responses include `corsHeaders`
- [ ] No secrets in frontend code
- [ ] New DB queries use proper RLS-aware patterns
- [ ] No `any` types without justification
- [ ] Animations use `transform`/`opacity` only (no layout properties)
- [ ] New pages added to `src/App.tsx` routes

---

## 15. Top 10 Concrete Recommendations

| # | Recommendation | Impact | Effort | Risk | Rationale |
|---|---------------|--------|--------|------|-----------|
| 1 | Add JWT validation to all edge functions | High | Low | Low | Currently any unauthenticated request can trigger AI generation and consume credits |
| 2 | Add route guards for authenticated pages | High | Low | Low | Users can navigate directly to /digest, /settings without being logged in |
| 3 | Add Zod input validation to edge functions | Medium | Low | None | Prevents malformed requests from causing cryptic errors |
| 4 | Write unit tests for `digest-config-types.ts` | Medium | Low | None | Critical parsing logic with zero test coverage |
| 5 | Batch DB inserts in `generate-digest` | Medium | Medium | Low | Prevents edge function timeouts as content scales |
| 6 | Cache `check-subscription` result | Medium | Low | Low | Reduces Stripe API calls from every page load to every 5-10 min |
| 7 | Refactor `DigestFeed.tsx` into sub-components | Medium | Low | None | 273 lines; readability and maintainability |
| 8 | Enable leaked password protection | Low | Trivial | None | Dashboard toggle in Supabase Auth settings |
| 9 | Add Stripe webhook for real-time subscription sync | Medium | Medium | Medium | Eliminates polling; ensures immediate entitlement updates |
| 10 | Replace regex RSS parser with proper XML parser | Medium | Medium | Medium | Current parser breaks on malformed feeds or unusual namespaces |

---

## 16. Open Questions / Unclear Areas

1. **`src/lib/mock-data.ts`** — Is this still used anywhere? Likely dead code from pre-Supabase era. Needs verification.
2. **Email verification** — Is Supabase configured with auto-confirm? Unverified users may not see stories due to RLS requiring `authenticated` role.
3. **`OPENAI_API_KEY` secret** — Set in Supabase but not referenced in any edge function. May be leftover or planned for future use.
4. **Stripe webhook endpoint** — The PRD mentions webhook handling for subscription events, but no webhook edge function exists yet. The system relies on polling via `check-subscription`.
5. **`digest_configs.raw_chat_messages`** — Column exists in schema but is never populated by the current `chat-digest-config` flow.
6. **Business category** — Listed in enums but has no RSS source configured. No content will be generated for it.
7. **Finance category** — Listed in enums but has no RSS source. Same gap as business.
8. **`suppress_rules` / `moderation_queue`** — Tables and policies exist but no admin UI for moderation workflow. Stories flagged for moderation are invisible to users but pile up.
