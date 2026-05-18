import { Pressable, View, Text, Linking } from "react-native";
import { COLORS } from "@/constants/theme";

type ReliabilityTier = "vetted" | "mixed" | "unrated";

interface SourceBadgeProps {
  name: string;
  url?: string;
  citationCount?: number;
  reliability?: ReliabilityTier;
}

const RELIABILITY_COLORS: Record<ReliabilityTier, string> = {
  vetted: COLORS.success,
  mixed: COLORS.warning,
  unrated: COLORS.mutedForeground,
};

export function SourceBadge({ name, url, citationCount, reliability = "unrated" }: SourceBadgeProps) {
  const handlePress = () => {
    if (url) Linking.openURL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
  };

  const dot = (
    <View
      style={{
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: RELIABILITY_COLORS[reliability],
        marginRight: 4,
      }}
    />
  );

  const content = (
    <View className="flex-row items-center bg-card dark:bg-dark-card border border-border dark:border-dark-border px-3 py-1 rounded-full">
      {dot}
      <Text className="text-citation text-xs font-medium">
        {name}
        {citationCount != null && citationCount > 1 ? ` · ${citationCount} cites` : ""}
      </Text>
    </View>
  );

  if (url) {
    return (
      <Pressable onPress={handlePress} className="active:opacity-70">
        {content}
      </Pressable>
    );
  }

  return content;
}
