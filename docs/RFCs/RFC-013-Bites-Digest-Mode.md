# RFC-013: Bites Digest Mode

**ID:** RFC-013
**Title:** Bites — a compact, approachable daily digest style
**Priority:** Should Have
**Complexity:** Medium
**Features:** F0xx (Digest formats)
**Predecessors:** RFC-003 (External Source Link — reused for quick-hits), RFC-006 (edge-fn auth)
**Successors:** — (P3 quizzes/streaks tracked separately)

---

## Summary

Add an opt-in **"Bites"** digest style: a short (~3-minute), highly scannable, conversational version of the daily digest inspired by the *format and approachability* of digestible financial newsletters — **not** their branding or voice. Bites reuses Lumi's existing story data model and the existing `casual` tone; it adds a light layout, a daily **hook**, quick-hit external links, and a sourced **fun fact**.

Crucially, Bites stays **on-philosophy** ([DIGEST_CONTENT_PHILOSOPHY.md](../DIGEST_CONTENT_PHILOSOPHY.md)): the source-grounding rules (§4), citation requirements (§5), fatigue rules (§10), and the `PROHIBITED_TERMS` sanitizer all remain in force. Bites loosens the *prose register* (playful, scannable), never the editorial integrity (no sensationalism, no invented facts).

> **Explicit non-goal / IP guardrail:** do not copy any third-party newsletter's brand assets, audience nicknames, or signature section names. All labels in this RFC are Lumi-native and generic (see §6). Emulate the *digestible structure and friendly approachability* only.

> **Scope (v1): daily digest only.** A weekly "week in bites" is explicitly out of scope for this RFC (see Out of scope). v1 applies Bites solely to the `digest_type = 'daily'` path; weekly digests continue to render in the standard style regardless of `digestStyle`.

---

## Decisions (recommended defaults — flippable)

| Decision | Default chosen | Rationale |
|---|---|---|
| **Tier** | **Free** | Bites is a habit/retention driver; gating it defeats the purpose. It uses the `casual` tone, which is already free ([constants/tones.ts](../../constants/tones.ts)). (Note: `witty`/"Optimistic" stays premium — Bites must **not** use it, or it inherits the paywall.) |
| **Surface** | **Toggle on the existing feed** | Lower friction than a new tab; avoids adding a top-level route group (which would require new `AuthGate` segment checks in [app/_layout.tsx](../../app/_layout.tsx)). A segmented "Briefing / Bites" control at the top of the Home feed. |

Flip either by changing §1 (config default/gating) and §5 (mount point) respectively.

---

## Architecture

### 1. Config

Add an orthogonal **style** axis (do not overload the `format`/`depth` enum, which controls length, not register).

```ts
// lib/digest-config-types.ts
export type DigestStyle = 'standard' | 'bites';
export const VALID_STYLES = ['standard', 'bites'] as const;

// DigestConfig gains:
//   style: DigestStyle;   // default 'standard'
```
- Add `style` to `DEFAULT_DIGEST_CONFIG` (`'standard'`), to `parseDigestConfigFromMessage` (validate against `VALID_STYLES`, fallback `'standard'`), and to `validateDigestConfig`.
- Mobile store: add `digestStyle: DigestStyle` to `UserPreferences` in [lib/store.ts](../../lib/store.ts) (default `'standard'`).
- Persistence: new `user_preferences.digest_style text not null default 'standard'`; thread through [lib/userPreferences.ts](../../lib/userPreferences.ts) `persistUserPreferences()` and the `useAuth` hydration in [hooks/useAuth.ts](../../hooks/useAuth.ts). **Re-copy `types/supabase.ts` after the migration** (manual-copy rule).

### 2. Voice

Bites uses the existing **`casual`** tone ("Friendly Companion") — free, conversational, jargon-light. The `generate-digest` `PROHIBITED_TERMS` sanitizer stays applied, so playful ≠ sensational. No new tone is introduced.

### 3. Data model

Stories need **nothing new** — Bites reuses existing fields:

| Bites slot | Existing field | Source |
|---|---|---|
| Headline | `stories.title` | already generated |
| "The Gist" (1 line) | `stories.bullet_summary[0]` | [philosophy §6.3](../DIGEST_CONTENT_PHILOSOPHY.md) |
| What happened (trimmed) | `stories.summary` | §6.1 |
| Why it matters | `stories.why_it_matters` | §6.2 |

Digest-level additions (small). **Verify current `digests` columns first**, then migrate:

```sql
-- migration: bites digest extras  [verify existing digests schema before applying]
alter table public.digests
  add column if not exists hook_text text,             -- "Today's number" one-liner
  add column if not exists fun_fact text,              -- "Today's morsel"
  add column if not exists fun_fact_source_url text;   -- citation for the fun fact (§5 grounding)
```
Optional P2: `stories.kicker text` (a one-line witty closer). Not in MVP.

### 4. `generate-digest` prompt branch

In [../../../lumi-news-digest/supabase/functions/generate-digest/index.ts](../../../lumi-news-digest/supabase/functions/generate-digest/index.ts), when the request carries `style: 'bites'`:

