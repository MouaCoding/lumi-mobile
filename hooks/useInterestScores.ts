import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";

/** Fetches persisted affinity scores and syncs them into Zustand. */
export function useInterestScores() {
  const { userId, interestScores, setInterestScores, preferences } = useAppStore();

  const query = useQuery({
    queryKey: ["interest_scores", userId],
    queryFn: async (): Promise<Record<string, number>> => {
      if (!userId) return {};
      const { data, error } = await supabase
        .from("user_interest_scores" as any)
        .select("category_slug, affinity_score")
        .eq("user_id", userId);
      if (error) throw error;

      // Seed topics that have no DB score yet with a neutral 0.5 baseline
      const fromDb = Object.fromEntries(
        ((data as any[]) ?? []).map((r: any) => [r.category_slug, Number(r.affinity_score)]),
      );
      const seeded = { ...fromDb };
      for (const slug of preferences.topics) {
        if (!(slug in seeded)) seeded[slug] = 0.5;
      }
      return seeded;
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

  return { interestScores, isLoading: query.isLoading, refetch: query.refetch };
}

// Negative sentiment/conflict category hints for fatigue detection (§10)
const CONFLICT_CATEGORIES = new Set([
  "politics", "geopolitics", "public_safety", "crime", "conflict",
]);

// Constructive story categories for fatigue rebalancing (§10)
const CONSTRUCTIVE_CATEGORIES = new Set([
  "science", "technology", "health", "innovation", "environment", "culture",
]);

export interface RankedStoriesOptions<T> {
  /** Story IDs the user has already viewed — filtered from the ranked list */
  seenIds?: Set<string>;
  /** High-importance stories from all categories to inject if not already present */
  globalStories?: T[];
  /** Current fatigue level 0–1 from Zustand store */
  fatigueLevel?: number;
}

/**
 * Applies interest scores + importance to rank stories.
 * Also handles:
 *   - Deduplication of already-seen stories (§3 gap #1)
 *   - Global importance override injection (§8 gap #6)
 *   - Fatigue-based content rebalancing (§10)
 *
 * FinalScore = UserInterest(0.35) + Importance(0.45) + Novelty(0.10) + DiversityBoost(0.10)
 *            × ConfidenceMultiplier
 */
export function useRankedStories<T extends {
  id: string;
  category_slug?: string | null;
  importance_score?: number | null;
  confidence_level?: string | null;
  published_at?: string | null;
  source_count?: number | null;
}>(stories: T[] | undefined, opts: RankedStoriesOptions<T> = {}): T[] {
  const { interestScores, fatigueLevel: storeFatigue } = useAppStore();
  const { seenIds, globalStories, fatigueLevel } = opts;
  const activeFatigue = fatigueLevel ?? storeFatigue;

  if (!stories?.length && !globalStories?.length) return [];

  const now = Date.now();

  // 1. Filter out stories the user has already seen
  let pool = (stories ?? []).filter((s) => !seenIds?.has(s.id));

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

  // 3. Sort by weighted score
  const scored = [...pool].sort(
    (a, b) => scoreStory(b, interestScores, now) - scoreStory(a, interestScores, now),
  );

  // 4. Fatigue-based content rebalancing (§10)
  if (activeFatigue >= 0.4) {
    return applyFatigueRebalancing(scored, activeFatigue, interestScores, now);
  }

  return scored;
}

/**
 * Rebalances story order based on fatigue level.
 * ≥0.4: inject ≥1 constructive story at position 2
 * ≥0.6: limit conflict/political to 30%; lead with progress story
 * ≥0.8: override — prioritize innovation/science; suppress outrage-adjacent
 */
export function applyFatigueRebalancing<T extends {
  id: string;
  category_slug?: string | null;
  importance_score?: number | null;
  confidence_level?: string | null;
  published_at?: string | null;
  source_count?: number | null;
}>(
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

  if (fatigue >= 0.8) {
    // Override: constructive first, then neutral, suppress conflict entirely
    return [...constructive, ...neutral];
  }

  if (fatigue >= 0.6) {
    // Hard cap: conflict ≤ 30% of total; lead with constructive if available
    const maxConflict = Math.floor(scored.length * 0.3);
    const cappedConflict = conflict.slice(0, maxConflict);
    const result: T[] = [];
    if (constructive.length > 0) result.push(constructive[0]);
    for (const s of [...neutral, ...constructive.slice(1), ...cappedConflict]) {
      if (!result.includes(s)) result.push(s);
    }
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

  // Novelty: decay over 48h
  const hoursOld = story.published_at
    ? (now - new Date(story.published_at).getTime()) / 3_600_000
    : 48;
  const novelty = Math.max(0, 1 - hoursOld / 48);

  // Diversity boost for multi-source stories
  const diversityBoost = Math.min(1, (story.source_count ?? 1) / 3) * 0.1;

  // Confidence multiplier (§4)
  const confidenceMult =
    story.confidence_level === "high" ? 1.0
    : story.confidence_level === "medium" ? 0.85
    : 0.6;

  return (
    interest * 0.35 +
    importance * 0.45 +
    novelty * 0.10 +
    diversityBoost
  ) * confidenceMult;
}
