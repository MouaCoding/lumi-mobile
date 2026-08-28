import type { ReactNode } from "react";
import { ScrollView, View, Text, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { Sparkles, FileText } from "lucide-react-native";
import { useDigestStories } from "@/features/digest/hooks/useDigestStories";
import { useThemeColors } from "@/hooks/useThemeColors";
import { EmptyState } from "@/components/ui/EmptyState";
import { COLORS } from "@/constants/theme";
import { DigestHook } from "./DigestHook";
import { BiteCard, type BiteStory } from "./BiteCard";
import { QuickBites } from "./QuickBites";
import { MorselFooter } from "./MorselFooter";

interface BitesDigestProps {
  digestId?: string;
  hookText: string | null | undefined;
  funFact: string | null | undefined;
  funFactSourceUrl?: string | null;
  dateLabel: string;
  greetingText: string;
  subtitle: string;
  toggle: ReactNode;
  onGenerate: () => void;
  isGenerating: boolean;
  onRefresh: () => void;
  refreshing: boolean;
}

// How many stories lead as full BiteCards before the rest become quick-hits.
const LEAD_COUNT = 3;

/**
 * Compact "Bites" daily digest view (RFC-013): hook → lead BiteCards →
 * "Also worth a bite" quick-hits → "Today's morsel" fun fact. Reads the full
 * story rows for the current digest so it has why_it_matters / the gist.
 */
export function BitesDigest({
  digestId,
  hookText,
  funFact,
  funFactSourceUrl,
  dateLabel,
  greetingText,
  subtitle,
  toggle,
  onGenerate,
  isGenerating,
  onRefresh,
  refreshing,
}: BitesDigestProps) {
  const { iconPrimary } = useThemeColors();
  const { data: stories, isLoading } = useDigestStories(digestId);

  const all = (stories ?? []) as BiteStory[];
  const lead = all.slice(0, LEAD_COUNT);
  const quick = all.slice(LEAD_COUNT);

  return (
    <ScrollView
      className="flex-1 bg-background dark:bg-dark-background"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
      }
    >
      {/* Header */}
      <View className="px-5 pt-6 pb-3">
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
          {dateLabel}
        </Text>
        <Text className="text-3xl font-display text-primary dark:text-dark-foreground mt-1">
          {greetingText}
        </Text>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-0.5">
          {subtitle}
        </Text>
      </View>

      {/* Style toggle */}
      <View className="px-5 pb-4">{toggle}</View>

      {/* Generate row */}
      <View className="px-5 pb-4">
        <Pressable
          onPress={onGenerate}
          disabled={isGenerating}
          className="flex-row items-center justify-center gap-2 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3 active:opacity-70 disabled:opacity-50"
        >
          {isGenerating ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Sparkles size={15} color={iconPrimary} />
          )}
          <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
            {isGenerating ? "Brewing your Bites…" : "Generate today's Bites"}
          </Text>
        </Pressable>
      </View>

      <DigestHook hookText={hookText} />

      {isLoading ? (
        <View className="py-10 items-center">
          <ActivityIndicator color={COLORS.primary} />
        </View>
      ) : lead.length > 0 ? (
        <>
          {lead.map((story) => (
            <BiteCard key={story.id} story={story} />
          ))}
          <QuickBites items={quick} />
          <MorselFooter funFact={funFact} sourceUrl={funFactSourceUrl} />
        </>
      ) : (
        <View className="px-5">
          <EmptyState
            icon={FileText}
            title="No Bites yet"
            subtitle="Tap “Generate today's Bites” to brew a quick, ~3-minute digest from your topics."
          />
        </View>
      )}
    </ScrollView>
  );
}