- Target a **~3-minute total read** (budget `read_time_minutes` across surfaced stories; cap at ~3–4 stories).
- Per story: a friendly, **non-sensational** headline; a one-sentence Gist; a tightened `summary`; a punchy `why_it_matters`. Keep all grounding rules — every claim still traces to `source_items`.
- Generate `hook_text` (a "by the numbers" one-liner drawn from the day's stories) and `fun_fact` + `fun_fact_source_url` (must be grounded in a real `source_item`; if none qualifies, leave null — see Edge Cases).
- **Apply `sanitizeText`/`PROHIBITED_TERMS` to all Bites output** (headlines included). Sensitive categories still require ≥2 sources (§5). Fatigue rules (§10) still apply.
- Pass `style` through the request schema (extend the existing body parsing) and gate nothing extra (free feature).

### 5. UI

A `BitesDigest` layout mounted via a segmented control at the top of the Home feed ([app/(tabs)/index.tsx](../../app/(tabs)/index.tsx)); selection reads/writes `preferences.digestStyle`.

New components (under `components/bites/`):
- `BitesToggle` — "Briefing / Bites" segmented control (haptics on switch).
- `DigestHook` — hero card rendering `hook_text` ("Today's number").
- `BiteCard` — compact: headline → Gist → why-it-matters (→ optional kicker P2). Replaces `StoryCard` in this mode; tap still routes to `/story/[id]`.
- `QuickBites` — a scannable list of lower-importance stories that carry an external source link (reuse RFC-003), labeled "Also worth a bite."
- `MorselFooter` — renders `fun_fact` + source link ("Today's morsel").

Reuse `DigestSection`, the existing `greeting()` ([(tabs)/index.tsx:39](../../app/(tabs)/index.tsx#L39)), theme tokens, and `useTrackInteraction`.

### 6. Lumi-native labels (NOT third-party brand assets)

| Slot | Lumi label |
|---|---|
| Daily hook | **"Today's number"** |
| Per-story one-liner | **"The Gist"** |
| Implications | **"Why it matters"** (generic) |
| Quick-hit links | **"Also worth a bite"** |
| Fun fact | **"Today's morsel"** |
| Audience term | none — address the reader directly ("you"); do **not** coin a nickname that echoes another product |

---

## Acceptance criteria

- [ ] `style` added to `DigestConfig`, defaults, parser, and validator; `digest_style` persisted in `user_preferences`
- [ ] Home feed shows a "Briefing / Bites" toggle; selection persists across cold start (re-hydrated by `useAuth`)
- [ ] In Bites mode the feed renders `DigestHook`, `BiteCard`s, `QuickBites`, and `MorselFooter`
- [ ] `generate-digest` produces a ~3-min Bites digest with `hook_text` and (when available) a sourced `fun_fact`
- [ ] All Bites text passes the `PROHIBITED_TERMS` sanitizer; no sensational headlines
- [ ] Sensitive-category stories in Bites still satisfy the ≥2-source rule (§5)
- [ ] Bites is available on the **free** tier; it never invokes the premium `witty` tone
- [ ] Tapping a `BiteCard` opens `/story/[id]` with full citations intact
- [ ] No third-party brand assets, nicknames, or signature section names appear anywhere

---

## Edge cases

- **No qualifying fun fact / hook:** leave `fun_fact`/`hook_text` null; UI hides the section. Never fabricate to fill the slot (§4 hard rule).
- **Fewer than 3 strong stories:** render what passes the inclusion gate (§11); Bites degrades to 1–2 cards rather than padding with low-signal stories.
- **High fatigue (§10):** fatigue rebalancing still applies — Bites leads with a constructive story when `fatigueLevel > 0.6`.
- **Quick Bites with no external link:** omit the rail if no lower-importance stories carry a source URL.
- **Style switch mid-session:** toggling re-queries the digest for the selected style; cache both under distinct query keys (`['digest', digestId, style]`).

---

## Testing

- **Unit:** `digest-config-types` — `style` parse/validate/default round-trips (extend [lib/__tests__/digest-config-types.test.ts](../../lib/__tests__/digest-config-types.test.ts)).
- **Unit:** read-time budgeting helper (≤ ~3 min) for Bites selection.
- **Unit:** sanitizer applied to Bites headlines (regression: a sensational term is rewritten/removed).
- **Integration:** `generate-digest` with `style:'bites'` returns hook + fun_fact + capped story count; sensitive story without 2 sources is excluded.

---

## File changes

| Action | File | Notes |
|---|---|---|
| Modify | [lib/digest-config-types.ts](../../lib/digest-config-types.ts) | `DigestStyle`, `VALID_STYLES`, config field + parse/validate |
| Modify | [lib/store.ts](../../lib/store.ts) | `digestStyle` on `UserPreferences` |
| Modify | [lib/userPreferences.ts](../../lib/userPreferences.ts) | persist `digest_style` |
| Modify | [hooks/useAuth.ts](../../hooks/useAuth.ts) | hydrate `digestStyle` |
| Modify | [app/(tabs)/index.tsx](../../app/(tabs)/index.tsx) | mount `BitesToggle` + branch layout |
| Create | `components/bites/BitesToggle.tsx`, `DigestHook.tsx`, `BiteCard.tsx`, `QuickBites.tsx`, `MorselFooter.tsx` | new UI |
| Modify | `generate-digest/index.ts` (parent repo) | `style` in body schema + Bites prompt branch, sanitizer retained |
| Create | migration: `digests` hook/fun_fact + `user_preferences.digest_style` | verify schema first |
| Modify | [types/supabase.ts](../../types/supabase.ts) | re-copy after migration |

---

## Out of scope (future)

- **Quiz / interactive** module (a 3-question "did you catch this?" generated from the digest) — leverages existing AI chat infra; separate RFC.
- **Streak / retention loop** around daily Bites.
- `kicker` witty closer field.
- Bites for the **weekly** digest ("week in bites").
