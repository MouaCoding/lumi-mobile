import { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppStore } from "@/lib/store";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { ToneCard } from "@/features/preferences/components/ToneCard";
import { LumiAnimation } from "@/components/LumiAnimation";

export default function ToneScreen() {
  const router = useRouter();
  const preferences = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const isPremium = useAppStore((s) => s.isPremium);
  const [selected, setSelected] = useState(preferences.tone || "neutral");

  const handleNext = () => {
    setPreferences({ tone: selected });
    router.push("/(onboarding)/schedule");
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={2} totalSteps={5} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="pt-8 pb-4 items-center">
          <LumiAnimation state="info" size={64} />
        </View>

        <View className="pb-6">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
            Pick your{"\n"}Lumi tone
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
            How should Lumi sound when it talks to you?
          </Text>
        </View>

        <ToneCard
          selected={selected}
          onChange={setSelected}
          isPremium={isPremium}
        />
      </ScrollView>

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95 flex-row gap-3">
        <Button
          label="Back"
          onPress={() => router.back()}
          variant="secondary"
          fullWidth={false}
          style={{ flex: 1 }}
        />
        <Button
          label="Continue"
          onPress={handleNext}
          fullWidth={false}
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}
