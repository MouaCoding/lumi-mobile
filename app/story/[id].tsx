import {
  View,
  Text,
  ScrollView,
  Pressable,
  Share,
  Alert,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useRef } from "react";
import * as Haptics from "expo-haptics";
import { ArrowLeft, Share2, Bookmark, ExternalLink } from "lucide-react-native";
import {
  useStory,
  useCitations,
  useSummaryBlocks,
  useToggleBookmark,
  useAddReaction,
} from "@/hooks/useStories";
import { useAppStore } from "@/lib/store";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useTrackInteraction } from "@/hooks/useTrackInteraction";
import { CATEGORIES } from "@/constants/categories";
import { COLORS } from "@/constants/theme";
import { SourceBadge } from "@/components/ui/SourceBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { LumiAnimation } from "@/components/LumiAnimation";
import { ReactionPicker } from "@/components/ReactionPicker";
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
  const { userId, bookmarks, toggleBookmark, reactions, setReaction } = useAppStore();
  const { iconPrimary, iconAccent } = useThemeColors();
  const track = useTrackInteraction();

  const { data: story, isLoading } = useStory(id);
  const { data: citations } = useCitations(id);
  const { data: blocks } = useSummaryBlocks(id);

  const isBookmarked = bookmarks.includes(id ?? "");
  const toggleBookmarkMutation = useToggleBookmark(userId);
  const addReactionMutation = useAddReaction(userId);
  const activeReaction = id ? reactions[id] : undefined;

  const handleReaction = async (type: string) => {
    if (!id) return;
    const next = type === "" ? "" : type;
    setReaction(id, next);
    track({
      storyId: id,
      categorySlug: story?.category_slug ?? undefined,
      interactionType: "reaction",
      metadata: { reaction_type: type },
    });
    if (next) {
      await addReactionMutation.mutateAsync({ storyId: id, reactionType: next });
    }
  };

  // Track view duration: fire on unmount
  const viewStartRef = useRef(Date.now());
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
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(id);
    track({
      storyId: id,
      categorySlug: story?.category_slug ?? undefined,
      interactionType: "bookmark",
    });
    await toggleBookmarkMutation.mutateAsync({ storyId: id, bookmarked: isBookmarked });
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
      Alert.alert("Could not open link", "Please try again or check your connection.");
    }
  };

  const handleShare = async () => {
    if (!story) return;
    const firstCitation = citations?.[0] as any;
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
        <LumiAnimation state="orb-loading" size={64} />
      </SafeAreaView>
    );
  }

  if (!story) {
    return (
      <SafeAreaView className="flex-1 bg-background dark:bg-dark-background items-center justify-center">
        <ErrorState
          title="Story not found"
          message="This story may have been removed."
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
        <Pressable onPress={() => router.back()} className="p-1 flex-row items-center gap-1">
          <ArrowLeft size={16} color={iconAccent} />
          <Text className="text-accent text-base">Back</Text>
        </Pressable>
        <View className="flex-row gap-4">
          <Pressable onPress={handleShare} className="p-1">
            <Share2 size={20} color={iconPrimary} />
          </Pressable>
          <Pressable onPress={handleBookmark} className="p-1">
            <View style={{ opacity: isBookmarked ? 1 : 0.4 }}>
              <Bookmark size={22} color={iconPrimary} fill={isBookmarked ? iconPrimary : "none"} />
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 py-6 pb-16"
        showsVerticalScrollIndicator={false}
      >
        {/* Category + confidence */}
        <View className="flex-row items-center gap-2 mb-3">
          {categoryMeta && (
            <View className="flex-row items-center gap-1 bg-card dark:bg-dark-card px-3 py-1 rounded-full border border-border dark:border-dark-border">
              <Text className="text-sm">{categoryMeta.emoji}</Text>
              <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground font-medium">{categoryMeta.name}</Text>
            </View>
          )}
          {(story as any).confidence_level && (
            <ConfidenceBadge level={(story as any).confidence_level} />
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
            {(story as any).read_time_minutes ? ` · ${(story as any).read_time_minutes} min read` : ""}
          </Text>
          {citations && (citations as any[])[0]?.source_url && (
            <Pressable
              onPress={() => {
                const c = (citations as any[])[0];
                handleOpenSource(c.source_url, c.source_name);
              }}
              className="flex-row items-center gap-1 active:opacity-70"
            >
              <Text className="text-accent text-xs font-medium">Read original</Text>
              <ExternalLink size={12} color={iconAccent} />
            </Pressable>
          )}
        </View>

        {/* Summary */}
        {story.summary && (
          <Text className="text-foreground dark:text-dark-foreground text-base leading-relaxed mb-6">{story.summary}</Text>
        )}

        {/* Why it matters — surfaced immediately after the summary so the
            personalized hook is the second thing the reader sees. */}
        {(story as any).why_it_matters && (
          <View className="bg-primary/5 dark:bg-primary/15 border border-primary/20 dark:border-primary/30 rounded-2xl p-4 mb-6">
            <Text className="text-primary dark:text-teal-lighter font-semibold mb-2">Why it matters</Text>
            <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
              {(story as any).why_it_matters}
            </Text>
          </View>
        )}

        {/* Bullet summary — DB field is bullet_summary (string[]) */}
        {(story as any).bullet_summary && Array.isArray((story as any).bullet_summary) && (story as any).bullet_summary.length > 0 && (
          <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4 mb-6">
            <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Key points</Text>
            {((story as any).bullet_summary as string[]).map((b, i) => (
              <View key={i} className="flex-row gap-2 mb-2">
                <Text className="text-accent mt-0.5">•</Text>
                <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed flex-1">{b}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Summary blocks */}
        {blocks && (blocks as any[]).length > 0 && (
          <View className="mb-6 gap-4">
            {(blocks as any[]).map((block) => (
              <View key={block.id}>
                {block.block_type === "fact" && (
                  <View className="bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-2xl p-4">
                    <Text className="text-blue-800 dark:text-blue-300 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Fact
                    </Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                )}
                {block.block_type === "interpretation" && (
                  <View className="bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900 rounded-2xl p-4">
                    <Text className="text-purple-800 dark:text-purple-300 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Analysis
                    </Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                )}
                {block.block_type === "synthesis" && (
                  <View className="bg-green-50 dark:bg-green-950/40 border border-green-100 dark:border-green-900 rounded-2xl p-4">
                    <Text className="text-green-800 dark:text-green-300 font-semibold mb-1 text-xs uppercase tracking-wider">
                      Synthesis
                    </Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                )}
                {block.block_type === "deep_dive" && (
                  <View>
                    <Text className="text-foreground dark:text-dark-foreground font-semibold mb-2">Deep dive</Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                )}
                {block.block_type === "opposing_views" && (
                  <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4">
                    <Text className="text-foreground dark:text-dark-foreground font-semibold mb-2">Other perspectives</Text>
                    <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">{block.content}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Reactions (PRD §10.8) */}
        <View className="mb-6">
          <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">React</Text>
          <ReactionPicker
            active={activeReaction}
            onSelect={handleReaction}
          />
        </View>

        {/* Citations */}
        {citations && (citations as any[]).length > 0 && (
          <View>
            <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Sources</Text>
            <View className="gap-2">
              {(citations as any[]).map((c) => (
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
                  <ExternalLink size={14} color={iconAccent} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    </ErrorBoundary>
  );
}
