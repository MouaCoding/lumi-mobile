import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Cookie, Newspaper, type AppIcon } from "@/components/icons";
import { COLORS, MOTION } from "@/constants/theme";
import type { DigestStyle } from "@/features/digest/types/digestConfig";
import { useThemeColors } from "@/hooks/useThemeColors";

interface BitesToggleProps {
  value: DigestStyle;
  onChange: (style: DigestStyle) => void;
}

const OPTIONS: { key: DigestStyle; label: string; icon: AppIcon }[] = [
  { key: "standard", label: "Briefing", icon: Newspaper },
  { key: "bites", label: "Bites", icon: Cookie },
];
const PADDING = 4;

const indexOf = (style: DigestStyle) => OPTIONS.findIndex((o) => o.key === style);

// Each style is its own page with its own toggle, so the new one starts where
// the old one was and slides from there.
let lastIndex: number | null = null;

/**
 * Segmented control to switch the daily digest between the full "Briefing" and
 * the compact "Bites" style (RFC-013). Persists via the parent's onChange.
 */
export function BitesToggle({ value, onChange }: BitesToggleProps) {
  const { iconMuted } = useThemeColors();
  const [width, setWidth] = useState(0);
  const index = indexOf(value);
  const position = useSharedValue(lastIndex ?? index);
  const optionWidth = Math.max(0, (width - PADDING * 2) / OPTIONS.length);

  useEffect(() => {
    lastIndex = index;
    position.set(withTiming(index, { duration: MOTION.state }));
  }, [index, position]);

  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * optionWidth }],
  }));

  return (
    <View
      // The border is part of the width that onLayout reports.
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2)}
      className="flex-row bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-full p-1"
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            top: PADDING,
            bottom: PADDING,
            left: PADDING,
            width: optionWidth,
            borderRadius: 9999,
            backgroundColor: COLORS.primary,
          },
          thumb,
        ]}
      />
      {OPTIONS.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
            // Phones read out "selected", browsers "pressed".
            aria-selected={active}
            aria-pressed={active}
            onPress={() => {
              if (active) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(opt.key);
            }}
            hitSlop={4}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-full active:opacity-70"
          >
            <opt.icon
              size={16}
              weight={active ? "fill" : "regular"}
              color={active ? COLORS.primaryForeground : iconMuted}
            />
            <Text
              className={`text-sm font-semibold ${
                active
                  ? "text-primary-foreground"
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
