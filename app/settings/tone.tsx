import { useState } from "react";
import { View, Text, ScrollView, Pressable, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";
import { Button } from "@/components/ui/Button";
import { ToneCard } from "@/components/ToneCard";
import { persistUserPreferences } from "@/lib/userPreferences";

export default function TonePreferencesScreen() {
  const router = useRouter();
  const { preferences, setPreferences, userId, isPremium } = useAppStore();
  const [selected, setSelected] = useState(preferences.tone || "neutral");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const updated = { ...preferences, tone: selected };
    setPreferences({ tone: selected });
    if (userId) {
      setSaving(true);
      try {
        await persistUserPreferences(userId, updated);
      } catch {
        Alert.alert("Error", "Could not save preferences. Please try again.");
        return;
      } finally {
        setSaving(false);
      }
    }
    router.back();
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background" edges={["top", "bottom"]}>
      {/* Header */}
      <View className="flex-row items-center px-5 py-3 border-b border-border dark:border-dark-border">
        <Pressable onPress={() => router.back()} className="p-1 flex-row items-center gap-1 mr-3">
          <ArrowLeft size={16} color={COLORS.accent} />
          <Text className="text-accent text-base">Back</Text>
        </Pressable>
        <Text className="text-lg font-semibold text-primary dark:text-dark-foreground">Tone</Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed mb-6">
          How should Lumi sound when it talks to you?
        </Text>

        <ToneCard
          selected={selected}
          onChange={setSelected}
          isPremium={isPremium}
        />
      </ScrollView>

      <View className="px-6 pb-6 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95">
        <Button label="Save" onPress={handleSave} loading={saving} />
      </View>
    </SafeAreaView>
  );
}
