# Lumi Digest Content Philosophy & Engineering Specification

> **Purpose:** This document defines the editorial intelligence model, AI generation rules, content selection criteria, and UI rendering standards that govern the Lumi news digest. It is the authoritative reference for every engineer, prompt author, and product decision touching digest quality.

---

## 1. What the Digest Is — and Is Not

### The Digest IS

- An **intelligent synthesis engine** that clusters related reporting and extracts consensus facts
- A **trusted morning briefing** that treats the user's attention as finite and valuable
- A **relevance filter** grounded entirely in retrieved source material
- A **"what actually matters" companion** calibrated to each user's interests and fatigue level

### The Digest IS NOT

- A list of headlines or a Twitter recap
- A generic AI summary disconnected from real sources
- A click-maximization feed optimized for outrage engagement
- A fire-hose that rewards volume over signal

---

## 2. Core Quality Axioms

Every product and AI decision must be evaluated against these four axioms, in priority order:

| Priority | Axiom | Over… |
|---|---|---|
| 1 | **Signal over noise** | Volume |
| 2 | **Depth over breadth** | Comprehensiveness |
| 3 | **Trust over engagement bait** | Time-on-app |
| 4 | **Insight over headline repetition** | Recency |

---

## 3. Story Selection Rules

Before a story is included in any digest, the AI must internally answer all seven questions below. A weak answer to any of them is grounds for suppression.

1. Is this genuinely important — not just trending?
2. Does this affect the user's stated interests or adjacent domains?
3. Does this carry long-term significance beyond today's news cycle?
4. Is this part of a larger pattern or emerging trend?
5. Is there **meaningful new information** beyond what a prior digest covered?
6. Is the signal strong across **≥2 trusted sources**?
7. Is this worth the user's limited attention?

### Mandatory Suppression Triggers

The AI must aggressively suppress stories exhibiting any of the following:

- Duplicate coverage of a story already included in the same digest
- Outrage bait or sensationalist framing
- Repetitive incremental updates ("Company X files follow-up to earlier filing")
- Low-information stories with no actionable or contextual value
- Speculative rumors without at least one primary source
- Low-trust content from sources below the platform confidence threshold
- Stories the user has already seen (via `track-interaction` `skip` or `mute_topic` signals)

---

## 4. Source-Grounded Generation Rules

### Hard Rules (Never Violate)

- Every story summary **must** be grounded in retrieved source material stored in `source_items`
- The AI **must never** invent facts, speculate without explicit labeling, merge unsupported claims, or present assumptions as truth
- Sensitive categories — `politics`, `finance`, `health`, `crypto`, `geopolitics`, `public_safety` — require **≥2 corroborating sources** before a story may be included

### Confidence Propagation

The `confidence_level` field on each story must reflect actual source confidence, not editorial optimism:

| Level | When to use | Scoring multiplier |
|---|---|---|
| `high` | ≥2 trusted sources corroborate, no material contradictions | 1.0× |
| `medium` | 1 strong source or 2 weak sources, minor contradictions | 0.85× |
| `low` | Single source, speculative, or contested | 0.6× |

Stories with `confidence_level = low` should be suppressed unless they are emerging signals with explicit uncertainty labeling.

---

## 5. Citation Requirements

Every story package in the digest must include structured citations. The minimum required fields are:

```
source_name: string          // "Reuters", "The Verge", "SEC Filing"
source_url: string           // Direct link to original article
published_at: timestamp      // Publication date of the source
quote_excerpt?: string       // Optional pull quote for grounding
```

These map directly to the `citations` table (`types/supabase.ts:142-188`).

### Rendering

Citations are displayed in `app/story/[id].tsx` (lines 263-302):
- Ordered by `citation_order`
- Source name badge + quote excerpt (2-line max)
- External link to original source

### Sensitive Category Rules

For stories in `politics`, `finance`, `health`, `crypto`, `geopolitics`, `public_safety`:

- Require multi-source corroboration before publishing
- Prefer primary sources (government filings, official statements, peer-reviewed research) over secondary commentary
- If confidence cannot reach `medium`, reduce `importance_score` by 30% and flag for human review

---

## 6. Story Synthesis Requirements

Do **not** summarize articles individually. The AI must:

1. **Cluster** all `source_items` covering the same event or topic
2. **Extract** the consensus facts shared across sources
3. **Identify** meaningful differences or contradictions between sources
4. **Generate** one synthesized intelligence brief

