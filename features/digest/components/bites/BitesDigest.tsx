import type { ReactNode } from "react";
import { ScrollView, View, Text, RefreshControl } from "react-native";
import { Appear, Unfold } from "@/components/Motion";
import { GenerateButton } from "@/features/digest/components/GenerateButton";
import { useDigestStories } from "@/features/digest/hooks/useDigestStories";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { COLORS } from "@/constants/theme";
import { DigestHook } from "./DigestHook";
import { BiteCard, type BiteStory } from "./BiteCard";
import { QuickBites } from "./QuickBites";
import { MorselFooter } from "./MorselFooter";

interface BitesDigestProps {
  digestIds: string[];
  hookText: string | null | undefined;
  funFact: string | null | undefined;
  funFactSourceUrl?: string | null;
  dateLabel: string;
  greetingText: string;
  subtitle: string;
  toggle: ReactNode;
  /** The story Lumi brings, and its id so it isn't listed twice. */
  bite: ReactNode;
  biteId?: string;
  /** What came of the last digest request, if it needs saying. */
  message: ReactNode;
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
 * story rows for the latest digests so it has why_it_matters / the gist.
 */
export function BitesDigest({
  digestIds,
  hookText,
  funFact,
  funFactSourceUrl,
  dateLabel,
  greetingText,
  subtitle,
  toggle,
  bite,
  biteId,
  message,
  onGenerate,
  isGenerating,
  onRefresh,
  refreshing,
}: BitesDigestProps) {
  const { data: stories, isLoading } = useDigestStories(digestIds);

  const all = (stories ?? []) as BiteStory[];
  const listed = all.filter((s) => s.id !== biteId);
  const lead = listed.slice(0, LEAD_COUNT);
  const quick = listed.slice(LEAD_COUNT);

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

      <Unfold>{bite}</Unfold>

      {/* Style toggle */}
      <View className="px-5 pb-4">{toggle}</View>

      {/* Generate row */}
      <Appear className="px-5 pb-4">
        <GenerateButton
          label="Generate today's Bites"
          hint="Your topics in about 3 minutes"
          busyLabel="Brewing your Bites…"
          isGenerating={isGenerating}
          onPress={onGenerate}
        />
        <Unfold>{message && <Appear className="mt-3">{message}</Appear>}</Unfold>
      </Appear>

      <Unfold>
        {hookText && (
          <Appear index={1}>
            <DigestHook hookText={hookText} />
          </Appear>
        )}
      </Unfold>

      {isLoading ? (
        <PageLoadingSpinner size={96} />
      ) : all.length > 0 ? (
        <>
          {lead.map((story, i) => (
            <Appear key={story.id} index={i + 1}>
              <BiteCard story={story} />
            </Appear>
          ))}
          <Appear index={lead.length + 1}>
            <QuickBites items={quick} />
          </Appear>
          <MorselFooter funFact={funFact} sourceUrl={funFactSourceUrl} />
        </>
      ) : (
        <View className="px-5">
          <EmptyState
            lumi={isGenerating ? "reading" : "sleepy"}
            title="No Bites yet"
            subtitle="Generate today's Bites for a 3-minute digest of your topics."
          />
        </View>
      )}
    </ScrollView>
  );
}
