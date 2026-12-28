import { biteIntro, isBiteDone, pickLumiBite } from "../lib/lumiBite";
import { TONES } from "@/constants/tones";

const story = (id: string, category_slug: string | null, published_at?: string) => ({
  id, category_slug, published_at,
});

describe("pickLumiBite", () => {
  it("takes the highest-ranked story from a topic the user follows", () => {
    // Major news from other topics is mixed into the ranking; it isn't a personal pick.
    const ranked = [story("global", "politics"), story("top", "ai"), story("next", "ai")];
    expect(pickLumiBite(ranked, ["ai", "science"])?.id).toBe("top");
  });

  it("prefers the latest digest over a higher-ranked older story", () => {
    const ranked = [
      story("old", "ai", "2026-08-10T00:49:00Z"),
      story("ai-now", "ai", "2026-12-27T08:03:00Z"),
      story("science-now", "science", "2026-12-27T08:07:00Z"), // same run, finished later
    ];
    expect(pickLumiBite(ranked, ["ai", "science"])?.id).toBe("ai-now");
  });

  it("has nothing to bring when no story matches", () => {
    expect(pickLumiBite([], ["ai"])).toBeNull();
    expect(pickLumiBite([story("a", "sports"), story("b", null)], ["ai"])).toBeNull();
  });
});

describe("biteIntro", () => {
  it("has its own line for every tone the user can pick", () => {
    const lines = TONES.map((t) => biteIntro(t.key, "ai"));
    expect(new Set(lines).size).toBe(TONES.length);
    lines.forEach((line) => expect(line).toContain("AI"));
  });

  it("falls back to the neutral line for an unknown tone", () => {
    expect(biteIntro("something-old", "ai")).toBe(biteIntro("neutral", "ai"));
  });
});

describe("isBiteDone", () => {
  const morning = new Date(2026, 11, 27, 8);
  const seen = { published_at: "2026-12-27T07:00:00Z" };
  const done = { userId: "u1", day: "2026-12-27", ...seen };

  it("lasts until the end of the day, for that user only", () => {
    expect(isBiteDone(done, "u1", seen, morning)).toBe(true);
    expect(isBiteDone(done, "u2", seen, morning)).toBe(false);
    expect(isBiteDone(done, "u1", seen, new Date(2026, 11, 28, 0, 5))).toBe(false);
    expect(isBiteDone(null, "u1", seen, morning)).toBe(false);
  });

  it("ends early when a newer digest comes in", () => {
    expect(isBiteDone(done, "u1", { published_at: "2026-12-27T07:04:00Z" }, morning)).toBe(true);
    expect(isBiteDone(done, "u1", { published_at: "2026-12-27T12:00:00Z" }, morning)).toBe(false);
  });
});
