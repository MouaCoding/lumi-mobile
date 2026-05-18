import { ComponentType, useState } from "react";
import { View, Text, Pressable, Switch, ScrollView, Alert, Platform } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sun, BookOpen, Bell, Mail, Smartphone, Check, Clock } from "lucide-react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { LumiAnimation } from "@/components/LumiAnimation";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

const PRESET_TIMES = ["06:00", "07:00", "08:00", "09:00", "12:00", "18:00", "20:00"];

const CHANNELS: { id: string; icon: IconComponent; label: string; description: string }[] = [
  { id: "push",  icon: Bell,       label: "Push",   description: "Device notifications" },
  { id: "email", icon: Mail,       label: "Email",   description: "Daily email digest" },
  { id: "app",   icon: Smartphone, label: "In-App",  description: "Badge & feed only" },
];

const DIGEST_TYPES = [
  {
    icon: Sun,
    label: "Daily quick check",
    tagline: "Stay on top of what matters — in minutes.",
    bullets: [
      "5 AI-curated top stories from your topics",
      "Concise summaries you can read in under 5 minutes",
      "Delivered once a day at your chosen time",
    ],
    valKey: "daily" as const,
  },
  {
    icon: BookOpen,
    label: "Weekly deep dive",
    tagline: "Understand the bigger picture, not just the headlines.",
    bullets: [
      "In-depth synthesis of the week's most important stories",
      "Trend identification and cross-topic context",
      "Long-form analysis with cited sources",
    ],
    valKey: "weekly" as const,
  },
];

function timeStringToDate(time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function dateToTimeString(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export default function ScheduleScreen() {
  const router = useRouter();
  const { userId, preferences, setPreferences } = useAppStore();
  const [daily, setDaily] = useState(preferences.dailyDigest);
  const [weekly, setWeekly] = useState(preferences.weeklyDeepDive);

  const initialTime = preferences.deliveryTime || "08:00";
  const [deliveryTime, setDeliveryTime] = useState(initialTime);
  const [pickerDate, setPickerDate] = useState<Date>(timeStringToDate(initialTime));
  const [showCustom, setShowCustom] = useState(!PRESET_TIMES.includes(initialTime));
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  const [channels, setChannels] = useState<string[]>(
    preferences.channels.length ? preferences.channels : ["push"]
  );
  const [saving, setSaving] = useState(false);
  const { iconPrimary, switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();

  const selectPresetTime = (t: string) => {
    setDeliveryTime(t);
    setPickerDate(timeStringToDate(t));
    setShowCustom(false);
    setShowAndroidPicker(false);
  };

  const selectCustom = () => {
    setShowCustom(true);
    if (Platform.OS === "android") setShowAndroidPicker(true);
  };

  const handlePickerChange = (_: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") setShowAndroidPicker(false);
    if (date) {
      setPickerDate(date);
      setDeliveryTime(dateToTimeString(date));
    }
  };

  const toggleChannel = (id: string) =>
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );

  const handleNext = async () => {
    if (!daily && !weekly) {
      Alert.alert("Choose a schedule", "Enable at least one digest type.");
      return;
    }
    if (channels.length === 0) {
      Alert.alert("Choose a channel", "Select at least one delivery channel.");
      return;
    }
    setSaving(true);
    try {
      const channelMap: Record<string, string> = { app: "in_app", push: "push", email: "email" };
      const dbChannels = channels.map((c) => channelMap[c] ?? c);
      if (userId) {
        await supabase.from("user_preferences").upsert({
          user_id: userId,
          selected_topics: preferences.topics as any,
          selected_tone: preferences.tone as any,
          daily_digest: daily,
          weekly_deep_dive: weekly,
          delivery_time: deliveryTime,
          delivery_channels: dbChannels as any,
        });
        await supabase.from("profiles").update({ onboarding_step: 3 }).eq("id", userId);
      }
      setPreferences({ dailyDigest: daily, weeklyDeepDive: weekly, deliveryTime, channels });
      router.push("/(onboarding)/notifications");
    } catch {
      Alert.alert("Error", "Could not save preferences. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={3} totalSteps={5} />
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
          {DIGEST_TYPES.map(({ icon: Icon, label, tagline, bullets, valKey }) => {
            const val = valKey === "daily" ? daily : weekly;
            const set = valKey === "daily" ? setDaily : setWeekly;
            return (
              <Pressable
                key={label}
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
                  <Switch
                    value={val}
                    onValueChange={set}
                    trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
                    thumbColor={switchThumb}
                  />
                </View>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mb-3">
                  {tagline}
                </Text>
                <View className="gap-1.5">
                  {bullets.map((b) => (
                    <View key={b} className="flex-row items-start gap-2">
                      <View className="w-1.5 h-1.5 rounded-full bg-accent mt-1.5" />
                      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs flex-1 leading-relaxed">
                        {b}
                      </Text>
                    </View>
                  ))}
                </View>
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

            {/* Custom time chip */}
            <Pressable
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
            </Pressable>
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

      <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95 flex-row gap-3">
        <Button
          label="Back"
          onPress={() => router.back()}
          variant="secondary"
          disabled={saving}
          fullWidth={false}
          style={{ flex: 1 }}
        />
        <Button
          label="Continue"
          onPress={handleNext}
          loading={saving}
          fullWidth={false}
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}
