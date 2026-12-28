import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import {
  CONFLICT_CATEGORIES,
  CONSTRUCTIVE_CATEGORIES,
  CONFIDENCE_MULTIPLIER,
  DEFAULT_CONFIDENCE_MULTIPLIER,
  DIVERSITY_SOURCE_CAP,
  FATIGUE_CAP_THRESHOLD,
  FATIGUE_CONFLICT_CAP_RATIO,
  FATIGUE_INJECT_THRESHOLD,
  FATIGUE_OVERRIDE_THRESHOLD,
  NOVELTY_DECAY_HOURS,
  TODAY_HOURS,
  WEIGHT_DIVERSITY,
  WEIGHT_IMPORTANCE,
  WEIGHT_INTEREST,
  WEIGHT_NOVELTY,
} from "@/features/digest/constants/ranking";

/** Neutral affinity used for topics with no usable persisted score. */
export const NEUTRAL_AFFINITY = 0.5;

/**
 * Builds the interest-score map from persisted rows, seeding every followed
 * topic that has no usable score with a neutral baseline.
 *
 * `affinity_score` is nullable in the schema, and a null must be treated the
 * same as a missing row. Keying it directly left `null` in the map (the key
 * exists, so the seeding loop skipped it), and scoreStory's arithmetic then
 * coerced it to 0 — ranking the topic as actively disliked rather than neutral.
 */
export function buildInterestScores(
  rows: { category_slug: string; affinity_score: number | null }[] | null,
  topics: string[],
): Record<string, number> {
  const seeded: Record<string, number> = {};
  for (const row of rows ?? []) {
    if (row.affinity_score !== null) seeded[row.category_slug] = row.affinity_score;
  }
  for (const slug of topics) {
    if (!(slug in seeded)) seeded[slug] = NEUTRAL_AFFINITY;
  }
  return seeded;
}

