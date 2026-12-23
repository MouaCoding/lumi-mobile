import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  FlatList,
  RefreshControl,
} from "react-native";
import { Sparkles, FileText, TrendingUp, Link2, Zap, Wand2 } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { useStoriesInfinite, useGlobalImportantStories, useRecentlyViewedStoryIds } from "@/features/digest/hooks/useStoriesInfinite";
import { useDigests } from "@/features/digest/hooks/useDigests";
import { useInterestScores, useRankedStories } from "@/features/digest/hooks/ranking";
import {
  FATIGUE_CAP_THRESHOLD,
  FATIGUE_OVERRIDE_THRESHOLD,
  GLOBAL_IMPORTANCE_THRESHOLD,
} from "@/features/digest/constants/ranking";
import { StoryCard } from "@/features/digest/components/StoryCard";
import { SkeletonCard } from "@/features/digest/components/SkeletonCard";
import { CategoryPill } from "@/features/digest/components/CategoryPill";
import { DigestAIChat } from "@/features/chat/components/DigestAIChat";
import { DigestSection } from "@/features/digest/components/DigestSection";
import { EmergingSignalCard } from "@/features/digest/components/EmergingSignalCard";
import { ActionableTakeaway } from "@/features/digest/components/ActionableTakeaway";
import { parseEmergingSignals, parseTakeaways } from "@/features/digest/types/digestJson";
import { CrossTopicInsight } from "@/features/digest/components/CrossTopicInsight";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CATEGORIES, type CategorySlug } from "@/constants/categories";
import { COLORS } from "@/constants/theme";
import type { DigestStyle } from "@/features/digest/types/digestConfig";
import { useGenerateDigest } from "@/features/digest/hooks/useGenerateDigest";
import { normalizeTone } from "@/features/preferences/lib/userPreferences";
import { useSavePreferences } from "@/features/preferences/hooks/useSavePreferences";
import { BitesToggle } from "@/features/digest/components/bites/BitesToggle";
import { BitesDigest } from "@/features/digest/components/bites/BitesDigest";

// Categories whose stories increment fatigue (§10)
const CONFLICT_SLUGS = new Set(["politics", "geopolitics", "public_safety", "crime", "conflict"]);
const FATIGUE_TRIGGER_THRESHOLD = 3;

function greeting(name?: string) {
  const h = new Date().getHours();
  const time = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return name ? `${time}, ${name.split(" ")[0]}` : time;
}

/** A digest counts as current for two days, which also absorbs time zones. */
function isCurrent(digestDate: string | undefined): boolean {
  return !!digestDate && Date.now() - Date.parse(digestDate) < 48 * 3_600_000;
}

function feedSubtitle(fatigue: number, isGenerating: boolean, hasDigest: boolean): string {
  if (isGenerating) return "Your digest is on its way.";
  if (!hasDigest) return "Your personalized news, in one place.";
  if (fatigue >= FATIGUE_OVERRIDE_THRESHOLD) return "Curated for clarity — lighter signal today.";
  if (fatigue >= FATIGUE_CAP_THRESHOLD) return "Here's what actually matters today — curated for clarity.";
  return "Your personalized signal digest is ready.";
}

