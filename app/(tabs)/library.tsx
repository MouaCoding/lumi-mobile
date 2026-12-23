import { View, Text, FlatList } from "react-native";
import { Bookmark } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { useBookmarksInfinite } from "@/features/digest/hooks/useStoriesInfinite";
import { StoryCard } from "@/features/digest/components/StoryCard";
import { SkeletonCard } from "@/features/digest/components/SkeletonCard";
import { EmptyState } from "@/components/ui/EmptyState";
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
      <View className="px-5 pt-6 pb-4">
        <View className="flex-row items-baseline gap-2">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground">Saved</Text>
          {totalLoaded > 0 && (
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
              ({totalLoaded}{hasNextPage ? "+" : ""})
            </Text>
          )}
        </View>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-1">
          {"Stories you've bookmarked"}
        </Text>
      </View>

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
          renderItem={({ item }) => <StoryCard story={item} variant="compact" />}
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
              icon={Bookmark}
              title="Nothing saved yet"
              subtitle="Tap the bookmark on any story to keep it here."
            />
          }
        />
      )}
    </View>
  );
}
