import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Check, Lock } from "@/components/icons";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { CATEGORIES, type CategorySlug } from "@/constants/categories";
import { FREE_TOPIC_CAP, PREMIUM_TOPIC_CAP } from "@/constants/topics";
import { COLORS, MOTION } from "@/constants/theme";
import { Paywall } from "@/components/ui/Paywall";
import { useState } from "react";
import { useThemeColors } from "@/hooks/useThemeColors";

const TICK = ZoomIn.duration(MOTION.feedback);

interface TopicSelectorProps {
  selected: Set<CategorySlug>;
  onChange: (next: Set<CategorySlug>) => void;
  isPremium?: boolean;
  freeTierLimit?: number;
}

export function TopicSelector({
  selected,
  onChange,
  isPremium = false,
  freeTierLimit = FREE_TOPIC_CAP,
}: TopicSelectorProps) {
  const [showPaywall, setShowPaywall] = useState(false);
  const { iconMuted } = useThemeColors();
  const limit = isPremium ? PREMIUM_TOPIC_CAP : freeTierLimit;

  const toggle = (slug: CategorySlug) => {
    const next = new Set(selected);
    if (next.has(slug)) {
      next.delete(slug);
      onChange(next);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (next.size >= limit) {
      if (!isPremium) {
        setShowPaywall(true);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      next.add(slug);
      onChange(next);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <>
      <View className="flex-row flex-wrap gap-3">
        {CATEGORIES.map((cat) => {
          const active = selected.has(cat.slug);
          const atLimit = !active && selected.size >= limit && !isPremium;

          return (
            <Pressable
              key={cat.slug}
              accessibilityRole="checkbox"
              accessibilityLabel={cat.name}
              aria-checked={active}
              onPress={() => toggle(cat.slug)}
              className={`flex-row items-center gap-2 px-4 py-3 rounded-2xl border ${
                active
                  ? "bg-primary border-primary"
                  : atLimit
                  ? "bg-card dark:bg-dark-card border-border dark:border-dark-border opacity-50"
                  : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              } active:opacity-75`}
            >
              <TwoToneIcon icon={cat.icon} size={22} onPrimary={active} />
              <Text
                className={`font-medium text-sm ${
                  active ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
                }`}
              >
                {cat.name}
              </Text>
              {active && (
                <Animated.View entering={TICK}>
                  <Check size={13} weight="bold" color={COLORS.primaryForeground} />
                </Animated.View>
              )}
              {atLimit && <Lock size={14} color={iconMuted} />}
            </Pressable>
          );
        })}
      </View>

      {!isPremium && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-3 text-center">
          {freeTierLimit === 1
            ? `Free plan · 1 topic. Upgrade to follow up to ${PREMIUM_TOPIC_CAP}.`
            : `Free plan · ${freeTierLimit} topics. Upgrade for up to ${PREMIUM_TOPIC_CAP}.`}
        </Text>
      )}

      <Paywall
        visible={showPaywall}
        reason="topic-limit"
        onDismiss={() => setShowPaywall(false)}
      />
    </>
  );
}
