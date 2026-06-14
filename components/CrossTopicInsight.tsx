import { View, Text } from "react-native";
import { Link2 } from "lucide-react-native";
import { SHADOWS } from "@/constants/theme";

interface CrossTopicInsightProps {
  insight: string;
}

export function CrossTopicInsight({ insight }: CrossTopicInsightProps) {
  if (!insight) return null;
  return (
    <View
      className="mx-4 mb-3 bg-primary/5 dark:bg-primary/10 border border-primary/20 dark:border-primary/30 rounded-2xl p-4"
      style={SHADOWS.soft}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Link2 size={13} color="#174145" />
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
