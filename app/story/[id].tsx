import {
  View,
  Text,
  ScrollView,
  Pressable,
  Share,
} from "react-native";
import { showAlert } from "@/lib/dialog";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useRef } from "react";
import * as Haptics from "expo-haptics";
import { ArrowLeft, ArrowSquareOut, ShareNetwork } from "@/components/icons";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { BookmarkButton } from "@/features/digest/components/BookmarkButton";
import {
  useStory,
  useCitations,
  useSummaryBlocks,
  useAddReaction,
  useRemoveReaction,
} from "@/features/digest/hooks/useStoriesInfinite";
import { useBookmarkToggle } from "@/features/digest/hooks/useBookmarkToggle";
import { BLOCK_TYPE_STYLES } from "@/features/digest/constants/blockTypes";
import { useAppStore } from "@/lib/store";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useTrackInteraction } from "@/features/digest/hooks/useTrackInteraction";
import { CATEGORIES } from "@/constants/categories";
import { COLORS } from "@/constants/theme";
import { SourceBadge } from "@/components/ui/SourceBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { ReactionPicker, type ReactionType } from "@/components/ReactionPicker";
import { ErrorBoundary } from "@/components/ErrorBoundary";

function ConfidenceBadge({ level }: { level: string }) {
  const bgStyles: Record<string, string> = {
    high: "bg-green-100 dark:bg-green-900/40",
    medium: "bg-yellow-100 dark:bg-yellow-900/40",
    low: "bg-red-100 dark:bg-red-900/40",
  };
  const textStyles: Record<string, string> = {
    high: "text-green-800 dark:text-green-300",
    medium: "text-yellow-800 dark:text-yellow-300",
    low: "text-red-800 dark:text-red-300",
  };
  return (
    <View className={`self-start px-2 py-0.5 rounded-full ${bgStyles[level] ?? "bg-muted dark:bg-dark-muted"}`}>
      <Text className={`text-xs font-medium capitalize ${textStyles[level] ?? "text-muted-foreground dark:text-dark-muted-foreground"}`}>
        {level} confidence
      </Text>
    </View>
  );
}

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const userId = useAppStore((s) => s.userId);
  const activeReaction = useAppStore((s) => (id ? s.reactions[id] : undefined));
  const setReaction = useAppStore((s) => s.setReaction);
  const clearReaction = useAppStore((s) => s.clearReaction);
  const { iconPrimary, iconAccent } = useThemeColors();
  const track = useTrackInteraction();

  const { data: story, isLoading } = useStory(id);
  const { data: citations } = useCitations(id);
  const { data: blocks } = useSummaryBlocks(id);

  const { toggle: toggleBookmark } = useBookmarkToggle();
  const addReactionMutation = useAddReaction(userId);
  const removeReactionMutation = useRemoveReaction(userId);

  const handleReaction = async (type: ReactionType | "") => {
    if (!id) return;
    const previous = activeReaction;
    const isClearing = type === "";

    // Optimistic update, with rollback on failure (docs/ENGINEERING_AUDIT.md F-2/F-6).
    if (isClearing) clearReaction(id);
    else setReaction(id, type);

    track({
      storyId: id,
      categorySlug: story?.category_slug ?? undefined,
      interactionType: "reaction",
      metadata: { reaction_type: type },
    });

    try {
      if (isClearing) {
        await removeReactionMutation.mutateAsync({ storyId: id });
      } else {
        await addReactionMutation.mutateAsync({ storyId: id, reactionType: type });
      }
    } catch {
      if (previous === undefined) clearReaction(id);
      else setReaction(id, previous);
      showAlert("danger", "Couldn't save your reaction", "Check your connection and try again.");
    }
  };

  // Track view duration: fire on unmount
  const viewStartRef = useRef(0);
  useEffect(() => {
    viewStartRef.current = Date.now();
    return () => {
      if (!id || !story) return;
      const durationMs = Date.now() - viewStartRef.current;
      track({
        storyId: id,
        categorySlug: story.category_slug ?? undefined,
        interactionType: "view",
        metadata: { duration_ms: durationMs },
      });
      // Prolonged read (>60s) also counts as deep scroll
      if (durationMs > 60_000) {
        track({
          storyId: id,
          categorySlug: story.category_slug ?? undefined,
          interactionType: "scroll_deep",
          metadata: { duration_ms: durationMs },
        });
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, story?.category_slug]);

  const handleBookmark = async () => {
    if (!id) return;
    track({
      storyId: id,
      categorySlug: story?.category_slug ?? undefined,
      interactionType: "bookmark",
    });
    const ok = await toggleBookmark(id);
    if (!ok) {
      showAlert("danger", "Couldn't save your bookmark", "Check your connection and try again.");
    }
  };

  const handleOpenSource = async (url: string, sourceName?: string) => {
    const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    track({
      storyId: id,
      categorySlug: story?.category_slug ?? undefined,
      interactionType: "external_link_open",
      metadata: { url: safeUrl, source: sourceName ?? "" },
    });
    try {
      await WebBrowser.openBrowserAsync(safeUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        controlsColor: COLORS.primary,
        toolbarColor: COLORS.background,
        showTitle: true,
      });
    } catch {
      showAlert("danger", "Couldn't open that link", "Check your connection and try again.");
    }
  };

  const handleShare = async () => {
    if (!story) return;
    const firstCitation = citations?.[0];
    track({
      storyId: id,
      categorySlug: story.category_slug ?? undefined,
      interactionType: "share",
    });
    await Share.share({
      title: story.title,
      message: `${story.title}\n\n${story.summary ?? ""}\n\n${firstCitation?.source_url ?? ""}`,
    });
  };

  const categoryMeta = CATEGORIES.find((c) => c.slug === story?.category_slug);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background items-center justify-center">
        <PageLoadingSpinner size={120} />
      </SafeAreaView>
    );
  }

  if (!story) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background items-center justify-center">
        <ErrorState
          title="Story not found"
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
      <View className="flex-row items-center justify-between px-5 py-3 border-b border-border dark:border-dark-border">
        <Pressable
          // A story opened from a link or after a reload has nothing to go back to.
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          accessibilityRole="button"
          hitSlop={8}
          className="p-1 flex-row items-center gap-1 active:opacity-70"
        >
          <ArrowLeft size={18} color={iconAccent} />
          <Text className="text-accent text-base">Back</Text>
        </Pressable>
        <View className="flex-row gap-4">
          <Pressable onPress={handleShare} accessibilityRole="button" accessibilityLabel="Share story" hitSlop={10} className="p-1 active:opacity-70">
            <ShareNetwork size={22} color={iconPrimary} />
          </Pressable>
          <BookmarkButton storyId={story.id} size={24} label="Bookmark story" onPress={handleBookmark} />
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6 pb-16"
        showsVerticalScrollIndicator={false}
      >
        <Appear>
          {/* Category + confidence */}
          <View className="flex-row items-center gap-2 mb-3">
            {categoryMeta && (
              <View className="flex-row items-center gap-1.5 bg-card dark:bg-dark-card px-3 py-1 rounded-full border border-border dark:border-dark-border">
                <TwoToneIcon icon={categoryMeta.icon} size={16} />
                <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground font-medium">{categoryMeta.name}</Text>
              </View>
            )}
            {story.confidence_level && (
              <ConfidenceBadge level={story.confidence_level} />
            )}
          </View>

          {/* Title */}
          <Text className="text-2xl font-display text-primary dark:text-dark-foreground leading-snug mb-3">{story.title}</Text>

          {/* Meta */}
          <View className="flex-row items-center justify-between mb-5">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
              {story.published_at
                ? new Date(story.published_at).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })
                : ""}
              {story.read_time_minutes ? ` · ${story.read_time_minutes} min read` : ""}
            </Text>
            {citations && citations[0]?.source_url && (
              <Pressable
                onPress={() => {
                  const c = citations[0];
                  handleOpenSource(c.source_url, c.source_name);
                }}
                className="flex-row items-center gap-1 active:opacity-70"
              >
                <Text className="text-accent text-xs font-medium">Read original</Text>
                <ArrowSquareOut size={14} weight="bold" color={iconAccent} />
              </Pressable>
            )}
          </View>

          {/* Summary */}
          {story.summary && (
            <Text className="text-foreground dark:text-dark-foreground text-base leading-relaxed mb-6">{story.summary}</Text>
          )}

          {/* Why it matters — surfaced immediately after the summary so the
              personalized hook is the second thing the reader sees. */}
          {story.why_it_matters && (
            <View className="bg-primary/5 dark:bg-primary/15 border border-primary/20 dark:border-primary/30 rounded-2xl p-4 mb-6">
              <Text className="text-primary dark:text-teal-lighter font-semibold mb-2">Why it matters</Text>
              <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
                {story.why_it_matters}
              </Text>
            </View>
          )}

          {/* Bullet summary — DB field is bullet_summary (string[]) */}
          {story.bullet_summary && Array.isArray(story.bullet_summary) && story.bullet_summary.length > 0 && (
            <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4 mb-6">
              <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Key points</Text>
              {(story.bullet_summary as string[]).map((b, i) => (
                <View key={i} className="flex-row gap-2 mb-2">
                  <Text className="text-accent mt-0.5">•</Text>
                  <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed flex-1">{b}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Summary blocks */}
          {blocks && blocks.length > 0 && (
            <View className="mb-6 gap-4">
              {blocks.map((block) => {
                const style = BLOCK_TYPE_STYLES[block.block_type];
                if (!style) return null;
                return (
                  <View key={block.id} className={style.containerClassName}>
                    <Text className={style.labelClassName}>{style.label}</Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Reactions (PRD §10.8) */}
          <View className="mb-6">
            <ReactionPicker
              active={activeReaction}
              onSelect={handleReaction}
            />
          </View>

          {/* Citations */}
          {citations && citations.length > 0 && (
            <View>
              <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Sources</Text>
              <View className="gap-2">
                {citations.map((c) => (
                  <Pressable
                    key={c.id}
                    className="flex-row items-center gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-xl p-3 active:opacity-70"
                    onPress={() => handleOpenSource(c.source_url, c.source_name)}
                  >
                    <View className="w-6 h-6 rounded-full bg-muted dark:bg-dark-muted items-center justify-center">
                      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs font-bold">{c.citation_order}</Text>
                    </View>
                    <View className="flex-1">
                      <SourceBadge
                        name={c.source_name}
                        url={c.source_url}
                        reliability="unrated"
                      />
                      {c.quote_excerpt && (
                        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-1.5" numberOfLines={2}>
                          &quot;{c.quote_excerpt}&quot;
                        </Text>
                      )}
                    </View>
                    <ArrowSquareOut size={16} color={iconAccent} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </Appear>
      </ScrollView>
    </SafeAreaView>
    </ErrorBoundary>
  );
}
