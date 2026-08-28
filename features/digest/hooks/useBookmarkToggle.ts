import { useAppStore } from "@/lib/store";
import { useToggleBookmark } from "@/features/digest/hooks/useStoriesInfinite";

/**
 * Whether a single story is bookmarked. Subscribes with a per-id selector
 * (returns a boolean) rather than reading the whole `bookmarks` array —
 * Zustand only re-renders this component when the boolean for THIS id
 * actually flips, instead of on every bookmark toggle anywhere in the app
 * (docs/ENGINEERING_AUDIT.md §14 — previously every visible StoryCard
 * re-rendered whenever any card's bookmark changed, since they all read the
 * same array reference).
 */
export function useIsBookmarked(storyId: string): boolean {
  return useAppStore((s) => s.bookmarks.includes(storyId));
}

/**
 * Optimistic bookmark toggle with rollback on failure — previously each of
 * StoryCard, EmergingSignalCard, and the story detail screen hand-rolled
 * "toggle local state, mutateAsync, [no rollback]" independently, so a failed
 * write left the star lit with nothing actually saved server-side
 * (docs/ENGINEERING_AUDIT.md F-2/§12).
 */
export function useBookmarkToggle() {
  const userId = useAppStore((s) => s.userId);
  const toggleLocal = useAppStore((s) => s.toggleBookmark);
  const mutation = useToggleBookmark(userId);

  const toggle = async (storyId: string): Promise<boolean> => {
    const wasBookmarked = useAppStore.getState().bookmarks.includes(storyId);
    toggleLocal(storyId);
    try {
      await mutation.mutateAsync({ storyId, bookmarked: wasBookmarked });
      return true;
    } catch {
      toggleLocal(storyId); // rollback
      return false;
    }
  };

  return { toggle };
}
