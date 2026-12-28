import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ArrowUpRight } from "@/components/icons";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { CATEGORIES } from "@/constants/categories";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface BiteStory {
  id: string;
  title: string;
  summary: string | null;
  bullet_summary?: string[] | null;
  why_it_matters?: string | null;
  category_slug?: string | null;
  read_time_minutes?: number | null;
}

interface BiteCardProps {
  story: BiteStory;
}

/**
 * Compact story card for Bites mode (RFC-013): headline → "The Gist" → why it
 * matters. Tapping opens the full story detail (with citations) at /story/[id].
 */
export function BiteCard({ story }: BiteCardProps) {
  const router = useRouter();
  const { iconMuted } = useThemeColors();
  const topic = CATEGORIES.find((c) => c.slug === story.category_slug);

  // "The Gist" — prefer the first key-takeaway bullet; fall back to the summary.
  const gist = story.bullet_summary?.[0] ?? story.summary ?? "";

  const onPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/story/[id]", params: { id: story.id } });
  };

  return (
    <Pressable
      onPress={onPress}
      className="mx-5 mb-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4 active:opacity-70"
    >
      <View className="flex-row items-start justify-between gap-2 mb-1.5">
        <View className="flex-row items-center gap-1.5 flex-1">
          {story.category_slug ? (
            <View className="flex-row items-center gap-1.5">
              {topic && <TwoToneIcon icon={topic.icon} size={18} />}
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs font-medium uppercase tracking-wider">
                {topic?.name ?? story.category_slug}
              </Text>
            </View>
          ) : null}
          {story.read_time_minutes ? (
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-[11px]">
              {story.read_time_minutes} min
            </Text>
          ) : null}
        </View>
        <ArrowUpRight size={16} color={iconMuted} />
      </View>

      <Text className="text-foreground dark:text-dark-foreground font-semibold text-base leading-snug">
        {story.title}
      </Text>

      {gist ? (
        <View className="mt-2">
          <Text className="text-accent text-[10px] font-semibold uppercase tracking-wider mb-0.5">
            The Gist
          </Text>
          <Text
            className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed"
            numberOfLines={2}
          >
            {gist}
          </Text>
        </View>
      ) : null}

      {story.why_it_matters ? (
        <View className="mt-2.5 border-t border-border dark:border-dark-border pt-2.5">
          <Text className="text-primary dark:text-teal-lighter text-[10px] font-semibold uppercase tracking-wider mb-0.5">
            Why it matters
          </Text>
          <Text
            className="text-foreground/80 dark:text-dark-foreground/80 text-sm leading-relaxed"
            numberOfLines={2}
          >
            {story.why_it_matters}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
