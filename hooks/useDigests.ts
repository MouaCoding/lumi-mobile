import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/lib/store';

// Columns the feed's "Today's Signal" section + archive list actually use.
// Top of feed needs: top_summary, emerging_signals, cross_topic_insights, actionable_takeaways.
// Archive row needs: id, digest_date, digest_type, category_slug, title, top_summary.
const DIGEST_LIST_COLUMNS =
  'id,digest_date,digest_type,category_slug,title,top_summary,published_at,emerging_signals,cross_topic_insights,actionable_takeaways';

// Lighter projection for the archive list — skips the structured intelligence
// blobs, which can be large (emerging_signals is jsonb arrays of objects).
const DIGEST_ARCHIVE_COLUMNS =
  'id,digest_date,digest_type,category_slug,title,top_summary,published_at';

// Archive depth caps from PRD §10.7. Premium also has an upper bound — the
// "90+" in the PRD is bounded here at 365 to keep queries fast; raise when
// long-tail history becomes a paid value-prop.
const FREE_ARCHIVE_DAYS = 30;
const PREMIUM_ARCHIVE_DAYS = 365;

function archiveCutoffDate(isPremium: boolean): string {
  const days = isPremium ? PREMIUM_ARCHIVE_DAYS : FREE_ARCHIVE_DAYS;
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  return cutoff.toISOString().slice(0, 10); // YYYY-MM-DD — digest_date is a date column
}

export function useDigests(topics: string[], digestType: 'daily' | 'weekly' = 'daily') {
  const isPremium = useAppStore((s) => s.isPremium);

  return useQuery({
    queryKey: ['digests', topics, digestType, isPremium ? 'premium' : 'free'],
    queryFn: async () => {
      if (!topics.length) return [];
      const { data, error } = await supabase
        .from('digests')
        .select(DIGEST_LIST_COLUMNS)
        .in('category_slug', topics as any)
        .eq('digest_type', digestType as any)
        .not('published_at', 'is', null)
        .gte('digest_date', archiveCutoffDate(isPremium))
        .order('digest_date', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: topics.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}

// Single digest by id — for the digest detail screen (app/digest/[id].tsx),
// reached from the Archive and from digest deep-link notifications.
export function useDigest(digestId: string | undefined) {
  return useQuery({
    queryKey: ['digest', digestId],
    queryFn: async () => {
      if (!digestId) return null;
      const { data, error } = await supabase
        .from('digests')
        .select(DIGEST_LIST_COLUMNS)
        .eq('id', digestId as any)
        .not('published_at', 'is', null)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!digestId,
    staleTime: 1000 * 60 * 5,
  });
}

// ─── Paginated variant ────────────────────────────────────────────────────────

type DigestCursor = { digest_date: string; id: string } | null;
const DIGESTS_PAGE_SIZE = 10;

async function fetchDigestsPage(topics: string[], cursor: DigestCursor, cutoff: string) {
  let query = supabase
    .from('digests')
    .select(DIGEST_ARCHIVE_COLUMNS)
    .in('category_slug', topics as any)
    .not('published_at', 'is', null)
    .gte('digest_date', cutoff)
    .order('digest_date', { ascending: false })
    .order('id', { ascending: false })
    .limit(DIGESTS_PAGE_SIZE);

  if (cursor) {
    query = query.or(
      `digest_date.lt.${cursor.digest_date},and(digest_date.eq.${cursor.digest_date},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const items = data ?? [];
  const nextCursor: DigestCursor =
    items.length === DIGESTS_PAGE_SIZE
      ? { digest_date: (items[items.length - 1] as any).digest_date, id: items[items.length - 1].id }
      : null;

  return { items, nextCursor };
}

export function useDigestsInfinite(topics: string[]) {
  const isPremium = useAppStore((s) => s.isPremium);
  const cutoff = archiveCutoffDate(isPremium);

  return useInfiniteQuery({
    queryKey: ['digests', 'infinite', topics, isPremium ? 'premium' : 'free'],
    queryFn: ({ pageParam }) => fetchDigestsPage(topics, pageParam as DigestCursor, cutoff),
    initialPageParam: null as DigestCursor,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: topics.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}
