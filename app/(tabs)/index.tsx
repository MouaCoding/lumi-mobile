import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
} from "react-native";
import { Binoculars, Eye, Graph, Newspaper, Scales, Star } from "@/components/icons";
import { Appear, Unfold } from "@/components/Motion";
import { useAppStore } from "@/lib/store";
import { useStoriesInfinite, useGlobalImportantStories, useRecentlyViewedStoryIds } from "@/features/digest/hooks/useStoriesInfinite";
import { useDigests } from "@/features/digest/hooks/useDigests";
import { useInterestScores, useRankedStories } from "@/features/digest/hooks/ranking";
import {
  FATIGUE_CAP_THRESHOLD,
  FATIGUE_OVERRIDE_THRESHOLD,
  GLOBAL_IMPORTANCE_THRESHOLD,
} from "@/features/digest/constants/ranking";
import { useLumiBite } from "@/features/digest/hooks/useLumiBite";
import { LumiBite } from "@/features/digest/components/LumiBite";
import { StoryCard } from "@/features/digest/components/StoryCard";
import { SkeletonCard } from "@/features/digest/components/SkeletonCard";
import { CategoryPill } from "@/features/digest/components/CategoryPill";
import { DigestAIChat } from "@/features/chat/components/DigestAIChat";
import { GenerateButton } from "@/features/digest/components/GenerateButton";
import { DigestSection } from "@/features/digest/components/DigestSection";
import { EmergingSignalCard } from "@/features/digest/components/EmergingSignalCard";
import { ActionableTakeaway } from "@/features/digest/components/ActionableTakeaway";
import { latestDigests } from "@/features/digest/lib/latestDigests";
import { refreshFeed } from "@/features/digest/lib/refreshFeed";
import { parseEmergingSignals, parseTakeaways } from "@/features/digest/types/digestJson";
import { CrossTopicInsight } from "@/features/digest/components/CrossTopicInsight";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { EndNote } from "@/components/ui/EndNote";
import { ErrorState } from "@/components/ui/ErrorState";
import { LumiAlert } from "@/components/ui/LumiAlert";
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
  if (fatigue >= FATIGUE_OVERRIDE_THRESHOLD) return "A calmer mix today, without the conflict news.";
  if (fatigue >= FATIGUE_CAP_THRESHOLD) return "Less conflict news than usual today.";
  return "Your digest is ready.";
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
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useStoriesInfinite(filteredTopics);

  const rawStories = useMemo(
    () => infiniteData?.pages.flatMap((page) => page.items) ?? [],
    [infiniteData],
  );

  // Daily wins when both are on; weekly only when daily is off.
  const digestType = preferences.dailyDigest || !preferences.weeklyDeepDive ? "daily" : "weekly";
  const { data: digests } = useDigests(userTopics, digestType);
  const { data: globalImportantStories } = useGlobalImportantStories(GLOBAL_IMPORTANCE_THRESHOLD);
  const { data: seenIds, isLoading: isHistoryLoading } = useRecentlyViewedStoryIds(userId);

  const { isLoading: areInterestsLoading } = useInterestScores();

  const rankedStories = useRankedStories(rawStories, {
    seenIds,
    globalStories: globalImportantStories,
    fatigueLevel,
  });

  const { generate, isGenerating, error: generateError } = useGenerateDigest();

  const handleGenerateDigest = useCallback(() => {
    generate(userTopics, {
      tone: normalizeTone(preferences.tone),
      digestType,
      userTopics,
      style: preferences.digestStyle,
    });
  }, [generate, userTopics, preferences.tone, digestType, preferences.digestStyle]);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refreshFeed();
    setIsRefreshing(false);
  }, []);

  // Onboarding ends here instead of on a waiting screen: today's stories are
  // already readable while the user's first digest is generated.
  const needsFirstDigest = useAppStore((s) => s.needsFirstDigest);
  const setNeedsFirstDigest = useAppStore((s) => s.setNeedsFirstDigest);
  useEffect(() => {
    if (!needsFirstDigest) return;
    setNeedsFirstDigest(false);
    generate(userTopics, {
      tone: normalizeTone(preferences.tone),
      digestType,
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
  const latest = useMemo(() => latestDigests(digests ?? []), [digests]);
  const currentDigest = latest[0];
  const summaries = latest.filter((d) => d.top_summary);
  const digestIds = useMemo(() => latest.map((d) => d.id), [latest]);

  // Stories are already ordered by personalization + importance + fatigue
  // rebalancing (useRankedStories) — the "Most Relevant" section header means
  // what it says. A prior version re-sorted this list by published_at right
  // after, which silently discarded all of that ranking.
  const mainStories = useMemo(
    () => rankedStories.filter((s) => (s.story_type ?? "main") === "main"),
    [rankedStories],
  );
  const { bite, finish: finishBite } = useLumiBite(
    mainStories,
    userTopics,
    !isLoading && !isHistoryLoading && !areInterestsLoading,
  );
  const listedStories = useMemo(
    () => mainStories.filter((s) => s.id !== bite?.id),
    [mainStories, bite?.id],
  );
  const emergingStories = useMemo(
    () => rankedStories.filter((s) => s.story_type === "emerging"),
    [rankedStories],
  );
  const emergingFromDigest = latest.flatMap((d) => parseEmergingSignals(d.emerging_signals)).slice(0, 4);
  const crossTopicInsight = latest.find((d) => d.cross_topic_insights)?.cross_topic_insights;
  const takeaways = latest.flatMap((d) => parseTakeaways(d.actionable_takeaways)).slice(0, 4);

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

  const biteCard = bite && <LumiBite story={bite} onFinish={finishBite} />;
  const generateMessage = generateError && (
    <LumiAlert tone={generateError.tone} message={generateError.message} />
  );

  // RFC-013: Bites is a compact daily view rendered in place of the standard
  // feed. All hooks above run unconditionally before this branch.
  if (preferences.digestStyle === "bites") {
    const morsel = latest.find((d) => d.fun_fact);
    return (
      <ErrorBoundary>
        <View className="flex-1 bg-background dark:bg-dark-background">
          <BitesDigest
            digestIds={digestIds}
            hookText={latest.find((d) => d.hook_text)?.hook_text}
            funFact={morsel?.fun_fact}
            funFactSourceUrl={morsel?.fun_fact_source_url}
            dateLabel={dateLabel}
            greetingText={greeting(userName)}
            subtitle={feedSubtitle(fatigueLevel, isGenerating, isCurrent(currentDigest?.digest_date))}
            toggle={<BitesToggle value={preferences.digestStyle} onChange={handleStyleChange} />}
            bite={biteCard}
            biteId={bite?.id}
            message={generateMessage}
            onGenerate={handleGenerateDigest}
            isGenerating={isGenerating}
            onRefresh={handleRefresh}
            refreshing={isRefreshing}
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
            <Scales size={12} weight="fill" color={COLORS.accent} />
            <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider">
              Balanced for you
            </Text>
          </View>
        )}
      </View>

      <Unfold>{biteCard}</Unfold>

      {/* Daily digest style toggle (RFC-013) */}
      <View className="px-5 pb-4">
        <BitesToggle value={preferences.digestStyle} onChange={handleStyleChange} />
      </View>

      {/* Generate digest — full-width action row */}
      <Appear className="px-5 pb-4">
        <GenerateButton
          label="Generate digest"
          hint="Written by AI from today's stories"
          busyLabel="Generating your digest…"
          isGenerating={isGenerating}
          onPress={handleGenerateDigest}
        />
        <Unfold>
          {generateMessage && <Appear className="mt-3">{generateMessage}</Appear>}
        </Unfold>
      </Appear>

      {/* AI Chat */}
      <Appear index={1} className="px-5 mb-3">
        <DigestAIChat
          isOpen={aiChatOpen}
          onToggle={() => setAiChatOpen((v) => !v)}
        />
      </Appear>

      {/* Today's Signal */}
      <Unfold>
        {summaries.length > 0 && (
          <>
            <DigestSection label="Today's Signal" icon={Newspaper} />
            {summaries.map((digest, i) => (
              <Appear
                key={digest.id}
                index={i + 2}
                className="mx-4 mb-3 bg-accent/5 dark:bg-accent/10 border border-accent/20 rounded-2xl p-4"
              >
                {summaries.length > 1 && (
                  <Text className="text-accent-dark dark:text-accent-light text-xs font-semibold mb-1">
                    {CATEGORIES.find((c) => c.slug === digest.category_slug)?.name}
                  </Text>
                )}
                <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
                  {digest.top_summary}
                </Text>
              </Appear>
            ))}
          </>
        )}
      </Unfold>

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
            icon={item.icon}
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
          message="Check your connection and try again."
          onRetry={() => refetch()}
        />
      )}

      {/* Section header for main stories */}
      {!isLoading && listedStories.length > 0 && (
        <>
          <DigestSection label="Most Relevant" icon={Star} />
          {/* Featured story (first item — full card) */}
          <Appear key={listedStories[0].id}>
            <StoryCard story={listedStories[0]} variant="featured" userTopics={userTopics} />
          </Appear>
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
            icon={Binoculars}
            description="Stories that are only starting to get attention."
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
          <DigestSection label="Connecting the Dots" icon={Graph} description="How today's stories relate across topics." />
          <CrossTopicInsight insight={crossTopicInsight} />
        </>
      )}

      {/* What to Watch */}
      {takeaways.length > 0 && (
        <>
          <DigestSection label="What to Watch" icon={Eye} description="What could happen next in these stories." />
          <ActionableTakeaway takeaways={takeaways} />
        </>
      )}

      {/* Empty state */}
      {!isLoading && !error && mainStories.length === 0 && (
        <View className="px-5">
          <EmptyState
            lumi={isGenerating ? "reading" : "sleepy"}
            title="No stories yet"
            subtitle="Make a digest now, or check back later."
          />
          <Button label="Generate my digest" onPress={handleGenerateDigest} loading={isGenerating} />
        </View>
      )}

      {/* Pagination footer */}
      {isFetchingNextPage && <PageLoadingSpinner />}
      {!isLoading && !hasNextPage && mainStories.length > 0 && (
        <EndNote message="That's all your news for now." />
      )}

      <View className="h-8" />
    </View>
  );

  // Remaining stories (after featured — passed as FlatList data for virtualization)
  const remainingStories = listedStories.slice(1);

  return (
    <ErrorBoundary>
    <View className="flex-1 bg-background dark:bg-dark-background">
      <FlatList
        data={remainingStories}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <Appear index={index + 1} once={`feed-${item.id}`}>
            <StoryCard story={item} userTopics={userTopics} />
          </Appear>
        )}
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
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
          />
        }
      />
    </View>
    </ErrorBoundary>
  );
}
