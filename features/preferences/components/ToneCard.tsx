import { View, Text, Pressable } from "react-native";
import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { TONES } from "@/constants/tones";
import { COLORS } from "@/constants/theme";
import { Paywall } from "@/components/ui/Paywall";
import { useState } from "react";

interface ToneCardProps {
  selected: string;
  onChange: (tone: string) => void;
  isPremium?: boolean;
}

export function ToneCard({ selected, onChange, isPremium = false }: ToneCardProps) {
  const [showPaywall, setShowPaywall] = useState(false);

  const handleSelect = (key: string, tone: (typeof TONES)[number]) => {
    if (tone.isPremium && !isPremium) {
      setShowPaywall(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    onChange(key);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <>
      <View className="gap-3">
        {TONES.map((tone) => {
          const active = selected === tone.key;
          const locked = tone.isPremium && !isPremium;

          return (
            <Pressable
              key={tone.key}
              accessibilityRole="radio"
              aria-checked={active}
              onPress={() => handleSelect(tone.key, tone)}
              className={`rounded-2xl border p-4 active:opacity-75 ${
                active
                  ? "bg-primary/5 dark:bg-primary/15 border-primary border-2"
                  : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              }`}
            >
              <View className="flex-row items-center justify-between mb-1">
                <View className="flex-row items-center gap-2">
                  <Text className="text-xl">{tone.emoji}</Text>
                  <Text
                    className={`font-semibold text-base ${
                      active ? "text-primary dark:text-teal-lighter" : "text-foreground dark:text-dark-foreground"
                    }`}
                  >
                    {tone.name}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2">
                  {locked && (
                    <View className="bg-premium/10 px-2 py-0.5 rounded-full">
                      <Text className="text-premium text-xs font-semibold">
                        Premium
                      </Text>
                    </View>
                  )}
                  {active && (
                    <View className="w-5 h-5 rounded-full bg-primary items-center justify-center">
                      <Check size={10} color={COLORS.primaryForeground} />
                    </View>
                  )}
                </View>
              </View>
              <Text
                className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed"
                numberOfLines={2}
              >
                {tone.description}
              </Text>
              {tone.sample && (
                <Text
                  className="text-foreground dark:text-dark-foreground text-xs italic mt-2 leading-relaxed"
                  numberOfLines={2}
                >
                  {`"${tone.sample}"`}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <Paywall
        visible={showPaywall}
        reason="premium-tone"
        onDismiss={() => setShowPaywall(false)}
      />
    </>
  );
}
