/** The newest day's digests, one per topic, last published first. */
export function latestDigests<T extends { digest_date: string; published_at?: string | null }>(
  digests: T[],
): T[] {
  const newest = digests.reduce((day, d) => (d.digest_date > day ? d.digest_date : day), "");
  return digests
    .filter((d) => d.digest_date === newest)
    .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
}

interface DigestStoryRow<S> {
  digest_id: string;
  display_order: number;
  story: S | null;
}

/**
 * Stories of one or more digests in reading order. Making a digest again on the
 * same day adds its new stories next to the old ones, so within a digest the
 * newest batch goes first. Digests then take turns, so no topic fills the top.
 */
export function orderDigestStories<S extends { id: string; published_at?: string | null }>(
  rows: DigestStoryRow<S>[],
): S[] {
  const byDigest = new Map<string, { story: S; order: number; batch: string }[]>();
  for (const { digest_id, display_order, story } of rows) {
    if (!story) continue;
    const list = byDigest.get(digest_id) ?? [];
    // Stories made together are published within the same minute.
    list.push({ story, order: display_order, batch: (story.published_at ?? "").slice(0, 16) });
    byDigest.set(digest_id, list);
  }

  const digests = [...byDigest.values()].map((list) =>
    list.sort((a, b) => b.batch.localeCompare(a.batch) || a.order - b.order),
  );
  const ordered = new Map<string, S>();
  for (let i = 0; digests.some((list) => i < list.length); i++) {
    for (const list of digests) {
      const story = list[i]?.story;
      if (story && !ordered.has(story.id)) ordered.set(story.id, story);
    }
  }
  return [...ordered.values()];
}
