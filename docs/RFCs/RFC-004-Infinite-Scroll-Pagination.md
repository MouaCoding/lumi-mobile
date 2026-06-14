# RFC-004: Infinite Scroll & Pagination

**ID:** RFC-004  
**Title:** Infinite Scroll & Pagination for Feed, Archive, and Library  
**Priority:** Should Have  
**Complexity:** Medium  
**Features:** F028, F043, F045  
**Predecessors:** RFC-003  
**Successors:** RFC-005

---

## Summary

All major content lists in the app use hardcoded `limit()` values: the feed (`limit(20)`), the archive (`limit(10)`), and the library (unbounded). As the content catalogue grows, users cannot access older stories, digests, or bookmarks. This RFC replaces the existing `useQuery` patterns with `useInfiniteQuery` for all three lists, adding cursor-based pagination with infinite scroll.

---

## Architecture

### Pagination Strategy

Cursor-based pagination using `(published_at, id)` composite cursor:
- Primary sort: `published_at DESC`
- Tie-break: `id DESC` (UUID, stable)
- Page size: 15 for stories, 10 for digests, 20 for bookmarks
- No total count needed — we detect "end of list" when returned count < page size

### TanStack Query Pattern

Replace `useQuery` with `useInfiniteQuery`:

```typescript
const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
  queryKey: ['stories', categorySlugs],
  queryFn: ({ pageParam }) => fetchStoriesPage(categorySlugs, pageParam),
  initialPageParam: null as PageCursor | null,
  getNextPageParam: (lastPage) => lastPage.nextCursor,
});

// Flatten pages for rendering
const stories = data?.pages.flatMap(page => page.items) ?? [];
```

### Cursor Type

```typescript
type PageCursor = {
  published_at: string;  // ISO timestamp
  id: string;            // UUID
};
```

### Supabase Query with Cursor

