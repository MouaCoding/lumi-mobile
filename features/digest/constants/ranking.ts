/**
 * Named constants for the feed ranking + fatigue-rebalancing algorithm
 * (features/digest/hooks/ranking.ts). Previously these thresholds/weights were
 * inline magic numbers duplicated across ranking.ts, app/(tabs)/index.tsx
 * (feedSubtitle, the "Balanced for you" badge) and elsewhere — see
 * docs/ENGINEERING_AUDIT.md §2.
 *
 * FinalScore = Interest·WEIGHT_INTEREST + Importance·WEIGHT_IMPORTANCE
 *            + Novelty·WEIGHT_NOVELTY + DiversityBoost
 *            × ConfidenceMultiplier
 */

// Fatigue tiers (§10): thresholds at which content rebalancing kicks in.
export const FATIGUE_INJECT_THRESHOLD = 0.4; // inject ≥1 constructive story at position 2
export const FATIGUE_CAP_THRESHOLD = 0.6; // cap conflict/political content; lead with progress
export const FATIGUE_OVERRIDE_THRESHOLD = 0.8; // suppress conflict entirely, lead constructive
export const FATIGUE_CONFLICT_CAP_RATIO = 0.3; // max share of conflict content once capped

// Scoring weights (must sum to 1.0 before the confidence multiplier).
export const WEIGHT_INTEREST = 0.35;
export const WEIGHT_IMPORTANCE = 0.45;
export const WEIGHT_NOVELTY = 0.1;
export const WEIGHT_DIVERSITY = 0.1;

export const NOVELTY_DECAY_HOURS = 48;
/** Stories newer than this come first in the feed, whatever their score. */
export const TODAY_HOURS = 24;
export const DIVERSITY_SOURCE_CAP = 3; // source_count above this gets no extra diversity boost

export const CONFIDENCE_MULTIPLIER: Record<string, number> = {
  high: 1.0,
  medium: 0.85,
  low: 0.6,
};
export const DEFAULT_CONFIDENCE_MULTIPLIER = CONFIDENCE_MULTIPLIER.low;

// Negative sentiment/conflict category hints for fatigue detection (§10)
export const CONFLICT_CATEGORIES = new Set([
  "politics", "geopolitics", "public_safety", "crime", "conflict",
]);

// Constructive story categories for fatigue rebalancing (§10)
export const CONSTRUCTIVE_CATEGORIES = new Set([
  "science", "technology", "health", "innovation", "environment", "culture",
]);

// Global importance override threshold (§8 gap #6) — used by
// useGlobalImportantStories to pull in high-importance stories from all
// categories regardless of the user's followed topics.
export const GLOBAL_IMPORTANCE_THRESHOLD = 0.85;
