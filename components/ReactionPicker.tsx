import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";

export interface Reaction {
  type: string;
  emoji: string;
  label: string;
}

const DEFAULT_REACTIONS: Reaction[] = [
  { type: "fire", emoji: "🔥", label: "Hot" },
  { type: "insightful", emoji: "💡", label: "Insightful" },
  { type: "surprising", emoji: "😮", label: "Surprising" },
  { type: "outdated", emoji: "🕰️", label: "Old news" },
];

interface ReactionPickerProps {
  active?: string;
  onSelect: (type: string) => void;
  reactions?: Reaction[];
}

export function ReactionPicker({
  active,
  onSelect,
  reactions = DEFAULT_REACTIONS,
}: ReactionPickerProps) {
  const handlePress = (type: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(active === type ? "" : type);
  };

  return (
    <View className="flex-row gap-2">
      {reactions.map((r) => {
        const isActive = active === r.type;
        return (
          <Pressable
            key={r.type}
            onPress={() => handlePress(r.type)}
            className={`flex-1 items-center py-3 rounded-2xl border active:opacity-70 ${
              isActive
                ? "bg-accent/10 border-accent/40"
                : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
            }`}
          >
            <Text className="text-xl mb-0.5">{r.emoji}</Text>
            <Text
              className={`text-xs ${
                isActive ? "text-accent font-medium" : "text-muted-foreground dark:text-dark-muted-foreground"
              }`}
            >
              {r.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
