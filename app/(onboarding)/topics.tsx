import { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppStore } from "@/lib/store";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import type { CategorySlug } from "@/constants/categories";
import { TopicSelector } from "@/features/preferences/components/TopicSelector";
import { useFinishStep } from "@/features/onboarding/hooks/useFinishStep";
import { ONBOARDING_STEP_COUNT } from "@/features/onboarding/lib/steps";
import { LumiAnimation } from "@/components/LumiAnimation";

export default function TopicsScreen() {
  const router = useRouter();
  const savedTopics = useAppStore((s) => s.preferences.topics);
  const isPremium = useAppStore((s) => s.isPremium);
  const finishStep = useFinishStep();
  const [selected, setSelected] = useState<Set<CategorySlug>>(new Set(savedTopics));

  const handleNext = () => {
    finishStep({ topics: Array.from(selected) }, 1);
    router.push("/(onboarding)/tone");
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={1} totalSteps={ONBOARDING_STEP_COUNT} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="pt-8 pb-4 items-center">
          <LumiAnimation state={selected.size > 0 ? "happy" : "calm"} size={104} />
        </View>

        <View className="pb-6">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
            What do you{"\n"}want to follow?
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
            Pick at least one topic. You can change these any time.
          </Text>
        </View>

        <TopicSelector selected={selected} onChange={setSelected} isPremium={isPremium} />
      </ScrollView>

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95">
        <Button label="Continue" onPress={handleNext} disabled={selected.size === 0} />
      </View>
    </SafeAreaView>
  );
}
