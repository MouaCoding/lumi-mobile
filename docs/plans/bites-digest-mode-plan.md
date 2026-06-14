# Bites Digest Mode plan

Source: docs/RFCs/RFC-013-Bites-Digest-Mode.md
Author: Claude · Date: 2026-06-05
Predecessors read: RFC-003 (External Source Link — reused for quick-hits), RFC-006 (edge-fn auth + input validation)

## Goals
- [ ] Opt-in **daily** "Bites" digest style: ~3-min, scannable, conversational — emulating digestible-newsletter *format/approachability* only (no third-party brand assets).
- [ ] Stays on-philosophy: `PROHIBITED_TERMS` sanitizer, source-grounding (§4), citations (§5), and fatigue rules (§10) all retained.
- [ ] **Free tier**, using the existing `casual` tone; never invokes the premium `witty` tone.
- [ ] **Toggle on the existing Home feed** (no new route group → no `AuthGate` segment changes).
- [ ] Reuse story fields (`title`/`bullet_summary[0]`/`summary`/`why_it_matters`); add only a `style` config axis, 3 small `digests` columns, a `generate-digest` branch, and 5 compact UI components.
- [ ] Lumi-native labels only: "Today's number", "The Gist", "Why it matters", "Also worth a bite", "Today's morsel".

## User flows
1. Home feed shows a "Briefing / Bites" segmented toggle. Tapping **Bites** re-renders the feed compact (hook → BiteCards → quick-hits → fun fact).
2. The chosen style persists in `user_preferences.digest_style` and is re-hydrated on cold start by `useAuth`, so the feed opens in the last-used style.
3. `generate-digest` called with `style: 'bites'` (daily only) returns a ~3-min digest: `hook_text`, ≤3–4 capped stories, and a sourced `fun_fact` (or null).
4. Tapping a `BiteCard` opens `/story/[id]` with full citations intact; quick-hits open the primary citation URL in-app (RFC-003).

## Non-functional requirements
- On-philosophy: no sensational headlines; sensitive categories still require ≥2 sources; fun fact must be source-grounded or omitted.
- ~3-minute total read budget (sum of `read_time_minutes` across surfaced Bites stories).
- Free; daily-only in v1 (weekly renders standard regardless of `digestStyle`).
- Gates after each milestone: `npm run typecheck && npm run lint && npm run test:ci`; UI milestones require the verification skill (run the app), per CLAUDE.md.
- Production-bundle smoke (`npx expo export`) stays green (guard against the supabase-otel/Hermes regression noted in runbooks/pre-launch-playbook §-1).

## Milestones

