import { View, Text } from "react-native";
import { Graph } from "@/components/icons";
import { SHADOWS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

interface CrossTopicInsightProps {
  insight: string;
}

export function CrossTopicInsight({ insight }: CrossTopicInsightProps) {
  const { iconPrimary } = useThemeColors();
  if (!insight) return null;
  return (
    <View
      className="mx-4 mb-3 bg-primary/5 dark:bg-primary/10 border border-primary/20 dark:border-primary/30 rounded-2xl p-4"
      style={SHADOWS.soft}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Graph size={14} weight="bold" color={iconPrimary} />
        <Text className="text-primary dark:text-teal-lighter text-xs font-semibold uppercase tracking-widest">
          Connecting the dots
        </Text>
      </View>
      <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
        {insight}
      </Text>
    </View>
  );
}
