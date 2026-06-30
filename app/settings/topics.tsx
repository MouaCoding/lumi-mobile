import { useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, Pressable, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";
import { Button } from "@/components/ui/Button";
import { TopicSelector } from "@/components/TopicSelector";
import { persistUserPreferences } from "@/lib/userPreferences";

export default function TopicsPreferencesScreen() {
  const router = useRouter();
  const { preferences, setPreferences, userId, isPremium } = useAppStore();
  const [selected, setSelected] = useState<Set<string>>(new Set(preferences.topics));
  const [saving, setSaving] = useState(false);
  const initialized = useRef(preferences.topics.length > 0);

  // Re-sync if the store loads preferences after this screen mounts
  useEffect(() => {
    if (!initialized.current && preferences.topics.length > 0) {
      initialized.current = true;
      setSelected(new Set(preferences.topics));
    }
  }, [preferences.topics]);

  // Allow users to freely manage however many topics they already have,
  // not just the free-tier floor of 1. This prevents the bug where
  // unchecking a topic from a set of N (N >= 1) immediately re-locks it
  // because the remaining N-1 count is still >= 1.
  const effectiveFreeTierLimit = Math.max(preferences.topics.length, 1);

  const handleSave = async () => {
    if (selected.size === 0) {
      Alert.alert("Pick at least one topic", "Choose what Lumi should cover.");
      return;
    }
    if (!userId) {
      router.back();
      return;
    }
    const topics = Array.from(selected);
    setSaving(true);
    try {
      await persistUserPreferences(userId, { ...preferences, topics });
      setPreferences({ topics });
    } catch {
      Alert.alert("Error", "Could not save preferences. Please try again.");
      return;
    } finally {
      setSaving(false);
    }
    router.back();
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center px-5 py-3 border-b border-border dark:border-dark-border">
        <Pressable onPress={() => router.back()} className="p-1 flex-row items-center gap-1 mr-3">
          <ArrowLeft size={16} color={COLORS.accent} />
          <Text className="text-accent text-base">Back</Text>
        </Pressable>
        <Text className="text-lg font-semibold text-primary dark:text-dark-foreground">Topics</Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed mb-6">
          Pick the topics you want Lumi to follow.
        </Text>

        <TopicSelector
          selected={selected}
          onChange={setSelected}
          isPremium={isPremium}
          freeTierLimit={effectiveFreeTierLimit}
        />
      </ScrollView>

      <View className="px-6 pb-6 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95">
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-sm mb-4">
          {selected.size === 0
            ? "No topics selected"
            : `${selected.size} topic${selected.size === 1 ? "" : "s"} selected`}
        </Text>
        <Button
          label="Save"
          onPress={handleSave}
          loading={saving}
          disabled={selected.size === 0}
        />
      </View>
    </SafeAreaView>
  );
}
