import { latestDigests, orderDigestStories } from "../lib/latestDigests";

describe("latestDigests", () => {
  it("keeps every topic's digest from the newest day, last published first", () => {
    const digests = [
      { id: "ai", digest_date: "2026-12-27", published_at: "2026-12-27T08:00:00Z" },
      { id: "science", digest_date: "2026-12-27", published_at: "2026-12-27T09:30:00Z" },
      { id: "yesterday", digest_date: "2026-12-26", published_at: "2026-12-26T23:00:00Z" },
    ];
    expect(latestDigests(digests).map((d) => d.id)).toEqual(["science", "ai"]);
    expect(latestDigests([])).toEqual([]);
  });
});

describe("orderDigestStories", () => {
  const row = (digest_id: string, display_order: number, id: string, published_at: string) => ({
    digest_id, display_order, story: { id, published_at },
  });

  it("puts stories from the latest run before the ones it replaced", () => {
    // Real timestamps: both runs landed on the same digest on 2026-08-03.
    const rows = [
      row("d", 0, "old-1", "2026-08-03T04:18:26.658Z"),
      row("d", 0, "new-1", "2026-08-03T04:46:26.511Z"),
      row("d", 1, "old-2", "2026-08-03T04:18:26.660Z"),
      row("d", 1, "new-2", "2026-08-03T04:46:26.509Z"),
    ];
    expect(orderDigestStories(rows).map((s) => s.id)).toEqual(["new-1", "new-2", "old-1", "old-2"]);
  });

  it("lets topics take turns, and skips repeats and unpublished stories", () => {
    const at = "2026-12-27T08:00:00Z";
    const rows = [
      row("ai", 0, "a0", at), row("ai", 1, "a1", at), row("ai", 2, "a2", at),
      row("tech", 0, "t0", at), row("tech", 1, "a1", at),
      { digest_id: "tech", display_order: 2, story: null },
    ];
    expect(orderDigestStories(rows).map((s) => s.id)).toEqual(["a0", "t0", "a1", "a2"]);
  });
});