```typescript
async function fetchStoriesPage(
  categorySlugs: string[],
  cursor: PageCursor | null,
  pageSize = 15,
) {
  let query = supabase
    .from('stories')
    .select('*')
    .in('category_slug', categorySlugs)
    .eq('moderation_status', 'approved')
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(pageSize);

  if (cursor) {
    query = query.or(
      `published_at.lt.${cursor.published_at},and(published_at.eq.${cursor.published_at},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await query;
  if (error) throw error;

  const nextCursor = data.length === pageSize
    ? { published_at: data[data.length - 1].published_at, id: data[data.length - 1].id }
    : null;

  return { items: data, nextCursor };
}
```

---

## Feed Pagination (`app/(tabs)/index.tsx`)

### Changes to `useStories` hook

```typescript
// hooks/useStories.ts — new infinite variant
export function useStoriesInfinite(categorySlugs: string[]) {
  return useInfiniteQuery({
    queryKey: ['stories', 'infinite', categorySlugs],
    queryFn: ({ pageParam }) => fetchStoriesPage(categorySlugs, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 5 * 60 * 1000,
    enabled: categorySlugs.length > 0,
  });
}
```

Keep `useStories` (non-infinite) for backwards compatibility with other screens. Only the feed uses the infinite variant in this RFC.

### Scroll Trigger in Feed

Use `FlatList`'s `onEndReached` prop (instead of `ScrollView`) to trigger next page:

```typescript
<FlatList
  data={rankedStories}
  onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
  onEndReachedThreshold={0.3}
  ListFooterComponent={isFetchingNextPage ? <PageLoadingSpinner /> : null}
  refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
/>
```

**Important:** The current feed uses `ScrollView`. Migrating to `FlatList` is required for `onEndReached`. The entire feed content (header, category pills, digest summary, story list) must be restructured with `ListHeaderComponent`.

### Ranking Algorithm with Pagination

The ranking algorithm in `useRankedStories` currently operates on a flat list. With pagination, each page is ranked independently before being appended. The `useRankedStories` hook must accept `useInfiniteQuery` data and apply ranking per-page.

```typescript
// Rank each page independently, then concatenate
const rankedStories = data?.pages.flatMap(page => rankStories(page.items, ...params)) ?? [];
```

Cross-page deduplication of recently-viewed stories must still work — pass the full `recentlyViewedIds` set to each page's ranking call.

---

## Archive Pagination (`app/(tabs)/archive.tsx`)

### Changes to `useDigests` hook

```typescript
export function useDigestsInfinite(topics: string[], digestType?: string) {
  return useInfiniteQuery({
    queryKey: ['digests', 'infinite', topics, digestType],
    queryFn: ({ pageParam }) => fetchDigestsPage(topics, digestType, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 5 * 60 * 1000,
  });
}
```

Archive can remain a `FlatList` with `onEndReached` — it is already list-based.

Add a `ListFooterComponent`:
- If `isFetchingNextPage`: small spinner
- If `!hasNextPage && data?.pages[0].items.length > 0`: "You've seen all your digests" text
- Empty state: "No digests yet" if total count is 0

---

## Library Pagination (`app/(tabs)/library.tsx`)

### Changes to `useBookmarks` hook

```typescript
// Cursor: created_at + id (bookmarks sorted by when saved)
export function useBookmarksInfinite(userId: string) {
  return useInfiniteQuery({
    queryKey: ['bookmarks', 'infinite', userId],
    queryFn: ({ pageParam }) => fetchBookmarksPage(userId, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: !!userId,
  });
}
```

Bookmark cursor uses `created_at` (when bookmarked, not when story was published).

Show total bookmark count in the screen header: `Saved (${totalCount})`. Total count from first page metadata (add `count: 'exact'` to first page query only).

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Modify | `hooks/useStories.ts` | Add `useStoriesInfinite`, `useBookmarksInfinite` |
| Modify | `hooks/useDigests.ts` | Add `useDigestsInfinite` |
| Modify | `app/(tabs)/index.tsx` | ScrollView → FlatList, integrate `useStoriesInfinite` |
| Modify | `app/(tabs)/archive.tsx` | Integrate `useDigestsInfinite` |
| Modify | `app/(tabs)/library.tsx` | Integrate `useBookmarksInfinite`, add count header |
| Create | `components/PageLoadingSpinner.tsx` | Reusable bottom-of-list loader |

---

## Component: PageLoadingSpinner

```tsx
// components/PageLoadingSpinner.tsx
import { ActivityIndicator, View } from 'react-native';

export function PageLoadingSpinner() {
  return (
    <View className="py-6 items-center">
      <ActivityIndicator size="small" color="#0f3438" />
    </View>
  );
}
```

---

## Acceptance Criteria

- [ ] Feed loads next page of stories when scrolled to within 30% of end
- [ ] Feed shows `PageLoadingSpinner` while fetching next page
- [ ] Pull-to-refresh on feed resets to page 1 and clears all pages
- [ ] Archive loads next 10 digests when scrolled to end
- [ ] Archive shows "You've seen all your digests" when no more pages
- [ ] Library loads next 20 bookmarks when scrolled to end
- [ ] Library header shows total bookmark count
- [ ] No duplicate stories across pages (cursor pagination is stable)
- [ ] Ranking algorithm still applies correctly per page
- [ ] Recently-viewed deduplication applies across all loaded pages

---

## Edge Cases

- Empty first page: show empty state (not spinner, not "load more")
- Network error on next page: show retry button inline at bottom of list
- User bookmarks a story while on page 2: invalidate `['bookmarks', 'infinite']` to re-fetch from page 1
- Category filter change: must reset to page 1 (changing `queryKey` forces this automatically)

---

## Performance Notes

- `FlatList` with `windowSize={5}` and `maxToRenderPerBatch={10}` for feed virtualization
- `getItemLayout` can be provided for `StoryCard` if its height is fixed (improves scroll performance)
- Avoid re-rendering all pages on each new page load — TanStack Query handles this correctly with stable references
