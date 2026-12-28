import { useState } from "react";
import { View, Text, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppStore } from "@/lib/store";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { ToneCard } from "@/features/preferences/components/ToneCard";
import { useFinishStep } from "@/features/onboarding/hooks/useFinishStep";
import { ONBOARDING_STEP_COUNT } from "@/features/onboarding/lib/steps";
import { LumiAnimation } from "@/components/LumiAnimation";
import { TONES } from "@/constants/tones";

export default function ToneScreen() {
  const router = useRouter();
  const savedTone = useAppStore((s) => s.preferences.tone);
  const isPremium = useAppStore((s) => s.isPremium);
  const finishStep = useFinishStep();
  const [selected, setSelected] = useState(savedTone || "neutral");

  const handleNext = () => {
    finishStep({ tone: selected }, 2);
    router.push("/(onboarding)/schedule");
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={2} totalSteps={ONBOARDING_STEP_COUNT} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="pt-8 pb-4 items-center">
          <LumiAnimation state={TONES.find((t) => t.key === selected)?.lumi ?? "hello"} size={104} />
        </View>

        <View className="pb-6">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
            Pick your{"\n"}Lumi tone
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
            How should Lumi sound when it talks to you?
          </Text>
        </View>

        <ToneCard selected={selected} onChange={setSelected} isPremium={isPremium} />
      </ScrollView>

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95 flex-row gap-3">
        <Button
          label="Back"
          // dismissTo also works when the user resumed here with no history.
          onPress={() => router.dismissTo("/(onboarding)/topics")}
          variant="secondary"
          fullWidth={false}
          style={{ flex: 1 }}
        />
        <Button label="Continue" onPress={handleNext} fullWidth={false} style={{ flex: 1 }} />
      </View>
    </SafeAreaView>
  );
}
