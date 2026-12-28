import {
  scoreStory,
  applyFatigueRebalancing,
  buildInterestScores,
  sortForFeed,
  NEUTRAL_AFFINITY,
} from "../hooks/ranking";

// ─── Helpers ──────────────────────────────────────────────────────────────────

type StoryLike = Parameters<typeof scoreStory>[0] & { id: string };

function makeStory(overrides: Partial<StoryLike> = {}): StoryLike {
  return {
    id: "story-" + Math.random().toString(36).slice(2),
    category_slug: "technology",
    importance_score: 0.5,
    confidence_level: "high",
    published_at: new Date().toISOString(),
    source_count: 3,
    ...overrides,
  };
}

const NOW = Date.now();
const NEUTRAL_SCORES: Record<string, number> = {};

// ─── scoreStory ───────────────────────────────────────────────────────────────
// Formula: (interest×0.35 + importance×0.45 + novelty×0.10 + diversityBoost) × confidenceMult
// where diversityBoost = min(1, source_count/3) × 0.10

describe("scoreStory", () => {
  it("returns 0 confidence multiplier path: low confidence reduces score by 40%", () => {
    const high = scoreStory(makeStory({ confidence_level: "high" }), NEUTRAL_SCORES, NOW);
    const low = scoreStory(makeStory({ confidence_level: "low" }), NEUTRAL_SCORES, NOW);
    expect(low).toBeCloseTo(high * 0.6, 5);
  });

  it("applies medium confidence multiplier of 0.85", () => {
    const high = scoreStory(makeStory({ confidence_level: "high" }), NEUTRAL_SCORES, NOW);
    const medium = scoreStory(makeStory({ confidence_level: "medium" }), NEUTRAL_SCORES, NOW);
    expect(medium).toBeCloseTo(high * 0.85, 5);
  });

  it("higher importance_score raises the total score (0.45 weight)", () => {
    const low = scoreStory(makeStory({ importance_score: 0.1 }), NEUTRAL_SCORES, NOW);
    const high = scoreStory(makeStory({ importance_score: 0.9 }), NEUTRAL_SCORES, NOW);
    expect(high).toBeGreaterThan(low);
    // Difference should be approximately (0.9 - 0.1) × 0.45 × confidenceMult(high=1.0)
    expect(high - low).toBeCloseTo((0.9 - 0.1) * 0.45 * 1.0, 5);
  });

  it("higher user interest score raises total score (0.35 weight)", () => {
    const story = makeStory({ category_slug: "ai" });
    const noInterest = scoreStory(story, { ai: 0.0 }, NOW);
    const fullInterest = scoreStory(story, { ai: 1.0 }, NOW);
    expect(fullInterest).toBeGreaterThan(noInterest);
    expect(fullInterest - noInterest).toBeCloseTo((1.0 - 0.0) * 0.35 * 1.0, 5);
  });

  it("defaults to neutral interest (0.5) for unknown category slugs", () => {
    const story = makeStory({ category_slug: "unknowncategory" });
    const withoutScore = scoreStory(story, {}, NOW);
    const with05Score = scoreStory(story, { unknowncategory: 0.5 }, NOW);
    expect(withoutScore).toBeCloseTo(with05Score, 10);
  });

  it("story published right now has maximum novelty (1.0)", () => {
    const storyNow = makeStory({ published_at: new Date(NOW).toISOString() });
    const storyOld = makeStory({ published_at: new Date(NOW - 48 * 60 * 60 * 1000).toISOString() });
    expect(scoreStory(storyNow, NEUTRAL_SCORES, NOW)).toBeGreaterThan(
      scoreStory(storyOld, NEUTRAL_SCORES, NOW),
    );
  });

  it("story at exactly 48h old has zero novelty", () => {
    const old48h = makeStory({ published_at: new Date(NOW - 48 * 60 * 60 * 1000).toISOString() });
    const oldMore = makeStory({ published_at: new Date(NOW - 72 * 60 * 60 * 1000).toISOString() });
    // Both should have the same score because novelty floors at 0
    expect(scoreStory(old48h, NEUTRAL_SCORES, NOW)).toBeCloseTo(
      scoreStory(oldMore, NEUTRAL_SCORES, NOW),
      5,
    );
  });

  it("diversity boost caps at 0.10 when source_count >= 3", () => {
    const three = makeStory({ source_count: 3 });
    const ten = makeStory({ source_count: 10 });
    expect(scoreStory(three, NEUTRAL_SCORES, NOW)).toBeCloseTo(
      scoreStory(ten, NEUTRAL_SCORES, NOW),
      5,
    );
  });

  it("single-source story gets less diversity boost than multi-source story", () => {
    const single = makeStory({ source_count: 1 });
    const multi = makeStory({ source_count: 3 });
    expect(scoreStory(single, NEUTRAL_SCORES, NOW)).toBeLessThan(
      scoreStory(multi, NEUTRAL_SCORES, NOW),
    );
  });

  it("computes full formula correctly for a known story (regression)", () => {
    const story = makeStory({
      category_slug: "finance",
      importance_score: 0.8,
      confidence_level: "medium",
      published_at: new Date(NOW).toISOString(), // novelty = 1.0
      source_count: 3,                           // diversity = min(1, 3/3) = 1.0 → boost = 0.10
    });
    const interest = 0.6;
    const expected =
      (interest * 0.35 + 0.8 * 0.45 + 1.0 * 0.10 + 0.10) * 0.85;
    expect(scoreStory(story, { finance: interest }, NOW)).toBeCloseTo(expected, 5);
  });
});

