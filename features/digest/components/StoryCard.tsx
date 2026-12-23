import { memo } from "react";
import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Bookmark, Check, BarChart2, Sparkles } from "lucide-react-native";
import { useBookmarkToggle, useIsBookmarked } from "@/features/digest/hooks/useBookmarkToggle";
import { CATEGORIES } from "@/constants/categories";
import { COLORS, SHADOWS } from "@/constants/theme";
import { SourceBadge } from "@/components/ui/SourceBadge";
import { useThemeColors } from "@/hooks/useThemeColors";

function ContentTypeLabel({ type }: { type: string }) {
  const labels: Record<string, { text: string; style: string }> = {
    analysis: { text: "Analysis", style: "text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40" },
    prediction: { text: "Prediction", style: "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40" },
    opinion: { text: "Opinion", style: "text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40" },
  };
  const meta = labels[type];
  if (!meta) return null;
  return (
    <View className={`px-2 py-0.5 rounded-full ${meta.style}`}>
      <Text className={`text-[10px] font-semibold ${meta.style.split(" ").slice(0, 2).join(" ")}`}>{meta.text}</Text>
    </View>
  );
}

function SourceCountBadge({ count }: { count: number }) {
  const { iconMuted } = useThemeColors();
  if (count < 2) return null;
  return (
    <View className="flex-row items-center gap-0.5 bg-muted/60 dark:bg-dark-muted/60 px-2 py-0.5 rounded-full">
      <BarChart2 size={9} color={iconMuted} />
      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-[10px] font-medium">
        {count} sources
      </Text>
    </View>
  );
}

interface StoryCardProps {
  story: {
    id: string;
    title: string;
    summary?: string | null;
    category_slug?: string | null;
    published_at?: string | null;
    read_time_minutes?: number | null;
    confidence_level?: string | null;
    bullet_points?: unknown;
    source_name?: string | null;
    source_url?: string | null;
    citation_count?: number | null;
    is_deep_dive?: boolean | null;
    // Intelligence fields
    source_count?: number | null;
    importance_score?: number | null;
    content_type?: string | null;
    trend_context?: string | null;
  };
  variant?: "default" | "compact" | "featured";
  /** Topics the user follows — used to derive the "Picked for your interest in X" signal. */
  userTopics?: string[];
}

function PersonalizationSignal({ topicName }: { topicName: string }) {
  return (
    <View className="flex-row items-center gap-1 mb-2">
      <Sparkles size={10} color={COLORS.accent} />
      <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider">
        Picked for your interest in {topicName}
      </Text>
    </View>
  );
}

