import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import { Check, Lock } from "lucide-react-native";
import { CATEGORIES } from "@/constants/categories";
import { Paywall } from "./ui/Paywall";
import { useState } from "react";
import { useThemeColors } from "@/hooks/useThemeColors";

interface TopicSelectorProps {
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  isPremium?: boolean;
  freeTierLimit?: number;
}

export function TopicSelector({
  selected,
  onChange,
  isPremium = false,
  freeTierLimit = 1,
}: TopicSelectorProps) {
  const [showPaywall, setShowPaywall] = useState(false);
  const { iconMuted } = useThemeColors();
  const limit = isPremium ? 9 : freeTierLimit;

  const toggle = (slug: string) => {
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
              onPress={() => toggle(cat.slug)}
              className={`flex-row items-center gap-2 px-4 py-3 rounded-2xl border ${
                active
                  ? "bg-primary border-primary"
                  : atLimit
                  ? "bg-card dark:bg-dark-card border-border dark:border-dark-border opacity-50"
                  : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              } active:opacity-75`}
            >
              <Text className="text-xl">{cat.emoji}</Text>
              <Text
                className={`font-medium text-sm ${
                  active ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
                }`}
              >
                {cat.name}
              </Text>
              {active && <Check size={11} color="#f9f5f0" />}
              {atLimit && <Lock size={12} color={iconMuted} />}
            </Pressable>
          );
        })}
      </View>

      {!isPremium && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-3 text-center">
          {freeTierLimit === 1
            ? "Free plan · 1 topic. Upgrade to follow up to 9."
            : `Free plan · ${freeTierLimit} topics. Upgrade for up to 9.`}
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
