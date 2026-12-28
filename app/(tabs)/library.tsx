import { View, FlatList } from "react-native";
import { Appear } from "@/components/Motion";
import { useAppStore } from "@/lib/store";
import { useBookmarksInfinite } from "@/features/digest/hooks/useStoriesInfinite";
import { StoryCard } from "@/features/digest/components/StoryCard";
import { SkeletonCard } from "@/features/digest/components/SkeletonCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";

export default function LibraryScreen() {
  const userId = useAppStore((s) => s.userId);

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useBookmarksInfinite(userId);

  const bookmarks = data?.pages.flatMap((page) => page.items) ?? [];
  const totalLoaded = bookmarks.length;

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">
      <PageHeader
        title="Saved"
        subtitle="Stories you've bookmarked"
        note={totalLoaded > 0 ? `(${totalLoaded}${hasNextPage ? "+" : ""})` : undefined}
        lumi={totalLoaded > 0 ? "love" : undefined}
      />

      {isLoading ? (
        <View className="gap-0 pt-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={bookmarks}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Appear index={index} once={`saved-${item.id}`}>
              <StoryCard story={item} variant="compact" />
            </Appear>
          )}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-6"
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            isFetchingNextPage
              ? <PageLoadingSpinner />
              : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title="Nothing saved yet"
              subtitle="Tap the bookmark on any story to keep it here."
            />
          }
        />
      )}
    </View>
  );
}
