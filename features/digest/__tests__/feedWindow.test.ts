import { feedCutoff, isCurrentDigest } from "../lib/feedWindow";

const NOW = Date.parse("2026-12-28T18:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe("feedCutoff", () => {
  it("keeps two days of news for daily digests", () => {
    expect(feedCutoff("daily", NOW)).toBe(hoursAgo(48));
  });

  it("keeps eight days for weekly ones, so last week's stays until the next is due", () => {
    expect(feedCutoff("weekly", NOW)).toBe(hoursAgo(8 * 24));
  });
});

describe("isCurrentDigest", () => {
  it("drops a daily digest after two days", () => {
    expect(isCurrentDigest({ published_at: hoursAgo(47) }, "daily", NOW)).toBe(true);
    expect(isCurrentDigest({ published_at: hoursAgo(49) }, "daily", NOW)).toBe(false);
  });

  it("keeps a weekly digest for the week", () => {
    expect(isCurrentDigest({ published_at: hoursAgo(6 * 24) }, "weekly", NOW)).toBe(true);
  });

  it("doesn't count one that was never published", () => {
    expect(isCurrentDigest({ published_at: null }, "daily", NOW)).toBe(false);
  });
});