### M1 — Style config axis + persistence
Deps: none
- [ ] Add `DigestStyle` type, `VALID_STYLES`, `style` field + parse/validate/default — affects: [lib/digest-config-types.ts:19](../../lib/digest-config-types.ts#L19), [:30](../../lib/digest-config-types.ts#L30), [:49](../../lib/digest-config-types.ts#L49), [:52](../../lib/digest-config-types.ts#L52), [:86](../../lib/digest-config-types.ts#L86)
- [ ] Add `digestStyle` to `UserPreferences` + defaults + `signOut` reset — affects: [lib/store.ts:3](../../lib/store.ts#L3), [:63](../../lib/store.ts#L63), [:122](../../lib/store.ts#L122)
- [ ] Persist `digest_style` through the single write path — affects: [lib/userPreferences.ts](../../lib/userPreferences.ts)
- [ ] Hydrate `digestStyle` from `user_preferences` on sync — affects: [hooks/useAuth.ts:85](../../hooks/useAuth.ts#L85)
- [ ] Migration: `user_preferences.digest_style text not null default 'standard'` (parent repo `supabase/migrations/`)
- [ ] Re-copy `entitlements`/`user_preferences` types — affects: [types/supabase.ts](../../types/supabase.ts)
- [ ] Tests: unit — `digest-config-types` style round-trips (extend [lib/__tests__/digest-config-types.test.ts](../../lib/__tests__/digest-config-types.test.ts)); unit — store default + reset.

### M2 — `digests` extras schema
Deps: none (parallel with M1) — **but verify current `digests` columns first (Open Q #1)**
- [ ] Migration: add `hook_text`, `fun_fact`, `fun_fact_source_url` to `digests` (parent repo)
- [ ] Re-copy `digests` row type — affects: [types/supabase.ts](../../types/supabase.ts)
- [ ] Tests: type-compile only (no runtime).

### M3 — `generate-digest` Bites branch (backend)
Deps: M1, M2
- [ ] Accept `style` in the request body; **daily-only guard** (weekly ignores `style`) — affects: `../lumi-news-digest/supabase/functions/generate-digest/index.ts:63`
- [ ] Bites prompt branch: friendly non-sensational headline, one-line Gist, tightened `summary`, punchy `why_it_matters`; cap 3–4 stories to a ~3-min budget
- [ ] Generate `hook_text` + `fun_fact`/`fun_fact_source_url` (grounded in `source_items`; null if none qualifies)
- [ ] Retain `sanitizeText`/`PROHIBITED_TERMS` on all Bites output — affects: `generate-digest/index.ts:21-48`
- [ ] No extra entitlement gate (free; casual tone) — confirm it bypasses the premium gate at `generate-digest/index.ts:81-107`
- [ ] Tests: integration — `style:'bites'` returns hook + capped stories + (fun_fact|null); sensitive story without 2 sources excluded. Unit — read-time budget helper; unit — sanitizer rewrites a sensational Bites headline.

### M4 — Bites UI + feed toggle
Deps: M1 (data), M3 (content)
- [ ] `components/bites/BitesToggle.tsx` — segmented "Briefing / Bites" (haptics; writes `preferences.digestStyle`)
- [ ] `components/bites/DigestHook.tsx` — "Today's number" hero from `hook_text`
- [ ] `components/bites/BiteCard.tsx` — headline → Gist → why-it-matters; tap → `/story/[id]`
- [ ] `components/bites/QuickBites.tsx` — "Also worth a bite" list; opens primary citation URL via RFC-003 helper ([app/story/[id].tsx](../../app/story/[id].tsx) pattern)
- [ ] `components/bites/MorselFooter.tsx` — "Today's morsel" fun fact + source link
- [ ] Mount toggle + branch layout on the feed — affects: [app/(tabs)/index.tsx:51](../../app/(tabs)/index.tsx#L51); reuse `DigestSection`, `greeting()` [index.tsx:39](../../app/(tabs)/index.tsx#L39), `useTrackInteraction`
- [ ] Cache per style: query key `['digest', digestId, style]`
- [ ] Tests: component — toggle persists + BiteCard routes; manual mobile-qa via verification skill (run the app on a device/simulator).

### M5 — QA & gates
Deps: M1–M4
- [ ] `npm run typecheck && npm run lint && npm run test:ci` green
- [ ] Verification skill: run app, confirm toggle → compact render → story open
- [ ] `npx expo export --platform ios` smoke stays green

## Files touched
- [lib/digest-config-types.ts:19-100](../../lib/digest-config-types.ts#L19) — add `style` axis, parser, validator
- [lib/store.ts:3-11,63-71,122-139](../../lib/store.ts#L3) — `digestStyle` on `UserPreferences` + reset
- [lib/userPreferences.ts](../../lib/userPreferences.ts) — persist `digest_style`
- [hooks/useAuth.ts:85-108](../../hooks/useAuth.ts#L85) — hydrate `digestStyle`
- [app/(tabs)/index.tsx:39,51-70](../../app/(tabs)/index.tsx#L51) — toggle + branch + reuse `greeting()`
- `components/bites/*` (5 new files) — Bites UI
- [types/supabase.ts](../../types/supabase.ts) — re-copy after both migrations
- `../lumi-news-digest/supabase/functions/generate-digest/index.ts` — `style` body field + Bites branch + sanitizer retained
- parent `supabase/migrations/` — `user_preferences.digest_style`; `digests` hook/fun_fact columns

## Tests required
- [ ] Unit: `digest-config-types` — `style` parse/validate/default/round-trip
- [ ] Unit: store — `digestStyle` default + `signOut` reset
- [ ] Unit: Bites read-time budget helper (≤ ~3 min)
- [ ] Unit: sanitizer rewrites/strips a sensational term in a Bites headline
- [ ] Integration: `generate-digest` `style:'bites'` → hook + capped stories + sourced/null fun fact; sensitive-without-2-sources excluded
- [ ] Component: `BitesToggle` persists selection; `BiteCard` routes to `/story/[id]`
- [ ] Manual mobile-qa (verification skill): toggle → compact feed → story open, on device/simulator

## Open questions
- [ ] **Current `digests` columns unknown** — must read the live `digests` schema before writing the M2 migration (avoid clobbering existing fields). — block: **yes (M2)**
- [ ] **QuickBites data source** — confirm low-importance stories carry a usable URL. RFC-003 uses `citations.source_url` where `citation_order = 1`; Bites quick-hits should query low-importance stories joined to their primary citation. — block: no
- [ ] **`generate-digest` body parsing** — confirm adding `style` doesn't trip any strict/unknown-field rejection in the current handler. — block: no
- [ ] **Fun-fact feasibility** — reliably extracting a *grounded* fun fact from `source_items` may be hard; v1 accepts null + hidden section. Confirm that's acceptable. — block: no
- [ ] **Persistence location** — `user_preferences.digest_style` column (recommended) vs. stuffing into the AI `digest_config` JSON. Plan assumes a dedicated column. — block: no
- [ ] **Read-time source** — `stories.read_time_minutes` exists; confirm it's populated reliably enough to budget against (fallback: estimate from text length). — block: no

## Out of scope
- Weekly "week in bites" (weekly stays standard in v1).
- Interactive quiz module (separate RFC; leverages existing AI chat infra).
- Streak / retention loop around daily Bites.
- `stories.kicker` witty-closer field (P2).
