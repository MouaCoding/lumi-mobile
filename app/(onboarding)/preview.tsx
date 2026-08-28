import { useState, useEffect } from "react";
import { View, Text, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sparkles, FileText } from "lucide-react-native";
import * as Sentry from "@sentry/react-native";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { normalizeChannels, normalizeTone, normalizeTopics } from "@/features/preferences/lib/userPreferences";
import { useThemeColors } from "@/hooks/useThemeColors";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

interface PreviewStory {
  id: string;
  title: string;
  summary: string | null;
  category_slug: string | null;
  read_time_minutes: number | null;
}

export default function PreviewScreen() {
  const router = useRouter();
  const { userId, preferences, setOnboardingComplete } = useAppStore();
  const { iconPrimary, iconAccent } = useThemeColors();
  const [generating, setGenerating] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [previewStories, setPreviewStories] = useState<PreviewStory[]>([]);
  const [digestSummary, setDigestSummary] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);

  useEffect(() => {
    generateFirstDigest();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateFirstDigest = async () => {
    setGenerating(true);
    try {
      const topics = normalizeTopics(preferences.topics.length ? preferences.topics : ["ai"]);
      const firstTopic = topics[0] || "ai";

      await supabase.functions.invoke("generate-digest", {
        body: {
          category_slug: firstTopic,
          digest_type: "daily",
          user_tone: normalizeTone(preferences.tone),
        },
      });

      const { data: digests } = await supabase
        .from("digests")
        .select("id, top_summary, category_slug")
        .eq("category_slug", firstTopic)
        .eq("digest_type", "daily")
        .not("published_at", "is", null)
        .order("digest_date", { ascending: false })
        .limit(1);

      if (digests?.length) {
        setDigestSummary(digests[0].top_summary);

        const { data: digestStories } = await supabase
          .from("digest_stories")
          .select("story:stories(id, title, summary, category_slug, read_time_minutes)")
          .eq("digest_id", digests[0].id)
          .order("display_order")
          .limit(5);

        if (digestStories?.length) {
          const stories = digestStories
            .map((ds) => ds.story)
            .filter(Boolean)
            .flat() as PreviewStory[];
          setPreviewStories(stories);
        }
      }
    } catch {
      // Non-fatal — user can still complete onboarding
    } finally {
      setGenerating(false);
      setGenerated(true);
    }
  };

  const handleComplete = async () => {
    if (completing) return;
    setCompleting(true);
    try {
      if (userId) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const topics = normalizeTopics(preferences.topics);
        const dbChannels = normalizeChannels(preferences.channels);

        const { error } = await supabase.rpc("complete_onboarding", {
          _topics: topics,
          _tone: normalizeTone(preferences.tone),
          _delivery_time: preferences.deliveryTime || "08:00",
          _channels: dbChannels,
          _daily: preferences.dailyDigest,
          _weekly: preferences.weeklyDeepDive,
          _timezone: tz,
          _digest_config: null,
        });

        if (error) {
          Sentry.captureException(error, { extra: { step: "complete_onboarding_rpc" } });

          const { error: fallbackError } = await supabase
            .from("profiles")
            .update({ onboarding_completed: true, onboarding_step: 5 })
            .eq("id", userId);

          if (fallbackError) {
            // Both paths failed — the DB still thinks onboarding is incomplete.
            // Surface this rather than silently advancing to a mismatched local
            // state (docs/ENGINEERING_AUDIT.md §12): the user can retry, and if
            // they don't, AuthGate correctly routes them back here next launch.
            Sentry.captureException(fallbackError, { extra: { step: "complete_onboarding_fallback" } });
            setCompleting(false);
            Alert.alert(
              "Couldn't finish setup",
              "Please check your connection and try again.",
            );
            return;
          }
        }
      }
    } catch (err) {
      Sentry.captureException(err, { extra: { step: "complete_onboarding_unexpected" } });
      setCompleting(false);
      Alert.alert("Couldn't finish setup", "Please check your connection and try again.");
      return;
    }

    setOnboardingComplete(true);
    router.replace("/(tabs)");
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={5} totalSteps={5} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-36"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View className="pt-8 pb-6 items-center gap-4">
          <LumiAnimation
            state={generating ? "orb-loading" : "success"}
            size={80}
          />
          <View className="items-center">
            <Text className="text-3xl font-display text-primary dark:text-dark-foreground text-center leading-tight">
              Your Radiant{"\n"}Morning.
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-center text-sm leading-relaxed">
              {generating
                ? "Lumi is generating your first personalized digest…"
                : previewStories.length > 0
                ? "Here's a preview of your curated morning digest."
                : "Your digest is being prepared."}
            </Text>
          </View>
        </View>

        {generating ? (
          <View className="items-center py-6 gap-4">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm text-center">
              Curating stories from your selected topics…
            </Text>
            <View className="flex-row flex-wrap gap-2 justify-center">
              {preferences.topics.map((topic) => (
                <View key={topic} className="bg-accent/10 px-3 py-1 rounded-full">
                  <Text className="text-accent text-xs font-semibold uppercase tracking-wider">
                    {topic}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <>
            {digestSummary && (
              <View className="bg-accent/5 border border-accent/20 rounded-2xl p-4 mb-5">
                <View className="flex-row items-center gap-2 mb-2">
                  <Sparkles size={14} color={iconAccent} />
                  <Text className="text-accent text-xs font-semibold uppercase tracking-wider">
                    {"Today's Summary"}
                  </Text>
                </View>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed">
                  {digestSummary}
                </Text>
              </View>
            )}

            {previewStories.length > 0 ? (
              <View className="gap-3">
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs uppercase tracking-wider font-semibold">
                  Your Stories
                </Text>
                {previewStories.map((story) => (
                  <Card key={story.id}>
                    {story.category_slug && (
                      <View className="flex-row items-center gap-1.5 mb-2">
                        <View className="bg-accent/10 px-2 py-0.5 rounded-full">
                          <Text className="text-accent text-xs font-semibold uppercase tracking-wider">
                            {story.category_slug}
                          </Text>
                        </View>
                        {story.read_time_minutes && (
                          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                            {story.read_time_minutes} min
                          </Text>
                        )}
                      </View>
                    )}
                    <Text className="text-foreground dark:text-dark-foreground font-semibold text-base leading-snug">
                      {story.title}
                    </Text>
                    {story.summary && (
                      <Text
                        className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-1.5 leading-relaxed"
                        numberOfLines={2}
                      >
                        {story.summary}
                      </Text>
                    )}
                  </Card>
                ))}
              </View>
            ) : generated ? (
              <EmptyState
                icon={FileText}
                title="Your digest is being prepared"
                subtitle="Lumi is gathering stories from your topics. Your first full digest will arrive at your scheduled time."
              />
            ) : null}

            <View className="bg-primary/5 dark:bg-primary/15 border border-primary/20 dark:border-primary/30 rounded-2xl p-4 mt-5">
              <View className="flex-row items-center gap-2 mb-1.5">
                <Sparkles size={14} color={iconPrimary} />
                <Text className="text-primary dark:text-teal-lighter font-semibold text-sm">{"Lumi's Note"}</Text>
              </View>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm italic leading-relaxed">
                {previewStories.length > 0
                  ? `"Here's your first digest with ${previewStories.length} ${previewStories.length === 1 ? "story" : "stories"}! I'll keep curating based on your preferences and feedback."`
                  : `"I'm ready to start curating for you. Your first digest will be grounded in trusted sources with full citations. Let's begin this journey together."`}
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 px-6 pb-10 pt-4 bg-background dark:bg-dark-background border-t border-border dark:border-dark-border">
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-xs uppercase tracking-wider mb-3">
          {generating ? "Generating your digest…" : "Ready to start your journey?"}
        </Text>
        <Button
          label={generating ? "Please wait…" : "Generate my first digest ✦"}
          onPress={handleComplete}
          loading={completing}
          disabled={generating}
        />
      </View>
    </SafeAreaView>
  );
}
