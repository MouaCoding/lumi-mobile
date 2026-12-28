import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { orderDigestStories } from '@/features/digest/lib/latestDigests';

/** The stories of one or more digests, in reading order. */
export function useDigestStories(digestIds: string[]) {
  return useQuery({
    queryKey: ['digest_stories', digestIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('digest_stories')
        .select('digest_id,display_order,story:stories(*)')
        .in('digest_id', digestIds)
        .order('display_order');
      if (error) throw error;
      return orderDigestStories(data ?? []);
    },
    enabled: digestIds.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}
