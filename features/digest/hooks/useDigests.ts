import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/lib/store';
import { buildKeysetOrFilter, nextKeysetCursor, type KeysetCursor } from '@/lib/keysetPage';
import type { CategorySlug } from '@/constants/categories';
import type { Database } from '@/types/supabase';

type DigestType = Database['public']['Enums']['digest_type'];

// Columns the feed's "Today's Signal" section + archive list actually use.
// Top of feed needs: top_summary, emerging_signals, cross_topic_insights, actionable_takeaways.
// Bites mode (RFC-013) needs: hook_text, fun_fact, fun_fact_source_url — omitting
// these silently blanks DigestHook/MorselFooter (they render null with no data).
// Archive row needs: id, digest_date, digest_type, category_slug, title, top_summary.
const DIGEST_LIST_COLUMNS =
  'id,digest_date,digest_type,category_slug,title,top_summary,published_at,emerging_signals,cross_topic_insights,actionable_takeaways,hook_text,fun_fact,fun_fact_source_url';

// Lighter projection for the archive list — skips the structured intelligence
// blobs, which can be large (emerging_signals is jsonb arrays of objects).
const DIGEST_ARCHIVE_COLUMNS =
  'id,digest_date,digest_type,category_slug,title,top_summary,published_at';

/**
 * A row as returned by the archive projection above. Derived from the generated
 * table type rather than hand-written, so narrowing DIGEST_ARCHIVE_COLUMNS is a
 * compile error at the consumer instead of an `undefined` at runtime.
 */
export type DigestArchiveRow = Pick<
  Database['public']['Tables']['digests']['Row'],
  'id' | 'digest_date' | 'digest_type' | 'category_slug' | 'title' | 'top_summary' | 'published_at'
>;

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

export function useDigests(topics: CategorySlug[], digestType: DigestType = 'daily') {
  const isPremium = useAppStore((s) => s.isPremium);

  return useQuery({
    queryKey: ['digests', topics, digestType, isPremium ? 'premium' : 'free'],
    queryFn: async () => {
      if (!topics.length) return [];
      const { data, error } = await supabase
        .from('digests')
        .select(DIGEST_LIST_COLUMNS)
        .in('category_slug', topics)
        .eq('digest_type', digestType)
        .not('published_at', 'is', null)
        .gte('digest_date', archiveCutoffDate(isPremium))
        .order('digest_date', { ascending: false })
        .order('published_at', { ascending: false })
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
        .eq('id', digestId)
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

const DIGESTS_PAGE_SIZE = 10;

async function fetchDigestsPage(topics: CategorySlug[], cursor: KeysetCursor | null, cutoff: string) {
  let query = supabase
    .from('digests')
    .select(DIGEST_ARCHIVE_COLUMNS)
    .in('category_slug', topics)
    .not('published_at', 'is', null)
    .gte('digest_date', cutoff)
    .order('digest_date', { ascending: false })
    .order('id', { ascending: false })
    .limit(DIGESTS_PAGE_SIZE);

  if (cursor) {
    query = query.or(buildKeysetOrFilter('digest_date', 'id', cursor));
  }

  const { data, error } = await query;
  if (error) throw error;

  const items = data ?? [];
  const nextCursor = nextKeysetCursor(items, DIGESTS_PAGE_SIZE, 'digest_date', 'id');

  return { items, nextCursor };
}

export function useDigestsInfinite(topics: CategorySlug[]) {
  const isPremium = useAppStore((s) => s.isPremium);
  const cutoff = archiveCutoffDate(isPremium);

  return useInfiniteQuery({
    queryKey: ['digests', 'infinite', topics, isPremium ? 'premium' : 'free'],
    queryFn: ({ pageParam }) => fetchDigestsPage(topics, pageParam as KeysetCursor | null, cutoff),
    initialPageParam: null as KeysetCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: topics.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}
