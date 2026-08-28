// Pure-function tests — no Supabase I/O needed.
// Mock the module so the top-level `supabase` import doesn't trigger
// SecureStore / native initialisation in the test runner.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import {
  normalizeTopics,
  normalizeChannels,
  normalizeTone,
} from "../lib/userPreferences";

// ─── normalizeTopics ──────────────────────────────────────────────────────────

describe("normalizeTopics", () => {
  it("returns empty array for empty input", () => {
    expect(normalizeTopics([])).toEqual([]);
  });

  it("passes valid slugs through unchanged", () => {
    expect(normalizeTopics(["ai", "technology", "finance"])).toEqual([
      "ai",
      "technology",
      "finance",
    ]);
  });

  it("maps 'tech' alias to 'technology'", () => {
    const result = normalizeTopics(["tech"]);
    expect(result).toContain("technology");
    expect(result).not.toContain("tech");
  });

  it("maps 'artificial intelligence' to 'ai'", () => {
    expect(normalizeTopics(["artificial intelligence"])).toEqual(["ai"]);
  });

  it("maps financial aliases (stocks, crypto, market) to 'finance'", () => {
    const result = normalizeTopics(["stocks", "crypto", "market"]);
    expect(result).toEqual(["finance"]);
  });

  it("maps 'startup' to 'startups'", () => {
    expect(normalizeTopics(["startup"])).toContain("startups");
  });

  it("maps 'politic' and 'policy' to 'politics'", () => {
    expect(normalizeTopics(["politic"])).toContain("politics");
    expect(normalizeTopics(["policy"])).toContain("politics");
  });

  it("maps 'sport' to 'sports', 'game' to 'gaming', 'climate' to 'science'", () => {
    expect(normalizeTopics(["sport"])).toContain("sports");
    expect(normalizeTopics(["game"])).toContain("gaming");
    expect(normalizeTopics(["climate"])).toContain("science");
  });

  it("filters out slugs with no alias and not in VALID_TOPICS", () => {
    expect(normalizeTopics(["ai", "fakecategory", "finance"])).toEqual([
      "ai",
      "finance",
    ]);
  });

  it("deduplicates after alias resolution ('tech' + 'technology' → one entry)", () => {
    const result = normalizeTopics(["tech", "technology"]);
    expect(result.filter((t) => t === "technology")).toHaveLength(1);
  });

  it("deduplicates financial aliases ('stocks' + 'crypto' + 'finance' → one entry)", () => {
    const result = normalizeTopics(["stocks", "crypto", "finance"]);
    expect(result.filter((t) => t === "finance")).toHaveLength(1);
  });
});

// ─── normalizeChannels ────────────────────────────────────────────────────────

describe("normalizeChannels", () => {
  it("returns ['push'] as default when given an empty array", () => {
    expect(normalizeChannels([])).toEqual(["push"]);
  });

  it("maps 'app' to 'in_app'", () => {
    const result = normalizeChannels(["app"]);
    expect(result).toContain("in_app");
    expect(result).not.toContain("app");
  });

  it("preserves 'push' unchanged", () => {
    expect(normalizeChannels(["push"])).toContain("push");
  });

  it("preserves 'email' unchanged", () => {
    expect(normalizeChannels(["email"])).toContain("email");
  });

  it("handles multiple channels including alias", () => {
    const result = normalizeChannels(["app", "push", "email"]);
    expect(result).toContain("in_app");
    expect(result).toContain("push");
    expect(result).toContain("email");
    expect(result).not.toContain("app");
  });

  it("deduplicates identical channels", () => {
    const result = normalizeChannels(["push", "push", "email"]);
    expect(result.filter((c) => c === "push")).toHaveLength(1);
  });
});

// ─── normalizeTone ────────────────────────────────────────────────────────────

describe("normalizeTone", () => {
  it("maps onboarding alias 'calm-sage' to 'neutral'", () => {
    expect(normalizeTone("calm-sage")).toBe("neutral");
  });

  it("maps onboarding alias 'curious-scout' to 'casual'", () => {
    expect(normalizeTone("curious-scout")).toBe("casual");
  });

  it("maps onboarding alias 'direct-reporter' to 'professional'", () => {
    expect(normalizeTone("direct-reporter")).toBe("professional");
  });

  it("returns 'neutral' for an empty string (falsy fallback)", () => {
    expect(normalizeTone("")).toBe("neutral");
  });

  it("passes through a known tone that has no alias mapping", () => {
    expect(normalizeTone("casual")).toBe("casual");
    expect(normalizeTone("professional")).toBe("professional");
    expect(normalizeTone("neutral")).toBe("neutral");
  });
});
