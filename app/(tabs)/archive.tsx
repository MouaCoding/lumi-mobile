import { View, Text, FlatList, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { BookOpen, CaretRight, SunHorizon } from "@/components/icons";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { useAppStore } from "@/lib/store";
import { useDigestsInfinite, type DigestArchiveRow } from "@/features/digest/hooks/useDigests";
import { CATEGORIES, type CategorySlug } from "@/constants/categories";
import { SHADOWS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { SkeletonCard } from "@/features/digest/components/SkeletonCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { EndNote } from "@/components/ui/EndNote";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";

function DigestRow({ item }: { item: DigestArchiveRow }) {
  const router = useRouter();
  const { iconMuted } = useThemeColors();
  const cat = CATEGORIES.find((c) => c.slug === item.category_slug);
  const dateLabel = item.digest_date
    ? new Date(item.digest_date + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "short", month: "short", day: "numeric",
      })
    : null;
  const isWeekly = item.digest_type === "weekly";

  return (
    <Pressable
      className="mx-5 mb-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4 flex-row items-start gap-3 active:opacity-80"
      style={SHADOWS.soft}
      // pathname cast: typed-route union regenerates on `expo start`; the route
      // exists and bundles (app/digest/[id].tsx). Matches deepLinking.ts.
      onPress={() => router.push({ pathname: "/digest/[id]" as never, params: { id: item.id } })}
    >
      <View className="w-12 h-12 rounded-xl bg-muted dark:bg-dark-muted items-center justify-center flex-shrink-0">
        <TwoToneIcon icon={isWeekly ? BookOpen : SunHorizon} size={26} />
      </View>

      <View className="flex-1 min-w-0">
        <View className="flex-row items-center gap-1.5 mb-0.5 flex-wrap">
          <View className={`px-2 py-0.5 rounded-full ${isWeekly ? "bg-companion/10" : "bg-accent/10"}`}>
            <Text className={`text-xs font-semibold uppercase tracking-wider ${isWeekly ? "text-companion" : "text-accent"}`}>
              {isWeekly ? "Weekly Roundup" : "Morning Digest"}
            </Text>
          </View>
          {cat && (
            <View className="flex-row items-center gap-1">
              <TwoToneIcon icon={cat.icon} size={14} />
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">{cat.name}</Text>
            </View>
          )}
        </View>
        {dateLabel && (
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mb-1">{dateLabel}</Text>
        )}
        {item.title && (
          <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm leading-snug" numberOfLines={2}>
            {item.title}
          </Text>
        )}
        {item.top_summary && (
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-1 leading-relaxed" numberOfLines={1}>
            {item.top_summary}
          </Text>
        )}
      </View>

      <CaretRight size={18} color={iconMuted} />
    </Pressable>
  );
}

export default function ArchiveScreen() {
  const preferences = useAppStore((s) => s.preferences);
  const topics: CategorySlug[] = preferences.topics.length ? preferences.topics : ["ai"];

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDigestsInfinite(topics);

  const allDigests = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">
      <PageHeader
        title="Archive"
        subtitle="Your digest history"
        lumi={allDigests.length > 0 ? "reading" : undefined}
      />

      {isLoading ? (
        <View className="pt-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={allDigests}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Appear index={index} once={`archive-${item.id}`}>
              <DigestRow item={item} />
            </Appear>
          )}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-6 pt-2"
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            isFetchingNextPage
              ? <PageLoadingSpinner />
              : !hasNextPage && allDigests.length > 0
              ? <EndNote message="You've seen all your digests" lumi="sleepy" />
              : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title="No past digests yet"
              subtitle="Each new digest is kept here so you can read it again."
            />
          }
        />
      )}
    </View>
  );
}
