import { useQuery, useMutation, useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/lib/query-client";

// Columns required to render a story list item (StoryCard / EmergingSignalCard).
// Excludes heavy detail-only fields: bullet_summary, why_it_matters, image_url,
// slug, updated_at, moderation_status, is_sensitive.
const STORY_LIST_COLUMNS =
  "id,title,summary,category_slug,published_at,read_time_minutes,confidence_level,story_type,importance_score,source_count,trend_context";

export function useStories(categorySlugs: string[], limit = 20) {
  return useQuery({
    queryKey: ["stories", categorySlugs, limit],
    queryFn: async () => {
      if (!categorySlugs.length) return [];
      const { data, error } = await supabase
        .from("stories")
        .select(STORY_LIST_COLUMNS)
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
      // Defense-in-depth: scope to user-visible stories explicitly rather than
      // relying solely on RLS. Mirrors the list-query invariant (approved AND
      // published) so a direct /story/[id] deep link can't surface a
      // pre-moderation or unpublished row if an RLS policy ever regresses.
      const { data, error } = await supabase
        .from("stories")
        .select("*")
        .eq("id", id)
        .eq("moderation_status", "approved")
        .not("published_at", "is", null)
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
        .select(`story_id, stories(${STORY_LIST_COLUMNS})`)
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((b) => b.stories).filter(Boolean);
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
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

// ─── Paginated variants ───────────────────────────────────────────────────────

type StoryCursor = { published_at: string; id: string } | null;
const STORIES_PAGE_SIZE = 15;

async function fetchStoriesPage(categorySlugs: string[], cursor: StoryCursor) {
  let query = supabase
    .from("stories")
    .select(STORY_LIST_COLUMNS)
    .in("category_slug", categorySlugs as any)
    .not("published_at", "is", null)
    .eq("moderation_status", "approved")
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(STORIES_PAGE_SIZE);

  if (cursor) {
    query = query.or(
      `published_at.lt.${cursor.published_at},and(published_at.eq.${cursor.published_at},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const items = data ?? [];
  const nextCursor: StoryCursor =
    items.length === STORIES_PAGE_SIZE
      ? { published_at: items[items.length - 1].published_at!, id: items[items.length - 1].id }
      : null;

  return { items, nextCursor };
}

export function useStoriesInfinite(categorySlugs: string[]) {
  return useInfiniteQuery({
    queryKey: ["stories", "infinite", categorySlugs],
    queryFn: ({ pageParam }) => fetchStoriesPage(categorySlugs, pageParam as StoryCursor),
    initialPageParam: null as StoryCursor,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: categorySlugs.length > 0,
    staleTime: 1000 * 60 * 5,
    // Avoid blank-state flicker when the user toggles category pills.
    placeholderData: keepPreviousData,
  });
}

type BookmarkCursor = { created_at: string; story_id: string } | null;
const BOOKMARKS_PAGE_SIZE = 20;

async function fetchBookmarksPage(userId: string, cursor: BookmarkCursor) {
  let query = supabase
    .from("bookmarks")
    .select(`created_at, story_id, stories(${STORY_LIST_COLUMNS})`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("story_id", { ascending: false })
    .limit(BOOKMARKS_PAGE_SIZE);

  if (cursor) {
    query = query.or(
      `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},story_id.lt.${cursor.story_id})`
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const items = (data ?? []).map((b: any) => b.stories).filter(Boolean);
  const raw = data ?? [];
  const nextCursor: BookmarkCursor =
    raw.length === BOOKMARKS_PAGE_SIZE
      ? { created_at: raw[raw.length - 1].created_at, story_id: raw[raw.length - 1].story_id }
      : null;

  return { items, nextCursor };
}

export function useBookmarksInfinite(userId: string | null) {
  return useInfiniteQuery({
    queryKey: ["bookmarks", "infinite", userId],
    queryFn: ({ pageParam }) => fetchBookmarksPage(userId!, pageParam as BookmarkCursor),
    initialPageParam: null as BookmarkCursor,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: !!userId,
  });
}

// ─── Global importance override ───────────────────────────────────────────────
// §8 gap #6 — global importance override: fetch high-importance stories across all categories
export function useGlobalImportantStories(threshold = 0.85) {
  return useQuery({
    queryKey: ["stories_global_important", threshold],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stories")
        .select(STORY_LIST_COLUMNS)
        .not("published_at", "is", null)
        .eq("moderation_status", "approved")
        .gte("importance_score" as any, threshold)
        .order("published_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
    // Global importance changes slowly — keep a 15-min stale window on the
    // feed's secondary query so it doesn't compete with the main paginator.
    staleTime: 1000 * 60 * 15,
    gcTime: 1000 * 60 * 30,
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