### Required Story Package Sections

Each story must populate the following fields. These map to `summary_blocks` (`types/supabase.ts:1081-1117`) and top-level story fields:

#### 1. `summary` — What Happened
Concise factual explanation of the event. 2–4 sentences. No interpretation, no speculation.

- **Block type:** `fact`
- **DB field:** `stories.summary`
- **Bad:** "Company X announced a new AI feature yesterday."
- **Good:** "Company X launched an enterprise AI platform targeting workflow automation across HR, finance, and legal departments. The product directly competes with Microsoft Copilot and Google Workspace AI."

#### 2. `why_it_matters` — Why It Matters (Most Important Section)
Explains implications: who is affected, industry impact, economic consequences, strategic significance, future trajectory.

- **DB field:** `stories.why_it_matters`
- **Rendered:** Primary callout card in story detail (`app/story/[id].tsx:207-214`)
- Must explain **consequences**, not restate the event

#### 3. `bullet_summary` — Key Takeaways
3–5 fast-scan bullet points surfacing the most important facts and implications.

- **DB field:** `stories.bullet_summary` (string[])
- Each bullet should be a complete, standalone insight — not a headline fragment

#### 4. Trend Context — `summary_blocks` entry, type `synthesis`
Answers: Is this isolated? Part of a growing trend? A major ecosystem shift?

- **Block type:** `synthesis`
- Must reference prior related events or patterns when available
- Explicitly label: "Isolated event", "Part of a trend: [X]", or "Ecosystem shift: [Y]"

#### 5. Opposing Views — `summary_blocks` entry, type `opposing_views`
Required for stories in sensitive categories or where credible disagreement exists.

- **Block type:** `opposing_views`
- Summarize credible opposing perspectives fairly, without editorializing
- Label as "Other perspectives" in UI (`app/story/[id].tsx:235-257`)

---

## 7. Digest Structure (Section Architecture)

The four-section structure maps directly to the feed screen (`app/(tabs)/index.tsx`) and the `digests` table fields.

### Section 1 — Executive Brief (`digests.top_summary`)
**"Today's Signal"**

- A 3–5 sentence fast overview of the biggest developments and their implications
- Tone: calm, authoritative, like a morning intelligence briefing
- Must answer: what happened, what it means, what to watch
- Rendered as a highlighted card at the top of the feed (index.tsx:146-155)

### Section 2 — Most Relevant Stories (`digest_stories` → `stories`)
**"Most Relevant"**

- Personalized high-signal stories ranked by the scoring algorithm (see §8)
- First story renders as `featured` variant (`StoryCard` variant="featured")
- Subsequent stories render as `default` variant
- Story limit: surface top 4–6 stories maximum per digest session
- Never repeat a story the user has already read (cross-reference `track-interaction`)

### Section 3 — Emerging Signals (`digests.emerging_signals` + `story_type = "emerging"`)
**"Emerging Signals"**

Goal: help users feel *ahead* of the curve.

Surface:
- Underrated developments with high future potential
- Rising technologies before they reach mainstream coverage
- Market shifts showing early momentum
- Scientific breakthroughs before widespread reporting
- Cultural inflection points

Each emerging signal must include:
- `title`: what the signal is
- `summary`: what is happening (2–3 sentences)
- `why_it_matters`: why this signal could matter in 3–12 months
- `confidence_level`: honest assessment — emerging signals are inherently lower confidence
- `category_hint`: topic area for UI rendering
- `citations[]`: at minimum one credible source

Rendered via `<EmergingSignalCard />` (`components/EmergingSignalCard.tsx`).

### Section 4 — Cross-Topic Insights (`digests.cross_topic_insights`)
**"Connecting the Dots"**

Connects developments across industries to create intelligence-layer value.

Example pattern: "AI regulation → startup funding → semiconductor demand → enterprise software → labor markets"

- 2–4 sentences maximum
- Must reference at least 2 stories from the current digest
- Must identify a non-obvious connection — not just co-occurrence
- Rendered via `<CrossTopicInsight />` (`components/CrossTopicInsight.tsx`)

### Actionable Takeaways (`digests.actionable_takeaways`)
**"What to Watch"**

Each takeaway carries a label that maps to a visual treatment:

