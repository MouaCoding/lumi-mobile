import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useDigestStories(digestId: string | undefined) {
  return useQuery({
    queryKey: ['digest_stories', digestId],
    queryFn: async () => {
      if (!digestId) return [];
      const { data, error } = await supabase
        .from('digest_stories')
        .select('story:stories(*)')
        .eq('digest_id', digestId)
        .order('display_order');
      if (error) throw error;
      return (data ?? []).map((ds: any) => ds.story).filter(Boolean);
    },
    enabled: !!digestId,
    staleTime: 1000 * 60 * 5,
  });
}