export default function FeedScreen() {
  const preferences = useAppStore((s) => s.preferences);
  const userName = useAppStore((s) => s.userName);
  const userId = useAppStore((s) => s.userId);
  const fatigueLevel = useAppStore((s) => s.fatigueLevel);
  const incrementFatigue = useAppStore((s) => s.incrementFatigue);
  const setFatigueLevel = useAppStore((s) => s.setFatigueLevel);
  const { save: savePreferences } = useSavePreferences();

  const [activeCategory, setActiveCategory] = useState<CategorySlug | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);

  // AuthGate blocks navigation into this screen until useAuth's sync completes
  // (isProfileSynced), so preferences.topics is already hydrated from the DB
  // by the time this mounts — no separate Supabase round-trip needed here.
  const userTopics: CategorySlug[] = preferences.topics.length
    ? preferences.topics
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

  const rawStories = useMemo(
    () => infiniteData?.pages.flatMap((page) => page.items) ?? [],
    [infiniteData],
  );

  const { data: digests } = useDigests(userTopics, "daily");
  const { data: globalImportantStories } = useGlobalImportantStories(GLOBAL_IMPORTANCE_THRESHOLD);
  const { data: seenIds } = useRecentlyViewedStoryIds(userId);

  useInterestScores();

  const rankedStories = useRankedStories(rawStories, {
    seenIds,
    globalStories: globalImportantStories,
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

  // Onboarding ends here instead of on a waiting screen: today's stories are
  // already readable while the user's first digest is generated.
  const needsFirstDigest = useAppStore((s) => s.needsFirstDigest);
  const setNeedsFirstDigest = useAppStore((s) => s.setNeedsFirstDigest);
  useEffect(() => {
    if (!needsFirstDigest) return;
    setNeedsFirstDigest(false);
    generate(userTopics.slice(0, 1), {
      tone: normalizeTone(preferences.tone),
      userTopics,
      isFirstDigest: true,
    });
    // Runs once per completed onboarding; the flag is the only trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsFirstDigest]);

  // Switch daily digest style (RFC-013).
  const handleStyleChange = useCallback(
    (style: DigestStyle) => {
      savePreferences({ digestStyle: style });
    },
    [savePreferences],
  );

  const userCategories = useMemo(
    () => CATEGORIES.filter((c) => userTopics.includes(c.slug)),
    [userTopics],
  );
  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });
  const currentDigest = digests?.[0];

  // Stories are already ordered by personalization + importance + fatigue
  // rebalancing (useRankedStories) — the "Most Relevant" section header means
  // what it says. A prior version re-sorted this list by published_at right
  // after, which silently discarded all of that ranking.
  const mainStories = useMemo(
    () => rankedStories.filter((s) => (s.story_type ?? "main") === "main"),
    [rankedStories],
  );
  const emergingStories = useMemo(
    () => rankedStories.filter((s) => s.story_type === "emerging"),
    [rankedStories],
  );
  const emergingFromDigest = parseEmergingSignals(currentDigest?.emerging_signals);
  const crossTopicInsight: string | null = currentDigest?.cross_topic_insights ?? null;
  const takeaways = parseTakeaways(currentDigest?.actionable_takeaways);

  const visibleMainIds = useMemo(
    () => mainStories.slice(0, 6).map((s) => s.id).join(","),
    [mainStories],
  );
  const conflictStreakRef = useRef(0);
  useEffect(() => {
    const visible = mainStories.slice(0, 6);
    if (!visible.length) return;
    let streak = 0;
    for (const s of visible) {
      if (CONFLICT_SLUGS.has(s.category_slug ?? "")) streak++;
      else break;
    }
    conflictStreakRef.current = streak;
    if (streak >= FATIGUE_TRIGGER_THRESHOLD) incrementFatigue();
    const conflictCount = visible.filter((s) => CONFLICT_SLUGS.has(s.category_slug ?? "")).length;
    const conflictRatio = conflictCount / Math.max(visible.length, 1);
    if (conflictRatio > 0.5) incrementFatigue();
    if (conflictRatio < 0.2 && fatigueLevel > 0) setFatigueLevel(Math.max(0, fatigueLevel - 0.05));
    // visibleMainIds is a stable string summarizing which stories are visible;
    // it's the real dependency (avoids recomputing on every unrelated render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleMainIds]);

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
            subtitle={feedSubtitle(fatigueLevel, isGenerating, isCurrent(currentDigest?.digest_date))}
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
          {feedSubtitle(fatigueLevel, isGenerating, isCurrent(currentDigest?.digest_date))}
        </Text>
        {fatigueLevel >= FATIGUE_CAP_THRESHOLD && (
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
        />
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
          onRetry={() => refetch()}
        />
      )}

      {/* Section header for main stories */}
      {!isLoading && mainStories.length > 0 && (
        <>
          <DigestSection label="Most Relevant" icon={Sparkles} />
          {/* Featured story (first item — full card) */}
          {mainStories[0] && (
            <StoryCard story={mainStories[0]} variant="featured" userTopics={userTopics} />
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
          {emergingFromDigest.map((signal, i) => (
            <EmergingSignalCard key={`digest-signal-${i}`} signal={signal} isStory={false} />
          ))}
          {emergingStories.map((story) => (
            <EmergingSignalCard
              key={story.id}
              // No why_it_matters: STORY_LIST_COLUMNS deliberately omits it as a
              // heavy detail-only field, so these feed rows never carry it. This
              // previously read `(story as any).why_it_matters`, which was always
              // undefined — the cast made tsc accept a column that is not fetched.
              // Restoring the copy means fetching it for the emerging subset, not
              // widening the projection for every story in the feed.
              signal={{
                id: story.id,
                title: story.title,
                summary: story.summary ?? "",
                category_hint: story.trend_context,
                confidence_level: story.confidence_level,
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
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <StoryCard story={item} userTopics={userTopics} />}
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
            onRefresh={() => {
              refetch();
            }}
            tintColor={COLORS.primary}
          />
        }
      />
    </View>
    </ErrorBoundary>
  );
}