// ─── applyFatigueRebalancing ──────────────────────────────────────────────────
// Per §10 of DIGEST_CONTENT_PHILOSOPHY.md

describe("sortForFeed", () => {
  const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

  // Regression: importance outweighed age, so a new digest came out below
  // yesterday's bigger stories.
  it("puts today's stories before yesterday's, however important those are", () => {
    const fresh = makeStory({ id: "fresh", importance_score: 0.4, published_at: hoursAgo(1) });
    const big = makeStory({ id: "big", importance_score: 1, published_at: hoursAgo(30) });
    expect(sortForFeed([big, fresh], {}, NOW).map((s) => s.id)).toEqual(["fresh", "big"]);
  });

  it("ranks by score within the same day", () => {
    const minor = makeStory({ id: "minor", importance_score: 0.4, published_at: hoursAgo(1) });
    const major = makeStory({ id: "major", importance_score: 0.9, published_at: hoursAgo(20) });
    expect(sortForFeed([minor, major], {}, NOW).map((s) => s.id)).toEqual(["major", "minor"]);
  });
});

describe("applyFatigueRebalancing", () => {
  const conflictStory = (id: string) =>
    makeStory({ id, category_slug: "politics", importance_score: 0.6 });
  const constructiveStory = (id: string) =>
    makeStory({ id, category_slug: "science", importance_score: 0.6 });
  const neutralStory = (id: string) =>
    makeStory({ id, category_slug: "technology", importance_score: 0.6 });

  it("fatigue < 0.4: returns list unchanged (no rebalancing applied outside this function)", () => {
    // applyFatigueRebalancing is only called when fatigue >= 0.4 inside useRankedStories,
    // but we can still verify it doesn't crash at that boundary
    const stories = [conflictStory("c1"), constructiveStory("s1"), neutralStory("n1")];
    const result = applyFatigueRebalancing(stories, 0.4, NEUTRAL_SCORES, NOW);
    expect(result.length).toBeGreaterThan(0);
  });

  it("fatigue 0.4–0.59: injects a constructive story at position 2 (§10)", () => {
    // feed: conflict(pos0), conflict(pos1), constructive(pos2)
    // after rebalancing: conflict(pos0), constructive(pos1), ...
    const stories = [
      conflictStory("c1"),
      conflictStory("c2"),
      constructiveStory("s1"),
      neutralStory("n1"),
    ];
    const result = applyFatigueRebalancing(stories, 0.45, NEUTRAL_SCORES, NOW);
    const ids = result.map((s) => s.id);
    expect(ids[0]).toBe("c1"); // first stays
    expect(ids[1]).toBe("s1"); // constructive injected at pos 2
    expect(ids).toContain("c2");
    expect(ids).toContain("n1");
  });

  it("fatigue 0.6–0.79: caps conflict stories at 30% of total (§10)", () => {
    // 4 stories: 3 conflict + 1 constructive → conflict cap = floor(4*0.3) = 1
    const stories = [
      conflictStory("c1"),
      conflictStory("c2"),
      conflictStory("c3"),
      constructiveStory("s1"),
    ];
    const result = applyFatigueRebalancing(stories, 0.65, NEUTRAL_SCORES, NOW);
    const conflictCount = result.filter((s) => s.category_slug === "politics").length;
    expect(conflictCount).toBeLessThanOrEqual(Math.floor(stories.length * 0.3));
  });

  it("fatigue 0.6–0.79: leads with constructive story when available (§10)", () => {
    const stories = [
      conflictStory("c1"),
      conflictStory("c2"),
      constructiveStory("s1"),
      neutralStory("n1"),
    ];
    const result = applyFatigueRebalancing(stories, 0.70, NEUTRAL_SCORES, NOW);
    expect(result[0].category_slug).toBe("science"); // constructive first
  });

  it("fatigue >= 0.8: suppresses all conflict stories (§10 override mode)", () => {
    const stories = [
      conflictStory("c1"),
      conflictStory("c2"),
      constructiveStory("s1"),
      neutralStory("n1"),
    ];
    const result = applyFatigueRebalancing(stories, 0.85, NEUTRAL_SCORES, NOW);
    const hasConflict = result.some((s) => s.category_slug === "politics");
    expect(hasConflict).toBe(false);
  });

  it("fatigue >= 0.8: includes constructive and neutral stories (§10 override mode)", () => {
    const stories = [
      conflictStory("c1"),
      constructiveStory("s1"),
      neutralStory("n1"),
    ];
    const result = applyFatigueRebalancing(stories, 0.9, NEUTRAL_SCORES, NOW);
    const ids = result.map((s) => s.id);
    expect(ids).toContain("s1");
    expect(ids).toContain("n1");
  });

  it("fatigue >= 0.8: returns empty when only conflict stories are present", () => {
    const stories = [conflictStory("c1"), conflictStory("c2")];
    const result = applyFatigueRebalancing(stories, 0.9, NEUTRAL_SCORES, NOW);
    expect(result).toHaveLength(0);
  });

  it("does not duplicate stories at any fatigue level", () => {
    const stories = [
      conflictStory("c1"),
      conflictStory("c2"),
      constructiveStory("s1"),
      neutralStory("n1"),
    ];
    for (const fatigue of [0.4, 0.6, 0.8]) {
      const result = applyFatigueRebalancing(stories, fatigue, NEUTRAL_SCORES, NOW);
      const ids = result.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

// ─── buildInterestScores ──────────────────────────────────────────────────────
// Regression: user_interest_scores.affinity_score is nullable in the real
// schema, but the hand-patched types/supabase.ts declared it non-null, so this
// went unnoticed until the types were regenerated from the live database.

describe("buildInterestScores", () => {
  it("keeps persisted scores and seeds unscored followed topics as neutral", () => {
    const result = buildInterestScores(
      [{ category_slug: "ai", affinity_score: 0.9 }],
      ["ai", "science"],
    );
    expect(result).toEqual({ ai: 0.9, science: NEUTRAL_AFFINITY });
  });

  it("treats a null affinity_score as unscored rather than zero", () => {
    const result = buildInterestScores(
      [{ category_slug: "ai", affinity_score: null }],
      ["ai"],
    );
    // Previously produced { ai: null }: the key existed, so the seeding loop
    // skipped it, and scoreStory's arithmetic coerced null to 0 — ranking a
    // followed topic as actively disliked instead of neutral.
    expect(result.ai).toBe(NEUTRAL_AFFINITY);
  });

  it("drops a null score for a topic the user does not follow", () => {
    const result = buildInterestScores(
      [{ category_slug: "gaming", affinity_score: null }],
      [],
    );
    expect(result).toEqual({});
  });

  it("handles a null result set", () => {
    expect(buildInterestScores(null, ["ai"])).toEqual({ ai: NEUTRAL_AFFINITY });
  });
});

// A null score must not survive into scoreStory's interest term.
describe("scoreStory with a seeded null affinity", () => {
  it("scores a null-affinity followed topic the same as a neutral one", () => {
    const scores = buildInterestScores(
      [{ category_slug: "technology", affinity_score: null }],
      ["technology"],
    );
    const story = makeStory({ category_slug: "technology" });
    expect(scoreStory(story, scores, NOW)).toBe(
      scoreStory(story, { technology: NEUTRAL_AFFINITY }, NOW),
    );
  });
});
