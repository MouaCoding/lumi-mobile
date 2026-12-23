import { useState } from "react";
import { View, Text, Pressable, Switch, ScrollView, Platform } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sun, BookOpen, Check, Clock } from "lucide-react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";
import { CHANNELS } from "@/constants/channels";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useTimePicker, PRESET_TIMES } from "@/features/preferences/hooks/useTimePicker";
import { completeOnboarding } from "@/features/onboarding/lib/onboardingProgress";
import { ONBOARDING_STEP_COUNT, suggestedChannels } from "@/features/onboarding/lib/steps";
import { rememberOnboarded } from "@/lib/onboardingCache";
import { FormMessage } from "@/components/ui/FormMessage";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { LumiAnimation } from "@/components/LumiAnimation";

const DIGEST_TYPES = [
  {
    icon: Sun,
    label: "Daily quick check",
    tagline: "Stay on top of what matters — in minutes.",
    valKey: "daily" as const,
  },
  {
    icon: BookOpen,
    label: "Weekly deep dive",
    tagline: "Understand the bigger picture, not just the headlines.",
    valKey: "weekly" as const,
  },
];

export default function ScheduleScreen() {
  const router = useRouter();
  const { userId, preferences, setPreferences, setOnboardingComplete, setNeedsFirstDigest } =
    useAppStore();
  const [daily, setDaily] = useState(preferences.dailyDigest);
  const [weekly, setWeekly] = useState(preferences.weeklyDeepDive);
  const [channels, setChannels] = useState<string[]>(() =>
    suggestedChannels(preferences.channels, useAppStore.getState().onboardingStep),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { iconPrimary, switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();

  // deferIosCommit: false — this screen has no picker-local Save button; every
  // selection (including iOS spinner scrubbing) applies immediately and is
  // persisted together via the outer Continue button.
  const {
    deliveryTime,
    pickerDate,
    showCustom,
    showAndroidPicker,
    selectPresetTime,
    selectCustom,
    handlePickerChange,
  } = useTimePicker({
    initialTime: preferences.deliveryTime || "08:00",
    onCommit: () => {},
    deferIosCommit: false,
  });

  const toggleChannel = (id: string) =>
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );

  const handleFinish = async () => {
    if (!daily && !weekly) {
      setError("Turn on at least one digest.");
      return;
    }
    if (channels.length === 0) {
      setError("Choose at least one way to get your digest.");
      return;
    }
    setError(null);
    setSaving(true);
    setPreferences({ dailyDigest: daily, weeklyDeepDive: weekly, deliveryTime, channels });
    try {
      if (userId) {
        await completeOnboarding(userId, useAppStore.getState().preferences);
        rememberOnboarded(userId);
      }
      // AuthGate opens the feed, which generates the first digest itself.
      setNeedsFirstDigest(true);
      setOnboardingComplete(true);
    } catch {
      setError("Couldn't save your setup. Check your connection and try again.");
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={3} totalSteps={ONBOARDING_STEP_COUNT} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="pt-8 pb-4 items-center">
          <LumiAnimation state="calm" size={64} />
        </View>

        <View className="pb-6">
          <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
            When should{"\n"}Lumi check in?
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
            Set your digest schedule. You can adjust this any time.
          </Text>
        </View>

        {/* Digest type cards */}
        <View className="gap-3 mb-6">
          {DIGEST_TYPES.map(({ icon: Icon, label, tagline, valKey }) => {
            const val = valKey === "daily" ? daily : weekly;
            const set = valKey === "daily" ? setDaily : setWeekly;
            return (
              <Pressable
                key={label}
                accessibilityRole="switch"
                accessibilityLabel={label}
                aria-checked={val}
                className={`rounded-2xl border p-4 active:opacity-80 ${
                  val
                    ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                    : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                }`}
                onPress={() => set((v) => !v)}
              >
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-row items-center gap-3">
                    <Icon size={20} color={iconPrimary} />
                    <Text className="text-foreground dark:text-dark-foreground font-semibold">
                      {label}
                    </Text>
                  </View>
                  {/* The card handles the press; a live switch inside it would
                      toggle a second time and cancel the change on web. */}
                  <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
                    <Switch
                      value={val}
                      trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
                      thumbColor={switchThumb}
                    />
                  </View>
                </View>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
                  {tagline}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Delivery time */}
        <View className="mb-6">
          <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">
            Delivery time
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {PRESET_TIMES.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="radio"
                aria-checked={!showCustom && deliveryTime === t}
                onPress={() => selectPresetTime(t)}
                className={`px-4 py-2 rounded-xl border active:opacity-80 ${
                  !showCustom && deliveryTime === t
                    ? "bg-primary border-primary"
                    : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                }`}
              >
                <Text
                  className={`font-medium text-sm tabular-nums ${
                    !showCustom && deliveryTime === t
                      ? "text-primary-foreground"
                      : "text-foreground dark:text-dark-foreground"
                  }`}
                >
                  {t}
                </Text>
              </Pressable>
            ))}

            {/* Custom time chip (the system time picker is native-only) */}
            {Platform.OS !== "web" && <Pressable
              onPress={selectCustom}
              className={`px-4 py-2 rounded-xl border active:opacity-80 flex-row items-center gap-1.5 ${
                showCustom
                  ? "bg-primary border-primary"
                  : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              }`}
            >
              <Clock size={13} color={showCustom ? COLORS.primaryForeground : iconPrimary} />
              <Text
                className={`font-medium text-sm tabular-nums ${
                  showCustom ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
                }`}
              >
                {showCustom ? deliveryTime : "Custom"}
              </Text>
            </Pressable>}
          </View>

          {/* iOS inline spinner */}
          {showCustom && Platform.OS === "ios" && (
            <View className="mt-3 rounded-2xl overflow-hidden bg-card dark:bg-dark-card border border-border dark:border-dark-border">
              <DateTimePicker
                value={pickerDate}
                mode="time"
                display="spinner"
                onChange={handlePickerChange}
                minuteInterval={5}
              />
            </View>
          )}

          {/* Android modal picker (rendered only when triggered) */}
          {showAndroidPicker && Platform.OS === "android" && (
            <DateTimePicker
              value={pickerDate}
              mode="time"
              display="default"
              onChange={handlePickerChange}
              minuteInterval={5}
            />
          )}
        </View>

        {/* Delivery channels */}
        <View className="mb-2">
          <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">
            Delivery channels
          </Text>
          <View className="gap-2">
            {CHANNELS.map((ch) => {
              const active = channels.includes(ch.id);
              return (
                <Pressable
                  key={ch.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={ch.label}
                  aria-checked={active}
                  onPress={() => toggleChannel(ch.id)}
                  className={`flex-row items-center justify-between p-4 rounded-2xl border active:opacity-80 ${
                    active
                      ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                      : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                  }`}
                >
                  <View className="flex-row items-center gap-3">
                    <ch.icon size={20} color={iconPrimary} />
                    <View>
                      <Text className="text-foreground dark:text-dark-foreground font-medium">
                        {ch.label}
                      </Text>
                      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                        {ch.description}
                      </Text>
                    </View>
                  </View>
                  <View
                    className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                      active ? "bg-primary border-primary" : "border-border"
                    }`}
                  >
                    {active && <Check size={10} color={COLORS.cream} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95 gap-3">
        <FormMessage message={error} />
        <View className="flex-row gap-3">
        <Button
          label="Back"
          onPress={() => router.dismissTo("/(onboarding)/tone")}
          variant="secondary"
          disabled={saving}
          fullWidth={false}
          style={{ flex: 1 }}
        />
        <Button
          label="Start reading"
          onPress={handleFinish}
          loading={saving}
          fullWidth={false}
          style={{ flex: 1 }}
        />
        </View>
      </View>
    </SafeAreaView>
  );
}