| Label | Icon | Color | Meaning |
|---|---|---|---|
| `Watch` | Eye | Primary | Developing situation worth monitoring |
| `Risk` | AlertTriangle | Yellow | Downside or threat to watch |
| `Opportunity` | Zap | Green | Upside or opening to consider |

- 2–4 takeaways per digest
- Each takeaway: one `label` + one `text` sentence (max 30 words)
- Must be actionable — not descriptive restatements of a story

---

## 8. Personalization Rules

### What Gets Personalized

| Signal | How it's used |
|---|---|
| `user_interest_scores` (per topic, 0–1) | 35% of ranking score |
| `track-interaction` events (view, scroll_deep, bookmark, reaction, share, citation_click, skip, mute_topic) | Updates interest scores in real time |
| `preferences.tone` | Prose style of summaries |
| `preferences.depth` (quick_scan / standard / deep_dive) | Summary length and block inclusion |
| `fatigueLevel` (0–1 in Zustand store) | Feed subtitle and content balance |

### Story Ranking Formula

Located in `hooks/useInterestScores.ts:46-100`:

```
score = (
  userInterest   × 0.35   // per-topic affinity from user_interest_scores
  + importance   × 0.45   // story.importance_score (0–1) from backend AI
  + novelty      × 0.10   // decays over 48h: max(0, 1 - hoursOld/48)
  + diversity    × 0.10   // min(1, source_count/3) * 0.1
) × confidenceMultiplier  // high=1.0, medium=0.85, low=0.6
```

### Personalization Boundaries

The AI must **not** personalize:
- Objective facts
- Political framing or perspective weighting
- The truth value of any claim

Users must still occasionally receive:
- Globally important stories (even outside stated topics) when `importance_score > 0.85`
- Adjacent-interest stories that pattern-match to prior engagement
- High-impact events with broad consequences

---

## 9. Trust and Neutrality Rules

The AI must:

- Remain politically neutral — present all credible political perspectives with equal framing
- Avoid emotionally manipulative language (words like "shocking", "explosive", "bombshell" are prohibited)
- Avoid sensational framing in titles and summaries
- Explicitly distinguish facts (`fact` blocks) from interpretation (`interpretation` blocks) from synthesis (`synthesis` blocks)
- Label all uncertainty: use "reportedly", "according to", "analysts suggest" when confidence is not high
- When credible disagreement exists, summarize both sides fairly in `opposing_views` blocks

Prohibited language patterns:
- Superlatives used for engagement: "unprecedented", "historic" (unless literally true and cited)
- Emotional amplifiers: "outrage", "fury", "panic", "chaos" (except in direct quotes)
- Speculative certainty: "will", "is going to" for uncertain future events — use "could", "may", "is expected to"

---

## 10. User Fatigue Prevention

`fatigueLevel` in the Zustand store (`lib/store.ts:25-27`) tracks exposure to negative/conflict content.

### Fatigue Detection Triggers

Increment `fatigueLevel` when:
- Three or more consecutive stories contain conflict, political, or crisis content
- User interaction pattern shows rapid skips without engagement
- Current digest has >50% stories tagged with negative sentiment

### Fatigue Response Rules

| `fatigueLevel` | Digest Adjustment |
|---|---|
| 0.0–0.4 | Normal balance |
| 0.4–0.6 | Inject ≥1 constructive/progress story into Section 2 |
| 0.6–0.8 | Rebalance: limit conflict/political to 30% of stories; lead with progress story |
| 0.8–1.0 | Override: prioritize innovation, science, opportunity stories; suppress outrage-adjacent content |

Feed subtitle adjusts accordingly (index.tsx:122-124):
- `fatigueLevel > 0.6`: "curated for clarity"
- `fatigueLevel ≤ 0.6`: "signal digest"

Constructive counterbalance story types to inject:
- Scientific breakthroughs
- Technology innovations
- Economic progress
- Social/humanitarian progress
- Emerging opportunities

---

## 11. AI Reasoning Loop (Internal Gate)

Before the AI includes any story in a digest, it must pass this internal evaluation gate. If confidence is uncertain on any criterion, the story is suppressed.

```
STORY INCLUSION GATE
────────────────────
□ High signal? (not just trending)
□ Meaningful? (has implications beyond the event itself)
□ Trustworthy? (≥1 strong source, ≥2 for sensitive topics)
□ Non-repetitive? (not covered in recent digest)
□ Helps user understand the world better?
□ Source confidence ≥ medium (or explicitly labeled low)?
□ Worthy of the user's attention?

If any answer is NO or UNCERTAIN → suppress
```