/** Fetches persisted affinity scores and syncs them into Zustand. */
export function useInterestScores() {
  const { userId, interestScores, setInterestScores, preferences } = useAppStore();

  const query = useQuery({
    queryKey: ["interest_scores", userId],
    queryFn: async (): Promise<Record<string, number>> => {
      if (!userId) return {};
      const { data, error } = await supabase
        .from("user_interest_scores")
        .select("category_slug, affinity_score")
        .eq("user_id", userId);
      if (error) throw error;

      return buildInterestScores(data, preferences.topics);
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 10, // 10 min
    refetchOnWindowFocus: false,
  });

  // Keep Zustand in sync whenever the DB data refreshes
  useEffect(() => {
    if (query.data && Object.keys(query.data).length > 0) {
      setInterestScores(query.data);
    }
  }, [query.data, setInterestScores]);

  // The ranking reads the scores from Zustand, which gets them one render after
  // the query does, so they still count as loading until they're there.
  const isSyncing = !!query.data && Object.keys(query.data).length > 0 && interestScores !== query.data;

  return { interestScores, isLoading: query.isLoading || isSyncing, refetch: query.refetch };
}

export interface RankedStoriesOptions<T> {
  /** Story IDs the user has already viewed — filtered from the ranked list */
  seenIds?: Set<string>;
  /** High-importance stories from all categories to inject if not already present */
  globalStories?: T[];
  /** Current fatigue level 0–1 from Zustand store */
  fatigueLevel?: number;
}

type Rankable = {
  id: string;
  category_slug?: string | null;
  importance_score?: number | null;
  confidence_level?: string | null;
  published_at?: string | null;
  source_count?: number | null;
};

/**
 * Applies interest scores + importance to rank stories.
 * Also handles:
 *   - Deduplication of already-seen stories (§3 gap #1)
 *   - Global importance override injection (§8 gap #6)
 *   - Fatigue-based content rebalancing (§10)
 *
 * Memoized on the actual inputs that affect the result — without this the
 * whole filter/inject/sort/rebalance pipeline re-ran on every render (e.g. a
 * chat-panel toggle), producing a new array identity each time and forcing
 * every visible StoryCard to re-render.
 */
export function useRankedStories<T extends Rankable>(
  stories: T[] | undefined,
  opts: RankedStoriesOptions<T> = {},
): T[] {
  const { interestScores, fatigueLevel: storeFatigue } = useAppStore();
  const { seenIds, globalStories, fatigueLevel } = opts;
  const activeFatigue = fatigueLevel ?? storeFatigue;

  return useMemo(() => {
    if (!stories?.length && !globalStories?.length) return [];

    const now = Date.now();

    // 1. Filter out stories the user has already seen
    const pool = (stories ?? []).filter((s) => !seenIds?.has(s.id));

    // 2. Inject globally significant stories not already in the pool (§8 gap #6)
    if (globalStories?.length) {
      const poolIds = new Set(pool.map((s) => s.id));
      const seenSet = seenIds ?? new Set<string>();
      for (const gs of globalStories) {
        if (!poolIds.has(gs.id) && !seenSet.has(gs.id)) {
          pool.push(gs);
        }
      }
    }

    // 3. Today's stories first, then by weighted score
    const scored = sortForFeed(pool, interestScores, now);

    // 4. Fatigue-based content rebalancing (§10)
    if (activeFatigue >= FATIGUE_INJECT_THRESHOLD) {
      return applyFatigueRebalancing(scored, activeFatigue, interestScores, now);
    }

    return scored;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, seenIds, globalStories, activeFatigue, interestScores]);
}

/** Best score first, with today's stories before yesterday's. */
export function sortForFeed<T extends Rankable>(
  stories: T[],
  interestScores: Record<string, number>,
  now: number,
): T[] {
  const todayFrom = now - TODAY_HOURS * 3_600_000;
  const rank = new Map(
    stories.map((s) => [
      s,
      {
        isToday: !!s.published_at && Date.parse(s.published_at) >= todayFrom ? 1 : 0,
        score: scoreStory(s, interestScores, now),
      },
    ]),
  );
  return [...stories].sort((a, b) => {
    const [ra, rb] = [rank.get(a)!, rank.get(b)!];
    return rb.isToday - ra.isToday || rb.score - ra.score;
  });
}

/**
 * Rebalances story order based on fatigue level.
 * ≥0.4: inject ≥1 constructive story at position 2
 * ≥0.6: limit conflict/political to 30%; lead with progress story
 * ≥0.8: override — prioritize innovation/science; suppress outrage-adjacent
 */
export function applyFatigueRebalancing<T extends Rankable>(
  scored: T[],
  fatigue: number,
  interestScores: Record<string, number>,
  now: number,
): T[] {
  const conflict = scored.filter((s) => CONFLICT_CATEGORIES.has(s.category_slug ?? ""));
  const constructive = scored.filter((s) => CONSTRUCTIVE_CATEGORIES.has(s.category_slug ?? ""));
  const neutral = scored.filter(
    (s) => !CONFLICT_CATEGORIES.has(s.category_slug ?? "") && !CONSTRUCTIVE_CATEGORIES.has(s.category_slug ?? ""),
  );

  if (fatigue >= FATIGUE_OVERRIDE_THRESHOLD) {
    // Override: constructive first, then neutral, suppress conflict entirely
    return [...constructive, ...neutral];
  }

  if (fatigue >= FATIGUE_CAP_THRESHOLD) {
    // Hard cap: conflict ≤ 30% of total; lead with constructive if available.
    // conflict/constructive/neutral are a strict partition of `scored` (every
    // story's category matches at most one of the two category sets), so no
    // element ever appears in more than one of the three arrays below — no
    // dedup check needed when concatenating them.
    const maxConflict = Math.floor(scored.length * FATIGUE_CONFLICT_CAP_RATIO);
    const cappedConflict = conflict.slice(0, maxConflict);
    const [lead, ...restConstructive] = constructive;
    const result: T[] = [];
    if (lead) result.push(lead);
    result.push(...neutral, ...restConstructive, ...cappedConflict);
    return result;
  }

  // fatigue 0.4–0.6: inject ≥1 constructive story at position 2 (after featured)
  if (constructive.length > 0 && conflict.length >= 1) {
    const withoutFirst = scored.slice(1);
    const constructiveNotInTop = constructive.find((c) => !scored.slice(0, 2).includes(c));
    if (constructiveNotInTop) {
      const rest = withoutFirst.filter((s) => s.id !== constructiveNotInTop.id);
      return [scored[0], constructiveNotInTop, ...rest];
    }
  }

  return scored;
}

export function scoreStory(
  story: {
    category_slug?: string | null;
    importance_score?: number | null;
    confidence_level?: string | null;
    published_at?: string | null;
    source_count?: number | null;
  },
  interestScores: Record<string, number>,
  now: number,
): number {
  const interest = interestScores[story.category_slug ?? ""] ?? 0.5;
  const importance = story.importance_score ?? 0.5;

  // Novelty: decay over NOVELTY_DECAY_HOURS
  const hoursOld = story.published_at
    ? (now - new Date(story.published_at).getTime()) / 3_600_000
    : NOVELTY_DECAY_HOURS;
  const novelty = Math.max(0, 1 - hoursOld / NOVELTY_DECAY_HOURS);

  // Diversity boost for multi-source stories
  const diversityBoost = Math.min(1, (story.source_count ?? 1) / DIVERSITY_SOURCE_CAP) * WEIGHT_DIVERSITY;

  // Confidence multiplier (§4)
  const confidenceMult = story.confidence_level
    ? (CONFIDENCE_MULTIPLIER[story.confidence_level] ?? DEFAULT_CONFIDENCE_MULTIPLIER)
    : DEFAULT_CONFIDENCE_MULTIPLIER;

  return (
    interest * WEIGHT_INTEREST +
    importance * WEIGHT_IMPORTANCE +
    novelty * WEIGHT_NOVELTY +
    diversityBoost
  ) * confidenceMult;
}
