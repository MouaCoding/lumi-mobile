import { ComponentType, useState } from "react";
import { View, Text, Pressable, Switch, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Sun, BookOpen, Bell, Mail, Smartphone, Check } from "lucide-react-native";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { Button } from "@/components/ui/Button";
import { persistUserPreferences } from "@/lib/userPreferences";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

const DELIVERY_TIMES = ["06:00", "07:00", "08:00", "09:00", "12:00", "18:00", "20:00"];

const CHANNELS: { id: string; icon: IconComponent; label: string; description: string }[] = [
  { id: "push",  icon: Bell,       label: "Push",   description: "Device notifications" },
  { id: "email", icon: Mail,       label: "Email",  description: "Daily email digest" },
  { id: "app",   icon: Smartphone, label: "In-App", description: "Badge & feed only" },
];

export default function SchedulePreferencesScreen() {
  const router = useRouter();
  const { preferences, setPreferences, userId } = useAppStore();

  const [daily, setDaily] = useState(preferences.dailyDigest);
  const [weekly, setWeekly] = useState(preferences.weeklyDeepDive);
  const [deliveryTime, setDeliveryTime] = useState(preferences.deliveryTime || "08:00");
  const [channels, setChannels] = useState<string[]>(
    preferences.channels.length ? preferences.channels : ["push"]
  );
  const [saving, setSaving] = useState(false);
  const { iconPrimary, switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();

  const toggleChannel = (id: string) =>
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );

  const handleSave = async () => {
    if (!daily && !weekly) {
      Alert.alert("Choose a schedule", "Enable at least one digest type.");
      return;
    }
    if (channels.length === 0) {
      Alert.alert("Choose a channel", "Select at least one delivery channel.");
      return;
    }
    const updated = { ...preferences, dailyDigest: daily, weeklyDeepDive: weekly, deliveryTime, channels };
    setPreferences({ dailyDigest: daily, weeklyDeepDive: weekly, deliveryTime, channels });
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
        <Text className="text-lg font-semibold text-primary dark:text-dark-foreground">Schedule</Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        {/* Digest type */}
        <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Digest type</Text>
        <View className="gap-3 mb-8">
          {[
            { icon: Sun,      label: "Daily quick check", desc: "5-minute top stories each day", val: daily,  set: setDaily },
            { icon: BookOpen, label: "Weekly deep dive",  desc: "In-depth weekly synthesis",      val: weekly, set: setWeekly },
          ].map(({ icon: Icon, label, desc, val, set }) => (
            <Pressable
              key={label}
              className={`flex-row items-center justify-between rounded-2xl border p-4 active:opacity-80 ${
                val ? "bg-primary/5 dark:bg-primary/15 border-primary/30" : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              }`}
              onPress={() => set((v: boolean) => !v)}
            >
              <View className="flex-row items-center gap-3">
                <Icon size={20} color={iconPrimary} />
                <View>
                  <Text className="text-foreground dark:text-dark-foreground font-semibold">{label}</Text>
                  <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{desc}</Text>
                </View>
              </View>
              <Switch
                value={val}
                onValueChange={set}
                trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
                thumbColor={switchThumb}
              />
            </Pressable>
          ))}
        </View>

        {/* Delivery time */}
        <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Delivery time</Text>
        <View className="flex-row flex-wrap gap-2 mb-8">
          {DELIVERY_TIMES.map((t) => (
            <Pressable
              key={t}
              onPress={() => setDeliveryTime(t)}
              className={`px-4 py-2 rounded-xl border ${
                deliveryTime === t ? "bg-primary border-primary" : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
              } active:opacity-80`}
            >
              <Text className={`font-medium text-sm tabular-nums ${
                deliveryTime === t ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
              }`}>
                {t}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Delivery channels */}
        <Text className="text-foreground dark:text-dark-foreground font-semibold mb-3">Delivery channels</Text>
        <View className="gap-2">
          {CHANNELS.map((ch) => {
            const active = channels.includes(ch.id);
            return (
              <Pressable
                key={ch.id}
                onPress={() => toggleChannel(ch.id)}
                className={`flex-row items-center justify-between p-4 rounded-2xl border active:opacity-80 ${
                  active ? "bg-primary/5 dark:bg-primary/15 border-primary/30" : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                }`}
              >
                <View className="flex-row items-center gap-3">
                  <ch.icon size={20} color={iconPrimary} />
                  <View>
                    <Text className="text-foreground dark:text-dark-foreground font-medium">{ch.label}</Text>
                    <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">{ch.description}</Text>
                  </View>
                </View>
                <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                  active ? "bg-primary border-primary" : "border-border dark:border-dark-border"
                }`}>
                  {active && <Check size={10} color={COLORS.cream} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View className="px-6 pb-6 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95">
        <Button label="Save" onPress={handleSave} loading={saving} />
      </View>
    </SafeAreaView>
  );
}
