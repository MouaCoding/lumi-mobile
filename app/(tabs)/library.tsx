import { View, Text, FlatList } from "react-native";
import { Bookmark } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { useBookmarks } from "@/hooks/useStories";
import { StoryCard } from "@/components/StoryCard";
import { SkeletonCard } from "@/components/SkeletonCard";
import { EmptyState } from "@/components/ui/EmptyState";

export default function LibraryScreen() {
  const userId = useAppStore((s) => s.userId);
  const { data: bookmarks, isLoading } = useBookmarks(userId);

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-5 pt-6 pb-4">
        <Text className="text-3xl font-display text-primary dark:text-dark-foreground">Saved</Text>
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
          data={bookmarks ?? []}
          keyExtractor={(item: any) => item?.id ?? Math.random().toString()}
          renderItem={({ item }) => <StoryCard story={item} variant="compact" />}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-6"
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
