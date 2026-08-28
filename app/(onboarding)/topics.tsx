import { useState } from "react";
import { View, Text, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppStore } from "@/lib/store";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import type { CategorySlug } from "@/constants/categories";
import { TopicSelector } from "@/features/preferences/components/TopicSelector";
import { LumiAnimation } from "@/components/LumiAnimation";

export default function TopicsScreen() {
  const router = useRouter();
  const preferences = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const isPremium = useAppStore((s) => s.isPremium);
  const [selected, setSelected] = useState<Set<CategorySlug>>(
    new Set(preferences.topics)
  );

  const handleNext = () => {
    if (selected.size === 0) {
      Alert.alert("Pick at least one topic", "Choose what Lumi should cover.");
      return;
    }
    setPreferences({ topics: Array.from(selected) });
    router.push("/(onboarding)/tone");
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={1} totalSteps={5} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="pt-8 pb-4 items-center">
          <LumiAnimation state={selected.size > 0 ? "glow" : "calm"} size={64} />
        </View>

        <View className="pb-6">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
            What do you{"\n"}want to follow?
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
            Pick the topics you want Lumi to follow. You can change these any time.
          </Text>
        </View>

        <TopicSelector
          selected={selected}
          onChange={setSelected}
          isPremium={isPremium}
        />
      </ScrollView>

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95">
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-sm mb-4">
          {selected.size === 0
            ? "No topics selected"
            : `${selected.size} topic${selected.size === 1 ? "" : "s"} selected`}
        </Text>
        <Button
          label="Continue"
          onPress={handleNext}
          disabled={selected.size === 0}
        />
      </View>
    </SafeAreaView>
  );
}
