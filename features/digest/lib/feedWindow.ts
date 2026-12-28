import type { Database } from "@/types/supabase";

type DigestType = Database["public"]["Enums"]["digest_type"];

const DAY_MS = 24 * 3_600_000;

/**
 * How long news stays in the feed. Digests are shared by everyone who follows a
 * topic and are never deleted, so without a limit a new account opens on old
 * news. Past digests are in the Archive. Weekly ones get a day extra, so last
 * week's is still there while the next is being made.
 */
const WINDOW_MS: Record<DigestType, number> = { daily: 2 * DAY_MS, weekly: 8 * DAY_MS };

/** The oldest publication time the feed still shows. */
export function feedCutoff(digestType: DigestType, now = Date.now()): string {
  return new Date(now - WINDOW_MS[digestType]).toISOString();
}

export function isCurrentDigest(
  digest: { published_at?: string | null },
  digestType: DigestType,
  now = Date.now(),
): boolean {
  return !!digest.published_at && Date.parse(digest.published_at) >= now - WINDOW_MS[digestType];
}
