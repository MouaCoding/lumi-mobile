import { View, Text, ScrollView, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Binoculars, Eye, Graph, Star } from "@/components/icons";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { EndNote } from "@/components/ui/EndNote";
import { useDigest } from "@/features/digest/hooks/useDigests";
import { useDigestStories } from "@/features/digest/hooks/useDigestStories";
import { CATEGORIES } from "@/constants/categories";
import { useThemeColors } from "@/hooks/useThemeColors";
import { StoryCard } from "@/features/digest/components/StoryCard";
import { DigestSection } from "@/features/digest/components/DigestSection";
import { EmergingSignalCard } from "@/features/digest/components/EmergingSignalCard";
import { CrossTopicInsight } from "@/features/digest/components/CrossTopicInsight";
import { ActionableTakeaway } from "@/features/digest/components/ActionableTakeaway";
import { parseEmergingSignals, parseTakeaways } from "@/features/digest/types/digestJson";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorBoundary } from "@/components/ErrorBoundary";

/**
 * Past-digest detail screen. Reached from the Archive and from digest
 * deep-link notifications. Mirrors story/[id] chrome and reuses the same
 * digest section components as the feed, so a past digest reads identically
 * to "today" — just scoped to one stored digest.
 */
export default function DigestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { iconAccent } = useThemeColors();

  const { data: digest, isLoading } = useDigest(id);
  const { data: stories, isLoading: storiesLoading } = useDigestStories(id ? [id] : []);

  const cat = CATEGORIES.find((c) => c.slug === digest?.category_slug);
  const isWeekly = digest?.digest_type === "weekly";
  const dateLabel = digest?.digest_date
    ? new Date(digest.digest_date + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "long", month: "long", day: "numeric",
      })
    : null;

  const emergingSignals = parseEmergingSignals(digest?.emerging_signals);
  const crossTopic: string | null = digest?.cross_topic_insights ?? null;
  const takeaways = parseTakeaways(digest?.actionable_takeaways);
  const storyList = stories ?? [];

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background items-center justify-center">
        <PageLoadingSpinner size={120} />
      </SafeAreaView>
    );
  }

  if (!digest) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background items-center justify-center">
        <ErrorState
          title="Digest not found"
          message="It may have been removed."
          actionLabel="Go back"
          onRetry={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background" edges={["top", "bottom"]}>
        {/* Top bar */}
        <View className="flex-row items-center px-5 py-3 border-b border-border dark:border-dark-border">
          <Pressable
            // A digest opened from a link or after a reload has nothing to go back to.
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            accessibilityRole="button"
            hitSlop={8}
            className="p-1 flex-row items-center gap-1 active:opacity-70"
          >
            <ArrowLeft size={18} color={iconAccent} />
            <Text className="text-accent text-base">Back</Text>
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerClassName="pb-16"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <Appear className="px-5 pt-6 pb-3">
            <View className="flex-row items-center gap-1.5 mb-1.5 flex-wrap">
              <View className={`px-2 py-0.5 rounded-full ${isWeekly ? "bg-companion/10" : "bg-accent/10"}`}>
                <Text className={`text-xs font-semibold uppercase tracking-wider ${isWeekly ? "text-companion" : "text-accent"}`}>
                  {isWeekly ? "Weekly Roundup" : "Morning Digest"}
                </Text>
              </View>
              {cat && (
                <View className="flex-row items-center gap-1">
                  <TwoToneIcon icon={cat.icon} size={14} />
                  <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                    {cat.name}
                  </Text>
                </View>
              )}
            </View>
            {dateLabel && (
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{dateLabel}</Text>
            )}
            {digest.title && (
              <Text className="text-3xl font-display text-primary dark:text-dark-foreground mt-1 leading-tight">
                {digest.title}
              </Text>
            )}
          </Appear>

          {/* Today's Signal (top summary) */}
          {digest.top_summary && (
            <Appear
              index={1}
              className="mx-5 mb-4 bg-primary/5 dark:bg-primary/15 border border-primary/20 dark:border-primary/30 rounded-2xl p-4"
            >
              <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
                {digest.top_summary}
              </Text>
            </Appear>
          )}

          {/* Stories */}
          {storiesLoading ? (
            <PageLoadingSpinner size={96} />
          ) : storyList.length > 0 ? (
            <>
              <DigestSection label="Most Relevant" icon={Star} />
              {storyList[0] && (
                <Appear index={2}>
                  <StoryCard story={storyList[0]} variant="featured" />
                </Appear>
              )}
              {storyList.slice(1).map((s, i) => (
                <Appear key={s.id} index={i + 3}>
                  <StoryCard story={s} />
                </Appear>
              ))}
            </>
          ) : (
            <View className="px-5">
              <EmptyState
                title="No stories in this digest"
                subtitle="This digest didn't include any published stories."
              />
            </View>
          )}

          {/* Emerging Signals */}
          {emergingSignals.length > 0 && (
            <>
              <DigestSection
                label="Emerging Signals"
                icon={Binoculars}
                description="Stories that are only starting to get attention."
              />
              {emergingSignals.map((signal, i) => (
                <EmergingSignalCard key={`signal-${i}`} signal={signal} isStory={false} />
              ))}
            </>
          )}

          {/* Connecting the Dots */}
          {crossTopic && (
            <>
              <DigestSection label="Connecting the Dots" icon={Graph} description="How these stories relate across topics." />
              <CrossTopicInsight insight={crossTopic} />
            </>
          )}

          {/* What to Watch */}
          {takeaways.length > 0 && (
            <>
              <DigestSection label="What to Watch" icon={Eye} description="Risks, opportunities, and developments to track." />
              <ActionableTakeaway takeaways={takeaways} />
            </>
          )}

          <EndNote message="That's the whole digest." />
        </ScrollView>
      </SafeAreaView>
    </ErrorBoundary>
  );
}
