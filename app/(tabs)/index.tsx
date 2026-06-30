import { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  FlatList,
  RefreshControl,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, FileText, TrendingUp, Link2, Zap, Wand2 } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { useStoriesInfinite, useGlobalImportantStories, useRecentlyViewedStoryIds } from "@/hooks/useStories";
import { useDigests } from "@/hooks/useDigests";
import { useInterestScores, useRankedStories } from "@/hooks/useInterestScores";
import { StoryCard } from "@/components/StoryCard";
import { SkeletonCard } from "@/components/SkeletonCard";
import { CategoryPill } from "@/components/CategoryPill";
import { DigestAIChat } from "@/components/DigestAIChat";
import { DigestSection } from "@/components/DigestSection";
import { EmergingSignalCard } from "@/components/EmergingSignalCard";
import { ActionableTakeaway } from "@/components/ActionableTakeaway";
import { CrossTopicInsight } from "@/components/CrossTopicInsight";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CATEGORIES } from "@/constants/categories";
import { supabase } from "@/lib/supabase";
import { COLORS } from "@/constants/theme";
import type { DigestConfig, DigestStyle } from "@/lib/digest-config-types";
import { useGenerateDigest } from "@/hooks/useGenerateDigest";
import { normalizeTone, persistUserPreferences } from "@/lib/userPreferences";
import { BitesToggle } from "@/components/bites/BitesToggle";
import { BitesDigest } from "@/components/bites/BitesDigest";

// Categories whose stories increment fatigue (§10)
const CONFLICT_SLUGS = new Set(["politics", "geopolitics", "public_safety", "crime", "conflict"]);
const FATIGUE_TRIGGER_THRESHOLD = 3;