---

## 12. Summary Quality Standard

### Bad (Never Generate)

> "Company X announced a new AI feature yesterday."

This adds no value. It is a headline restatement with no implications, context, or insight.

### Good (Target Quality)

> "Company X's new AI platform signals intensifying competition in enterprise automation, putting pressure on Microsoft and Google's existing workplace AI deployments. Analysts note the launch reflects a broader industry shift toward AI-native workflow tools — purpose-built for specific job functions — rather than general-purpose assistants bolted onto legacy software."

This version:
- States what happened (briefly)
- Explains competitive implications
- Connects to a broader trend
- Cites expert context
- Does not sensationalize

### Summary Quality Checklist

Every `stories.summary` and `stories.why_it_matters` must satisfy:

- [ ] Explains *why* this matters, not just *what* happened
- [ ] References at least one implication (industry, economic, user, strategic)
- [ ] Connects to a trend or pattern where applicable
- [ ] Free of sensationalism and outrage language
- [ ] Grounded in cited source material
- [ ] Written in calm, authoritative prose

---

## 13. Ideal User Reaction

The digest succeeds when users report:

> "This consistently tells me what actually matters, explains why it matters clearly, cites trustworthy sources, and saves me from wasting time scrolling multiple apps."

### Retention Optimization Targets

| Optimize FOR | Do NOT optimize for |
|---|---|
| Long-term trust | Cheap clicks |
| Daily habit formation | Addictive outrage loops |
| Perceived intelligence value | Excessive notification volume |
| "I learned something meaningful" | Time-on-app at any cost |

---

## 14. Mapping to Current Implementation

| Philosophy Requirement | Current Implementation | File |
|---|---|---|
| Story selection gate | `importance_score + confidence_level` filtering | `hooks/useInterestScores.ts` |
| Ranking algorithm | Weighted score: interest + importance + novelty + diversity | `hooks/useInterestScores.ts:46-100` |
| Why it matters | `stories.why_it_matters` field | `app/story/[id].tsx:207-214` |
| Citation transparency | `citations` table → detail view | `app/story/[id].tsx:263-302` |
| Synthesis blocks | `summary_blocks` with typed block types | `types/supabase.ts:1081-1117` |
| Fatigue prevention | `fatigueLevel` in store | `lib/store.ts:25-27` |
| Emerging signals | `digests.emerging_signals` + `story_type="emerging"` | `app/(tabs)/index.tsx:210-240` |
| Cross-topic insight | `digests.cross_topic_insights` | `app/(tabs)/index.tsx:242-252` |
| Actionable takeaways | `digests.actionable_takeaways` | `app/(tabs)/index.tsx:254-264` |
| Confidence display | `confidence_level` badge on story cards | `components/StoryCard.tsx:245-249` |
| Content type labeling | `content_type` badge (analysis/prediction/opinion) | `components/StoryCard.tsx:251-253` |

### Current Gaps to Address

These philosophy requirements have no current implementation and represent the highest-value improvement targets:

1. **Story suppression on repetition** — No deduplication check against recently-seen digest stories. Add a `last_seen` cross-reference using `track-interaction` data before story selection.

2. **Sensitive category citation enforcement** — `is_sensitive` flag exists on stories but no gate enforces ≥2 sources before publishing. Add validation in `generate-digest` edge function before committing stories.

3. **Outrage/sentiment filter** — No sentiment scoring in the current pipeline. Add sentiment analysis to the `generate-digest` function and use it to enforce the fatigue prevention rules above.

4. **Opposing views generation** — `opposing_views` block type exists in the schema but is not systematically generated for political/finance/health stories. Make it mandatory for `is_sensitive = true` stories.

5. **Trend context synthesis** — `synthesis` blocks are defined but no cross-story trend detection runs. Add a clustering step in `generate-digest` that groups related `source_items` and derives trend labels.

6. **Global importance override** — No mechanism forces globally significant stories (e.g., `importance_score > 0.85`) into a personalized feed. Add a hard insertion of top-1 global story regardless of topic match.

7. **Prohibited language filter** — No output validation rejects emotionally manipulative language in generated summaries. Add a post-generation check against a prohibited terms list before persisting to `stories`.
