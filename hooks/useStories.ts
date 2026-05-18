import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/lib/query-client";

export function useStories(categorySlugs: string[], limit = 20) {
  return useQuery({
    queryKey: ["stories", categorySlugs, limit],
    queryFn: async () => {
      if (!categorySlugs.length) return [];
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .in("category_slug", categorySlugs as any)
        .not("published_at", "is", null)
        .eq("moderation_status", "approved")
        .order("published_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
    enabled: categorySlugs.length > 0,
    staleTime: 1000 * 60 * 5,
  });
}

export function useStory(id: string | undefined) {
  return useQuery({
    queryKey: ["story", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export function useCitations(storyId: string | undefined) {
  return useQuery({
    queryKey: ["citations", storyId],
    queryFn: async () => {
      if (!storyId) return [];
      const { data, error } = await supabase
        .from("citations")
        .select("*")
        .eq("story_id", storyId)
        .order("citation_order");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!storyId,
  });
}

export function useSummaryBlocks(storyId: string | undefined) {
  return useQuery({
    queryKey: ["summary_blocks", storyId],
    queryFn: async () => {
      if (!storyId) return [];
      const { data, error } = await supabase
        .from("summary_blocks")
        .select("*")
        .eq("story_id", storyId)
        .order("block_order");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!storyId,
  });
}

export function useToggleBookmark(userId: string | null) {
  return useMutation({
    mutationFn: async ({
      storyId,
      bookmarked,
    }: {
      storyId: string;
      bookmarked: boolean;
    }) => {
      if (!userId) throw new Error("Not authenticated");
      if (bookmarked) {
        const { error } = await supabase
          .from("bookmarks")
          .delete()
          .eq("story_id", storyId)
          .eq("user_id", userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("bookmarks")
          .insert({ story_id: storyId, user_id: userId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
    },
  });
}

export function useBookmarks(userId: string | null) {
  return useQuery({
    queryKey: ["bookmarks", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("bookmarks")
        .select("story_id, stories(*)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((b) => b.stories).filter(Boolean);
    },
    enabled: !!userId,
  });
}

export function useAddReaction(userId: string | null) {
  return useMutation({
    mutationFn: async ({
      storyId,
      reactionType,
    }: {
      storyId: string;
      reactionType: string;
    }) => {
      if (!userId) throw new Error("Not authenticated");
      const { error } = await supabase.from("reactions").upsert(
        {
          story_id: storyId,
          user_id: userId,
          reaction_type: reactionType as any,
        },
        { onConflict: "story_id,user_id" }
      );
      if (error) throw error;
    },
  });
}

// §8 gap #6 — global importance override: fetch high-importance stories across all categories
export function useGlobalImportantStories(threshold = 0.85) {
  return useQuery({
    queryKey: ["stories_global_important", threshold],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .not("published_at", "is", null)
        .eq("moderation_status", "approved")
        .gte("importance_score" as any, threshold)
        .order("published_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 1000 * 60 * 10,
  });
}

// §3 gap #1 — story suppression: fetch story IDs the user viewed in the last 48h
export function useRecentlyViewedStoryIds(userId: string | null) {
  return useQuery({
    queryKey: ["recently_viewed", userId],
    queryFn: async (): Promise<Set<string>> => {
      if (!userId) return new Set();
      const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
      try {
        const { data, error } = await supabase
          .from("user_interactions" as any)
          .select("story_id")
          .eq("user_id", userId)
          .eq("interaction_type", "view")
          .gte("created_at", since)
          .not("story_id", "is", null);
        if (error) throw error;
        return new Set((data ?? []).map((r: any) => r.story_id as string).filter(Boolean));
      } catch {
        // RLS may not expose this table to clients; degrade gracefully
        return new Set();
      }
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });
}