function greeting(name?: string) {
  const h = new Date().getHours();
  const time = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${time}, ${name.split(" ")[0]}` : time;
}

function feedSubtitle(fatigue: number): string {
  if (fatigue >= 0.8) return "Curated for clarity — lighter signal today.";
  if (fatigue >= 0.6) return "Here's what actually matters today — curated for clarity.";
  return "Your personalized signal digest is ready.";
}

export default function FeedScreen() {
  const { preferences, userName, userId, fatigueLevel, incrementFatigue, setFatigueLevel, setPreferences } = useAppStore();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [digestConfig, setDigestConfig] = useState<DigestConfig | null>(null);

  // Only round-trip to Supabase if Zustand wasn't hydrated by useAuth — the
  // common case post-login already has topics in the store.
  const { data: dbPrefs } = useQuery({
    queryKey: ["feed_prefs", userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data } = await supabase
        .from("user_preferences")
        .select("selected_topics")
        .eq("user_id", userId)
        .maybeSingle();
      return data;
    },
    enabled: !!userId && preferences.topics.length === 0,
    staleTime: 1000 * 60 * 5,
  });

  const userTopics: string[] =
    preferences.topics.length
      ? preferences.topics
      : dbPrefs?.selected_topics?.length
      ? dbPrefs.selected_topics
      : CATEGORIES.map((c) => c.slug);

  const filteredTopics = activeCategory ? [activeCategory] : userTopics;

  const {
    data: infiniteData,
    isLoading,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useStoriesInfinite(filteredTopics);

  const rawStories = infiniteData?.pages.flatMap((page) => page.items) ?? [];

  const { data: digests } = useDigests(userTopics, "daily");
  const { data: globalImportantStories } = useGlobalImportantStories(0.85);
  const { data: seenIds } = useRecentlyViewedStoryIds(userId);

  useInterestScores();

  const rankedStories = useRankedStories(rawStories, {
    seenIds,
    globalStories: globalImportantStories as any,
    fatigueLevel,
  });

  const { generate, isGenerating, error: generateError } = useGenerateDigest();

  // Respect the user's saved digest settings: tone gets piped into the AI
  // prompt, and digest_type follows their daily/weekly preference (daily wins
  // when both are enabled, weekly is a fallback when daily is disabled).
  const handleGenerateDigest = useCallback(() => {
    const digestType: "daily" | "weekly" =
      preferences.dailyDigest || !preferences.weeklyDeepDive ? "daily" : "weekly";
    generate(userTopics, {
      tone: normalizeTone(preferences.tone),
      digestType,
      userTopics,
      style: preferences.digestStyle,
    });
  }, [generate, userTopics, preferences.tone, preferences.dailyDigest, preferences.weeklyDeepDive, preferences.digestStyle]);

  const handleConfigExtracted = useCallback((config: DigestConfig) => {
    setDigestConfig(config);
  }, []);

  // Switch daily digest style (RFC-013). Optimistic store update, then persist.
  const handleStyleChange = useCallback(
    (style: DigestStyle) => {
      setPreferences({ digestStyle: style });
      if (userId) {
        persistUserPreferences(userId, {
          ...useAppStore.getState().preferences,
          digestStyle: style,
        }).catch(() => {});
      }
    },
    [setPreferences, userId],
  );

  const userCategories = CATEGORIES.filter((c) => (userTopics as string[]).includes(c.slug));
  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });
  const currentDigest = digests?.[0] as any;

  const byDate = [...rankedStories].sort(
    (a: any, b: any) =>
      new Date(b.published_at ?? 0).getTime() - new Date(a.published_at ?? 0).getTime()
  );
  const mainStories = byDate.filter((s: any) => (s.story_type ?? "main") === "main");
  const emergingStories = byDate.filter((s: any) => s.story_type === "emerging");
  const emergingFromDigest: any[] = currentDigest?.emerging_signals ?? [];
  const crossTopicInsight: string | null = currentDigest?.cross_topic_insights ?? null;
  const takeaways: { label: string; text: string }[] = currentDigest?.actionable_takeaways ?? [];

  const conflictStreakRef = useRef(0);
  useEffect(() => {
    const visible = mainStories.slice(0, 6);
    if (!visible.length) return;
    let streak = 0;
    for (const s of visible) {
      if (CONFLICT_SLUGS.has((s as any).category_slug ?? "")) streak++;
      else break;
    }
    conflictStreakRef.current = streak;
    if (streak >= FATIGUE_TRIGGER_THRESHOLD) incrementFatigue();
    const conflictCount = visible.filter((s: any) => CONFLICT_SLUGS.has(s.category_slug ?? "")).length;
    const conflictRatio = conflictCount / Math.max(visible.length, 1);
    if (conflictRatio > 0.5) incrementFatigue();
    if (conflictRatio < 0.2 && fatigueLevel > 0) setFatigueLevel(Math.max(0, fatigueLevel - 0.05));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mainStories.slice(0, 6).map((s: any) => s.id).join(",")]);

  // RFC-013: Bites is a compact daily view rendered in place of the standard
  // feed. All hooks above run unconditionally before this branch.
  if (preferences.digestStyle === "bites") {
    return (
      <ErrorBoundary>
        <View className="flex-1 bg-background dark:bg-dark-background">
          <BitesDigest
            digestId={currentDigest?.id}
            hookText={currentDigest?.hook_text}
            funFact={currentDigest?.fun_fact}
            funFactSourceUrl={currentDigest?.fun_fact_source_url}
            dateLabel={dateLabel}
            greetingText={greeting(userName)}
            subtitle={feedSubtitle(fatigueLevel)}
            toggle={<BitesToggle value={preferences.digestStyle} onChange={handleStyleChange} />}
            onGenerate={handleGenerateDigest}
            isGenerating={isGenerating}
            onRefresh={() => refetch()}
            refreshing={isRefetching}
          />
        </View>
      </ErrorBoundary>
    );
  }

  const listHeader = (
    <View>
      {/* Header */}
      <View className="px-5 pt-6 pb-3">
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{dateLabel}</Text>
        <Text className="text-3xl font-display text-primary dark:text-dark-foreground mt-1">
          {greeting(userName)}
        </Text>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-0.5">
          {feedSubtitle(fatigueLevel)}
        </Text>
        {fatigueLevel >= 0.6 && (
          <View className="mt-2 flex-row items-center gap-1.5 self-start bg-accent/10 px-2.5 py-1 rounded-full">
            <Sparkles size={10} color={COLORS.accent} />
            <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider">
              Balanced for you
            </Text>
          </View>
        )}
      </View>

      {/* Daily digest style toggle (RFC-013) */}
      <View className="px-5 pb-4">
        <BitesToggle value={preferences.digestStyle} onChange={handleStyleChange} />
      </View>

      {/* Generate digest — full-width action row */}
      <View className="px-5 pb-4">
        <Pressable
          onPress={handleGenerateDigest}
          disabled={isGenerating}
          className="flex-row items-center gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3.5 active:opacity-70 disabled:opacity-50"
        >
          <View className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primary/20 items-center justify-center flex-shrink-0">
            {isGenerating ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Wand2 size={16} color={COLORS.primary} />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
              {isGenerating ? "Generating your digest…" : "Generate digest"}
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">
              {isGenerating ? "This usually takes 10–30 seconds" : "AI-powered · refreshed on demand"}
            </Text>
          </View>
        </Pressable>
        {generateError && (
          <Text className="text-red-500 dark:text-red-400 text-xs mt-2 px-1">{generateError}</Text>
        )}
      </View>

      {/* AI Chat */}
      <View className="px-5 mb-3">
        <DigestAIChat
          isOpen={aiChatOpen}
          onToggle={() => setAiChatOpen((v) => !v)}
          onConfigExtracted={handleConfigExtracted}
        />
        {digestConfig && !aiChatOpen && (
          <View className="flex-row items-center justify-center gap-1 mt-1.5">
            <Sparkles size={12} color={COLORS.accent} />
            <Text className="text-accent text-xs uppercase tracking-wider font-semibold">
              AI config · {digestConfig.topics.length} topics · {digestConfig.frequency}
            </Text>
          </View>
        )}
      </View>

      {/* Today's Signal */}
      {currentDigest?.top_summary && (
        <>
          <DigestSection label="Today's Signal" icon={Sparkles} />
          <View className="mx-4 mb-3 bg-accent/5 dark:bg-accent/10 border border-accent/20 rounded-2xl p-4">
            <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
              {currentDigest.top_summary}
            </Text>
          </View>
        </>
      )}

      {/* Category filter pills */}
      <FlatList
        horizontal
        data={userCategories}
        keyExtractor={(c) => c.slug}
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-5 gap-2 pb-3"
        ListHeaderComponent={
          <CategoryPill
            label="All"
            active={activeCategory === null}
            onPress={() => setActiveCategory(null)}
          />
        }
        renderItem={({ item }) => (
          <CategoryPill
            label={item.name}
            emoji={item.emoji}
            active={activeCategory === item.slug}
            onPress={() => setActiveCategory(activeCategory === item.slug ? null : item.slug)}
          />
        )}
      />

      {/* Loading skeletons */}
      {isLoading && (
        <View className="gap-0 pt-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      )}

      {/* Error */}
      {error && (
        <ErrorState
          title="Couldn't load stories"
          message="Lumi couldn't pull today's stories. Pull down to retry."
          onRetry={refetch}
        />
      )}

      {/* Section header for main stories */}
      {!isLoading && mainStories.length > 0 && (
        <>
          <DigestSection label="Most Relevant" icon={Sparkles} />
          {/* Featured story (first item — full card) */}
          {mainStories[0] && (
            <StoryCard story={mainStories[0] as any} variant="featured" userTopics={userTopics} />
          )}
        </>
      )}
    </View>
  );

  const listFooter = (
    <View>
      {/* Emerging Signals */}
      {(emergingFromDigest.length > 0 || emergingStories.length > 0) && (
        <>
          <DigestSection
            label="Emerging Signals"
            icon={TrendingUp}
            description="Early-stage developments worth watching before they go mainstream."
          />
          {emergingFromDigest.map((signal: any, i: number) => (
            <EmergingSignalCard key={`digest-signal-${i}`} signal={signal} isStory={false} />
          ))}
          {emergingStories.map((story) => (
            <EmergingSignalCard
              key={story.id}
              signal={{
                id: story.id,
                title: story.title,
                summary: story.summary ?? "",
                why_it_matters: (story as any).why_it_matters,
                category_hint: (story as any).trend_context,
                confidence_level: (story as any).confidence_level,
              }}
              isStory
            />
          ))}
        </>
      )}

      {/* Connecting the Dots */}
      {crossTopicInsight && (
        <>
          <DigestSection label="Connecting the Dots" icon={Link2} description="How today's stories relate across topics." />
          <CrossTopicInsight insight={crossTopicInsight} />
        </>
      )}

      {/* What to Watch */}
      {takeaways.length > 0 && (
        <>
          <DigestSection label="What to Watch" icon={Zap} description="Risks, opportunities, and upcoming developments to track." />
          <ActionableTakeaway takeaways={takeaways} />
        </>
      )}

      {/* Empty state */}
      {!isLoading && !error && mainStories.length === 0 && (
        <View className="px-5">
          <EmptyState
            icon={FileText}
            title="No stories yet"
            subtitle="Generate your personalized digest now, or check back soon."
          />
          <Pressable
            onPress={handleGenerateDigest}
            disabled={isGenerating}
            className="flex-row items-center justify-center gap-2.5 bg-primary w-full py-4 rounded-2xl mt-4 active:opacity-80 disabled:opacity-50"
          >
            {isGenerating ? (
              <ActivityIndicator size="small" color={COLORS.primaryForeground} />
            ) : (
              <Wand2 size={17} color={COLORS.primaryForeground} />
            )}
            <Text className="text-primary-foreground font-semibold text-base">
              {isGenerating ? "Generating your digest…" : "Generate my digest"}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Pagination footer */}
      {isFetchingNextPage && <PageLoadingSpinner />}

      <View className="h-8" />
    </View>
  );

  // Remaining stories (after featured — passed as FlatList data for virtualization)
  const remainingStories = mainStories.slice(1);

  return (
    <ErrorBoundary>
    <View className="flex-1 bg-background dark:bg-dark-background">
      <FlatList
        data={remainingStories}
        keyExtractor={(item: any) => item.id}
        renderItem={({ item }) => <StoryCard story={item as any} userTopics={userTopics} />}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        showsVerticalScrollIndicator={false}
        windowSize={5}
        maxToRenderPerBatch={10}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => refetch()}
            tintColor={COLORS.primary}
          />
        }
      />
    </View>
    </ErrorBoundary>
  );
}
