import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import { ClockCounterClockwise, Eyes, Fire, Lightbulb, type AppIcon } from "@/components/icons";
import { LumiAnimation, type LumiState } from "@/components/LumiAnimation";
import { Pop } from "@/components/Motion";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import type { Database } from "@/types/supabase";

export type ReactionType = Database["public"]["Enums"]["reaction_type"];

export interface Reaction {
  type: ReactionType;
  icon: AppIcon;
  label: string;
  /** How Lumi takes it. */
  lumi: LumiState;
}

// Values must match the DB's `reaction_type` enum (types/supabase.ts) —
// "fire" previously didn't, so reacting with it silently failed the upsert on
// every attempt (docs/ENGINEERING_AUDIT.md §12/F-2).
const DEFAULT_REACTIONS: Reaction[] = [
  { type: "like", icon: Fire, label: "Hot", lumi: "love" },
  { type: "insightful", icon: Lightbulb, label: "Insightful", lumi: "idea" },
  { type: "surprising", icon: Eyes, label: "Surprising", lumi: "wow" },
  { type: "outdated", icon: ClockCounterClockwise, label: "Old news", lumi: "sleepy" },
];

interface ReactionPickerProps {
  active?: string;
  /** Empty string clears the active reaction (see handlePress). */
  onSelect: (type: ReactionType | "") => void;
  reactions?: Reaction[];
}

export function ReactionPicker({
  active,
  onSelect,
  reactions = DEFAULT_REACTIONS,
}: ReactionPickerProps) {
  const { iconMuted } = useThemeColors();
  const chosen = reactions.find((r) => r.type === active);

  const handlePress = (type: ReactionType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(active === type ? "" : type);
  };

  return (
    <View>
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-foreground dark:text-dark-foreground font-semibold">
          What did you think?
        </Text>
        <LumiAnimation state={chosen?.lumi ?? "calm"} size={72} rest />
      </View>
      <View className="flex-row gap-2">
        {reactions.map((r) => {
          const isActive = active === r.type;
          return (
            <Pressable
              key={r.type}
              onPress={() => handlePress(r.type)}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              // Phones read out "selected", browsers "pressed".
              aria-selected={isActive}
              aria-pressed={isActive}
              className={`flex-1 items-center gap-1 py-3 rounded-2xl border active:opacity-70 ${
                isActive
                  ? "bg-accent/10 border-accent/40"
                  : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              }`}
            >
              <Pop when={isActive}>
                <r.icon
                  size={24}
                  weight={isActive ? "fill" : "regular"}
                  color={isActive ? COLORS.accent : iconMuted}
                />
              </Pop>
              <Text
                className={`text-xs ${
                  isActive
                    ? "text-accent-dark dark:text-accent-light font-medium"
                    : "text-muted-foreground dark:text-dark-muted-foreground"
                }`}
              >
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
