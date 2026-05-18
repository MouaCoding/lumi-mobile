import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useDigests(topics: string[], digestType: 'daily' | 'weekly' = 'daily') {
  return useQuery({
    queryKey: ['digests', topics, digestType],
    queryFn: async () => {
      if (!topics.length) return [];
      const { data, error } = await supabase
        .from('digests')
        .select('*')
        .in('category_slug', topics as any)
        .eq('digest_type', digestType as any)
        .not('published_at', 'is', null)
        .order('digest_date', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
    enabled: topics.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}
