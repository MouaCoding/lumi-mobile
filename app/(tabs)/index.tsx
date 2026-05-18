import { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  FlatList,
  RefreshControl,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, FileText, TrendingUp, Link2, Zap } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { useStories, useGlobalImportantStories, useRecentlyViewedStoryIds } from "@/hooks/useStories";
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
import { CATEGORIES } from "@/constants/categories";
import { supabase } from "@/lib/supabase";
import { COLORS } from "@/constants/theme";
import type { DigestConfig } from "@/lib/digest-config-types";

// Categories whose stories increment fatigue (§10)
const CONFLICT_SLUGS = new Set(["politics", "geopolitics", "public_safety", "crime", "conflict"]);

// How many consecutive conflict-heavy stories trigger fatigue increment (§10)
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
  const { preferences, userName, userId, fatigueLevel, incrementFatigue, setFatigueLevel } = useAppStore();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [digestConfig, setDigestConfig] = useState<DigestConfig | null>(null);

  // Load DB preferences (stays in sync after onboarding changes)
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
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });

  const userTopics: string[] =
    dbPrefs?.selected_topics?.length
      ? dbPrefs.selected_topics
      : preferences.topics.length
      ? preferences.topics
      : CATEGORIES.map((c) => c.slug);

  const filteredTopics = activeCategory ? [activeCategory] : userTopics;

  const { data: rawStories, isLoading, error, refetch, isRefetching } = useStories(filteredTopics);
  const { data: digests } = useDigests(userTopics, "daily");

  // §8 gap #6 — global importance override: stories with importance_score > 0.85
  const { data: globalImportantStories } = useGlobalImportantStories(0.85);

  // §3 gap #1 — recently viewed story IDs for deduplication
  const { data: seenIds } = useRecentlyViewedStoryIds(userId);

  // Load and sync personalization scores into Zustand
  useInterestScores();

  // Re-rank with: interest × importance × novelty, plus dedup + global override + fatigue rebalancing
  const rankedStories = useRankedStories(rawStories, {
    seenIds,
    globalStories: globalImportantStories as any,
    fatigueLevel,
  });

  const handleConfigExtracted = useCallback((config: DigestConfig) => {
    setDigestConfig(config);
  }, []);

  const userCategories = CATEGORIES.filter((c) => (userTopics as string[]).includes(c.slug));

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  const currentDigest = digests?.[0] as any;

  // Sort by date newest first, then split by story_type
  const byDate = [...rankedStories].sort(
    (a: any, b: any) =>
      new Date(b.published_at ?? 0).getTime() - new Date(a.published_at ?? 0).getTime()
  );
  const mainStories = byDate.filter((s: any) => (s.story_type ?? "main") === "main");
  const emergingStories = byDate.filter((s: any) => s.story_type === "emerging");

  // Limit to top 4–6 main stories per digest session (§7 section 2)
  const visibleMainStories = mainStories.slice(0, 6);
  const featuredStory = visibleMainStories[0];
  const remainingStories = visibleMainStories.slice(1);

  // Emerging signals from digest metadata (AI-generated, no story IDs)
  const emergingFromDigest: any[] = currentDigest?.emerging_signals ?? [];

  // Cross-topic insight and actionable takeaways
  const crossTopicInsight: string | null = currentDigest?.cross_topic_insights ?? null;
  const takeaways: { label: string; text: string }[] = currentDigest?.actionable_takeaways ?? [];

  // §10 — fatigue detection: track consecutive conflict-heavy stories
  const conflictStreakRef = useRef(0);
  useEffect(() => {
    if (!visibleMainStories.length) return;

    // Count consecutive conflict stories from the top of the ranked list
    let streak = 0;
    for (const s of visibleMainStories) {
      if (CONFLICT_SLUGS.has((s as any).category_slug ?? "")) {
        streak++;
      } else {
        break;
      }
    }
    conflictStreakRef.current = streak;

    if (streak >= FATIGUE_TRIGGER_THRESHOLD) {
      incrementFatigue();
    }

    // §10 — also check if >50% of visible stories have negative/conflict sentiment
    const conflictCount = visibleMainStories.filter(
      (s: any) => CONFLICT_SLUGS.has(s.category_slug ?? ""),
    ).length;
    const conflictRatio = conflictCount / Math.max(visibleMainStories.length, 1);
    if (conflictRatio > 0.5) {
      incrementFatigue();
    }

    // Decay fatigue when the feed is already well-balanced
    if (conflictRatio < 0.2 && fatigueLevel > 0) {
      setFatigueLevel(Math.max(0, fatigueLevel - 0.05));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleMainStories.map((s: any) => s.id).join(",")]);

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={COLORS.primary} />
        }
      >
        {/* ── Header ─────────────────────────────────────────── */}
        <View className="px-5 pt-6 pb-3">
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{dateLabel}</Text>
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground mt-1">
            {greeting(userName)}
          </Text>
          {/* §10 fatigue-adjusted subtitle */}
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-0.5">
            {feedSubtitle(fatigueLevel)}
          </Text>
          {/* Subtle fatigue indicator at high levels */}
          {fatigueLevel >= 0.6 && (
            <View className="mt-2 flex-row items-center gap-1.5 self-start bg-accent/10 px-2.5 py-1 rounded-full">
              <Sparkles size={10} color="#c47c3a" />
              <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider">
                Balanced for you
              </Text>
            </View>
          )}
        </View>

        {/* ── AI Chat ─────────────────────────────────────────── */}
        <View className="px-5 mb-3">
          <DigestAIChat
            isOpen={aiChatOpen}
            onToggle={() => setAiChatOpen((v) => !v)}
            onConfigExtracted={handleConfigExtracted}
          />
          {digestConfig && !aiChatOpen && (
            <View className="flex-row items-center justify-center gap-1 mt-1.5">
              <Sparkles size={12} color="#c47c3a" />
              <Text className="text-accent text-xs uppercase tracking-wider font-semibold">
                AI config · {digestConfig.topics.length} topics · {digestConfig.frequency}
              </Text>
            </View>
          )}
        </View>

        {/* ── Today's Signal (Executive Brief §7 section 1) ──── */}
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

        {/* ── Topic Filter Pills ──────────────────────────────── */}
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

        {/* ── Loading ─────────────────────────────────────────── */}
        {isLoading && (
          <View className="gap-0 pt-2">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        )}

        {/* ── Error ───────────────────────────────────────────── */}
        {error && (
          <ErrorState
            title="Couldn't load stories"
            message="Lumi couldn't pull today's stories. Pull down to retry."
            onRetry={refetch}
          />
        )}

        {/* ── Section 1: Most Relevant Stories (§7 section 2) ── */}
        {!isLoading && mainStories.length > 0 && (
          <>
            <DigestSection label="Most Relevant" icon={Sparkles} />
            {featuredStory && <StoryCard story={featuredStory as any} variant="featured" />}
            {remainingStories.map((story) => (
              <StoryCard key={story.id} story={story as any} />
            ))}
          </>
        )}

        {/* ── Section 2: Emerging Signals (§7 section 3) ──────── */}
        {(emergingFromDigest.length > 0 || emergingStories.length > 0) && (
          <>
            <DigestSection
              label="Emerging Signals"
              icon={TrendingUp}
              description="Early-stage developments worth watching before they go mainstream."
            />
            {emergingFromDigest.map((signal: any, i: number) => (
              <EmergingSignalCard
                key={`digest-signal-${i}`}
                signal={signal}
                isStory={false}
              />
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

        {/* ── Section 3: Connecting the Dots (§7 section 4) ──── */}
        {crossTopicInsight && (
          <>
            <DigestSection
              label="Connecting the Dots"
              icon={Link2}
              description="How today's stories relate across topics."
            />
            <CrossTopicInsight insight={crossTopicInsight} />
          </>
        )}

        {/* ── Section 4: What to Watch (§7 actionable takeaways) */}
        {takeaways.length > 0 && (
          <>
            <DigestSection
              label="What to Watch"
              icon={Zap}
              description="Risks, opportunities, and upcoming developments to track."
            />
            <ActionableTakeaway takeaways={takeaways} />
          </>
        )}

        {/* ── Empty state ──────────────────────────────────────── */}
        {!isLoading && !error && mainStories.length === 0 && (
          <EmptyState
            icon={FileText}
            title="No stories yet"
            subtitle="Use the Ask Lumi chat above to generate your first digest, or check back soon."
          />
        )}

        <View className="h-8" />
      </ScrollView>
    </View>
  );
}
