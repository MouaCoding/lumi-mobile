import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { TrendingUp, Bookmark } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useAppStore } from "@/lib/store";
import { useToggleBookmark } from "@/hooks/useStories";
import { useThemeColors } from "@/hooks/useThemeColors";
import { SHADOWS } from "@/constants/theme";

interface EmergingSignal {
  id?: string;
  title: string;
  summary: string;
  why_it_matters?: string | null;
  category_hint?: string | null;
  confidence_level?: string;
  citations?: { source_name: string; source_url: string }[];
}

interface EmergingSignalCardProps {
  signal: EmergingSignal;
  isStory?: boolean; // true when signal is a full story row (has id, navigable)
}

export function EmergingSignalCard({ signal, isStory }: EmergingSignalCardProps) {
  const router = useRouter();
  const { userId, bookmarks, toggleBookmark } = useAppStore();
  const { iconPrimary } = useThemeColors();
  const isBookmarked = signal.id ? bookmarks.includes(signal.id) : false;
  const toggleMutation = useToggleBookmark(userId);

  const handleBookmark = async (e: any) => {
    e.stopPropagation?.();
    if (!signal.id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(signal.id);
    await toggleMutation.mutateAsync({ storyId: signal.id, bookmarked: isBookmarked });
  };

  const handlePress = () => {
    if (isStory && signal.id) router.push(`/story/${signal.id}`);
  };

  const sourceNames = (signal.citations ?? []).map((c) => c.source_name).slice(0, 2).join(", ");

  return (
    <Pressable
      className={`mx-4 mb-2 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border overflow-hidden ${isStory ? "active:opacity-90" : ""}`}
      style={SHADOWS.soft}
      onPress={handlePress}
      disabled={!isStory}
    >
      <View className="p-4">
        {/* Discovery pill + bookmark */}
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center gap-1.5">
            <TrendingUp size={12} color="#174145" />
            <Text className="text-primary dark:text-teal-lighter text-[10px] font-semibold uppercase tracking-widest">
              {signal.category_hint ? signal.category_hint : "Emerging"}
            </Text>
          </View>
          {isStory && signal.id && (
            <Pressable onPress={handleBookmark} className="p-1 -mr-1">
              <View style={{ opacity: isBookmarked ? 1 : 0.4 }}>
                <Bookmark size={16} color={iconPrimary} fill={isBookmarked ? iconPrimary : "none"} />
              </View>
            </Pressable>
          )}
        </View>

        {/* Title */}
        <Text
          className="text-foreground dark:text-dark-foreground font-medium text-sm leading-snug mb-2"
          numberOfLines={2}
        >
          {signal.title}
        </Text>

        {/* Summary */}
        <Text
          className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed mb-2"
          numberOfLines={3}
        >
          {signal.summary}
        </Text>

        {/* Why it matters */}
        {signal.why_it_matters && (
          <View className="bg-primary/5 dark:bg-primary/10 rounded-lg px-3 py-2 mb-2">
            <Text className="text-primary dark:text-teal-lighter text-xs leading-relaxed" numberOfLines={2}>
              {signal.why_it_matters}
            </Text>
          </View>
        )}

        {/* Sources footer */}
        {sourceNames ? (
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-[10px] mt-1">
            via {sourceNames}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