function timeAgo(published_at?: string | null): string {
  if (!published_at) return "";
  const diff = Date.now() - new Date(published_at).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function StoryCardImpl({ story, variant = "default", userTopics }: StoryCardProps) {
  const router = useRouter();
  const isBookmarked = useIsBookmarked(story.id);
  const { toggle } = useBookmarkToggle();
  const { iconPrimary } = useThemeColors();

  const categoryMeta = CATEGORIES.find((c) => c.slug === story.category_slug);

  // Show the personalization signal only when the user has explicit topics AND
  // this story's category matches one of them. Avoids the meaningless "picked
  // for your interest in everything" case when the feed falls back to all
  // categories on a brand-new account.
  const showPersonalizationSignal =
    variant !== "compact" &&
    !!story.category_slug &&
    !!userTopics?.length &&
    userTopics.length < CATEGORIES.length &&
    userTopics.includes(story.category_slug);
  const personalizationTopicName =
    showPersonalizationSignal ? (categoryMeta?.name ?? story.category_slug ?? "") : "";

  const handleBookmark = (e: any) => {
    e.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggle(story.id);
  };

  if (variant === "compact") {
    return (
      <Pressable
        className="mx-4 mb-2 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border overflow-hidden active:opacity-90"
        style={SHADOWS.soft}
        onPress={() => router.push(`/story/${story.id}`)}
      >
        <View className="p-3 flex-row items-center gap-3">
          {categoryMeta && (
            <Text className="text-xl">{categoryMeta.emoji}</Text>
          )}
          <View className="flex-1">
            <Text className="text-foreground dark:text-dark-foreground font-medium text-sm leading-snug" numberOfLines={2}>
              {story.title}
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">{timeAgo(story.published_at)}</Text>
          </View>
          <Pressable onPress={handleBookmark} accessibilityRole="button" accessibilityLabel="Bookmark" className="p-1">
            <View style={{ opacity: isBookmarked ? 1 : 0.4 }}>
              <Bookmark size={16} color={iconPrimary} fill={isBookmarked ? iconPrimary : "none"} />
            </View>
          </Pressable>
        </View>
      </Pressable>
    );
  }

  if (variant === "featured") {
    return (
      <Pressable
        className="mx-4 mb-4 bg-card dark:bg-dark-card rounded-3xl border border-border dark:border-dark-border overflow-hidden active:opacity-90"
        style={SHADOWS.elevated}
        onPress={() => router.push(`/story/${story.id}`)}
      >
        <View className="p-5">
          {/* Category + deep-dive pill */}
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center gap-1.5">
              {categoryMeta && <Text className="text-base">{categoryMeta.emoji}</Text>}
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs font-medium uppercase tracking-wider">
                {categoryMeta?.name ?? story.category_slug}
              </Text>
            </View>
            {story.is_deep_dive && (
              <View className="bg-accent px-2.5 py-1 rounded-full">
                <Text className="text-accent-foreground text-xs font-semibold">Deep dive</Text>
              </View>
            )}
          </View>

          {showPersonalizationSignal && (
            <PersonalizationSignal topicName={personalizationTopicName} />
          )}

          {/* Title */}
          <Text className="text-foreground dark:text-dark-foreground font-display text-xl leading-snug mb-3" numberOfLines={3}>
            {story.title}
          </Text>

          {/* Summary */}
          {story.summary && (
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed mb-4" numberOfLines={3}>
              {story.summary}
            </Text>
          )}

          {/* Footer */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2 flex-wrap flex-1 mr-2">
              {story.source_name && (
                <SourceBadge
                  name={story.source_name}
                  url={story.source_url ?? undefined}
                  citationCount={story.citation_count ?? undefined}
                />
              )}
              {story.read_time_minutes && (
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                  {story.read_time_minutes} min
                </Text>
              )}
            </View>
            <Pressable onPress={handleBookmark} accessibilityRole="button" accessibilityLabel="Bookmark" className="p-1 -mr-1">
              <View style={{ opacity: isBookmarked ? 1 : 0.4 }}>
                <Bookmark size={20} color={iconPrimary} fill={isBookmarked ? iconPrimary : "none"} />
              </View>
            </Pressable>
          </View>
        </View>
      </Pressable>
    );
  }

  // default variant
  return (
    <Pressable
      className="mx-4 mb-3 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border overflow-hidden active:opacity-90"
      style={SHADOWS.soft}
      onPress={() => router.push(`/story/${story.id}`)}
    >
      <View className="p-4">
        {/* Category + time */}
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center gap-1.5">
            {categoryMeta && (
              <Text className="text-base">{categoryMeta.emoji}</Text>
            )}
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs font-medium uppercase tracking-wider">
              {categoryMeta?.name ?? story.category_slug}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            {story.is_deep_dive && (
              <View className="bg-accent/15 px-2 py-0.5 rounded-full">
                <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider">
                  Deep dive
                </Text>
              </View>
            )}
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">{timeAgo(story.published_at)}</Text>
          </View>
        </View>

        {showPersonalizationSignal && (
          <PersonalizationSignal topicName={personalizationTopicName} />
        )}

        {/* Title */}
        <Text
          className="text-foreground dark:text-dark-foreground font-semibold text-base leading-snug mb-2"
          numberOfLines={3}
        >
          {story.title}
        </Text>

        {/* Summary */}
        {story.summary && (
          <Text
            className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed mb-3"
            numberOfLines={2}
          >
            {story.summary}
          </Text>
        )}

        {/* Footer */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2 flex-1 flex-wrap mr-2">
            {story.source_name && (
              <SourceBadge
                name={story.source_name}
                url={story.source_url ?? undefined}
                citationCount={story.citation_count ?? undefined}
              />
            )}
            {story.source_count != null && story.source_count >= 2 && (
              <SourceCountBadge count={story.source_count} />
            )}
            {story.read_time_minutes && !story.source_name && (
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                {story.read_time_minutes} min read
              </Text>
            )}
            {story.confidence_level === "high" && (
              <View className="bg-success/10 px-2 py-0.5 rounded-full flex-row items-center gap-1">
                <Check size={10} color={COLORS.success} />
                <Text className="text-success text-xs font-medium">Verified</Text>
              </View>
            )}
            {story.content_type && story.content_type !== "fact" && (
              <ContentTypeLabel type={story.content_type} />
            )}
          </View>

          <Pressable onPress={handleBookmark} accessibilityRole="button" accessibilityLabel="Bookmark" className="p-1 -mr-1">
            <View style={{ opacity: isBookmarked ? 1 : 0.4 }}>
              <Bookmark size={20} color={iconPrimary} fill={isBookmarked ? iconPrimary : "none"} />
            </View>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

// Feed/archive/library lists render dozens of these; skip re-render when the
// FlatList re-renders with the same story/variant/userTopics props (their own
// bookmark state changes are handled independently by useIsBookmarked's
// per-id selector, so this doesn't block bookmark updates from showing).
export const StoryCard = memo(StoryCardImpl);
