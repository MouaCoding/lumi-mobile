import { queryClient } from "@/lib/query-client";

/** Everything the feed shows that a new digest can change. */
const FEED_KEYS = ["stories", "digests", "digest", "digest_stories", "stories_global_important"];

/** Reloads the feed. Resolves once what's on screen is up to date. */
export async function refreshFeed(): Promise<void> {
  await Promise.all(FEED_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
