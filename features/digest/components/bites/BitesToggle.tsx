import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import type { DigestStyle } from "@/features/digest/types/digestConfig";

interface BitesToggleProps {
  value: DigestStyle;
  onChange: (style: DigestStyle) => void;
}

const OPTIONS: { key: DigestStyle; label: string }[] = [
  { key: "standard", label: "Briefing" },
  { key: "bites", label: "Bites" },
];

/**
 * Segmented control to switch the daily digest between the full "Briefing" and
 * the compact "Bites" style (RFC-013). Persists via the parent's onChange.
 */
export function BitesToggle({ value, onChange }: BitesToggleProps) {
  return (
    <View className="flex-row bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-full p-1">
      {OPTIONS.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (active) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(opt.key);
            }}
            className={`flex-1 items-center py-2 rounded-full ${
              active ? "bg-primary dark:bg-primary" : "active:opacity-70"
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                active
                  ? "text-white"
                  : "text-muted-foreground dark:text-dark-muted-foreground"
              }`}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
