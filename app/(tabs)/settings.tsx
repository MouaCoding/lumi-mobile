import { ComponentType, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Alert,
  Linking,
  Switch,
  Platform,
} from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { Bell, Mail, Smartphone, ChevronRight, Check, Clock } from "lucide-react-native";
import { COLORS } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { useSubscription } from "@/hooks/useSubscription";
import { useCredits } from "@/hooks/useCredits";
import { CATEGORIES } from "@/constants/categories";
import { TONES } from "@/constants/tones";
import { persistUserPreferences } from "@/lib/userPreferences";
import { useThemeColors } from "@/hooks/useThemeColors";
import { Paywall } from "@/components/ui/Paywall";

const FREE_TOPIC_CAP = 3;
const PREMIUM_TOPIC_CAP = 9;
type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const PRESET_TIMES = ["06:00", "07:00", "08:00", "09:00", "12:00", "18:00", "20:00"];

const DAYS = [
  { id: "monday",    label: "Mon" },
  { id: "tuesday",   label: "Tue" },
  { id: "wednesday", label: "Wed" },
  { id: "thursday",  label: "Thu" },
  { id: "friday",    label: "Fri" },
  { id: "saturday",  label: "Sat" },
  { id: "sunday",    label: "Sun" },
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

const CHANNELS: { id: string; icon: IconComponent; label: string; description: string }[] = [
  { id: "push",  icon: Bell,       label: "Push notifications", description: "Alerts on your device" },
  { id: "email", icon: Mail,       label: "Email digest",       description: "Daily email summary" },
  { id: "app",   icon: Smartphone, label: "In-app only",        description: "Feed badge & feed" },
];

function SectionHeader({ title }: { title: string }) {
  return (
    <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-dark-muted-foreground px-5 pt-6 pb-2">
      {title}
    </Text>
  );
}

function SettingsRow({
  icon: Icon,
  label,
  value,
  onPress,
  showChevron = true,
  destructive = false,
  iconColor,
}: {
  icon?: IconComponent;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  destructive?: boolean;
  iconColor?: string;
}) {
  const { iconPrimary } = useThemeColors();
  return (
    <Pressable
      className="flex-row items-center justify-between px-5 py-4 bg-card dark:bg-dark-card active:opacity-70"
      onPress={onPress}
      disabled={!onPress}
    >
      <View className="flex-row items-center gap-3 flex-1">
        {Icon && <Icon size={18} color={iconColor ?? iconPrimary} />}
        <Text
          className={`text-base ${destructive ? "text-red-500" : "text-foreground dark:text-dark-foreground"}`}
        >
          {label}
        </Text>
      </View>
      <View className="flex-row items-center gap-2">
        {value && (
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
            {value}
          </Text>
        )}
        {showChevron && onPress && <ChevronRight size={16} color={COLORS.mutedForeground} />}
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { userName, userEmail, isPremium, preferences, userId, setPreferences, signOut } = useAppStore();
  const { iconPrimary, switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();
  const { subscribe, restore, openCustomerPortal, loading: subLoading } = useSubscription();
  const { data: credits } = useCredits();
  const [savingChannels, setSavingChannels] = useState(false);

  const activeChannels = preferences.channels.length ? preferences.channels : ["push"];

  const topicCap = isPremium ? PREMIUM_TOPIC_CAP : FREE_TOPIC_CAP;
  const [paywallReason, setPaywallReason] = useState<"topic-limit" | "premium-tone" | null>(null);

  const initialTime = preferences.deliveryTime || "08:00";
  const [deliveryTime, setDeliveryTime] = useState(initialTime);
  const [pickerDate, setPickerDate] = useState<Date>(timeStringToDate(initialTime));
  const [pendingTime, setPendingTime] = useState(initialTime);
  const [showCustom, setShowCustom] = useState(!PRESET_TIMES.includes(initialTime));
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  const applyTime = (time: string) => {
    setDeliveryTime(time);
    setPreferences({ deliveryTime: time });
    if (userId) persistUserPreferences(userId, { ...preferences, deliveryTime: time }).catch(() => {});
  };

  const selectPresetTime = (t: string) => {
    setPickerDate(timeStringToDate(t));
    setPendingTime(t);
    setShowCustom(false);
    setShowAndroidPicker(false);
    applyTime(t);
  };

  const selectCustom = () => {
    setPendingTime(deliveryTime);
    setShowCustom(true);
    if (Platform.OS === "android") setShowAndroidPicker(true);
  };

  const handlePickerChange = (_: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowAndroidPicker(false);
      if (date) {
        const t = dateToTimeString(date);
        setPickerDate(date);
        setPendingTime(t);
        applyTime(t);
        setShowCustom(false);
      }
    } else {
      // iOS: buffer only — committed by the Save button
      if (date) {
        setPickerDate(date);
        setPendingTime(dateToTimeString(date));
      }
    }
  };

  const saveCustomTime = () => {
    applyTime(pendingTime);
    setShowCustom(false);
  };

  const toggleChannel = async (id: string) => {
    const next = activeChannels.includes(id)
      ? activeChannels.filter((c) => c !== id)
      : [...activeChannels, id];
    if (next.length === 0) {
      Alert.alert("At least one channel required", "Keep at least one delivery channel enabled.");
      return;
    }
    setPreferences({ channels: next });
    setSavingChannels(true);
    try {
      if (userId) {
        await persistUserPreferences(userId, { ...preferences, channels: next });
      }
    } catch {
      setPreferences({ channels: activeChannels });
      Alert.alert("Error", "Could not save channel preference.");
    } finally {
      setSavingChannels(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await supabase.auth.signOut();
          signOut();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete account",
      "This will permanently delete your account and all data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await supabase.functions.invoke("delete-account");
              await supabase.auth.signOut();
              signOut();
              router.replace("/(auth)/welcome");
            } catch {
              Alert.alert("Error", "Could not delete account. Please contact support.");
            }
          },
        },
      ],
    );
  };

  const handleCustomerPortal = async () => {
    const url = await openCustomerPortal();
    if (url) Linking.openURL(url);
    else Alert.alert("Error", "Could not open billing portal.");
  };

  const handleRestore = async () => {
    // restore() surfaces its own success/failure alerts.
    await restore();
  };

  return (
    <ScrollView
      className="flex-1 bg-background dark:bg-dark-background"
      showsVerticalScrollIndicator={false}
    >
      {/* Profile */}
      <View className="px-5 pt-8 pb-5">
        <View className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center mb-3">
          <Text className="text-2xl font-display text-primary">
            {(userName || userEmail || "L")[0].toUpperCase()}
          </Text>
        </View>
        <Text className="text-xl font-display text-primary dark:text-dark-foreground">
          {userName || (userEmail ? userEmail.split("@")[0] : "")}
        </Text>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-0.5">
          {userEmail}
        </Text>
      </View>

      {/* Subscription */}
      <SectionHeader title="Subscription" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        {isPremium ? (
          <SettingsRow
            label="Premium · Active"
            value="Manage"
            onPress={handleCustomerPortal}
          />
        ) : (
          <Pressable
            className="flex-row items-center justify-between px-5 py-4 active:opacity-70"
            onPress={subscribe}
            disabled={subLoading}
          >
            <View>
              <Text className="text-foreground dark:text-dark-foreground font-semibold">
                Upgrade to Premium
              </Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">
                Unlimited topics, exclusive tones, deep dives
              </Text>
            </View>
            <View className="bg-accent px-3 py-1.5 rounded-full">
              <Text className="text-accent-foreground text-xs font-semibold">
                {subLoading ? "Loading…" : "Upgrade"}
              </Text>
            </View>
          </Pressable>
        )}

        {/* Restore Purchases — App Store requires this to be discoverable */}
        <View className="border-t border-border dark:border-dark-border">
          <SettingsRow
            label="Restore Purchases"
            value={subLoading ? "…" : undefined}
            onPress={handleRestore}
          />
        </View>

        {/* AI credit meter */}
        {credits && (
          <View className="border-t border-border dark:border-dark-border px-5 py-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-medium text-foreground dark:text-dark-foreground">
                AI Credits
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground tabular-nums">
                {credits.creditsUsed} / {credits.creditsLimit}
              </Text>
            </View>
            <View className="h-2 bg-muted dark:bg-dark-muted rounded-full overflow-hidden">
              <View
                className="h-2 rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((credits.creditsUsed / credits.creditsLimit) * 100))}%`,
                  backgroundColor: credits.creditsRemaining === 0
                    ? COLORS.destructive
                    : credits.creditsUsed / credits.creditsLimit > 0.75
                    ? COLORS.warning
                    : COLORS.primary,
                }}
              />
            </View>
            <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-1.5">
              {credits.creditsRemaining > 0
                ? `${credits.creditsRemaining} remaining · resets monthly`
                : "No credits left · upgrade for 200/month"}
            </Text>
          </View>
        )}
      </View>

      {/* Topics */}
      <SectionHeader title="Topics" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border px-5 py-4">
        <View className="flex-row flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = preferences.topics.includes(cat.slug);
            return (
              <Pressable
                key={cat.slug}
                onPress={() => {
                  if (active) {
                    const next = preferences.topics.filter((t) => t !== cat.slug);
                    if (next.length === 0) return;
                    setPreferences({ topics: next });
                    if (userId) persistUserPreferences(userId, { ...preferences, topics: next }).catch(() => {});
                    return;
                  }
                  if (preferences.topics.length >= topicCap) {
                    if (!isPremium) setPaywallReason("topic-limit");
                    return;
                  }
                  const next = [...preferences.topics, cat.slug];
                  setPreferences({ topics: next });
                  if (userId) persistUserPreferences(userId, { ...preferences, topics: next }).catch(() => {});
                }}
                className={`flex-row items-center gap-1 px-3 py-1.5 rounded-full border active:opacity-80 ${
                  active
                    ? "bg-primary border-primary"
                    : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                }`}
              >
                <Text className="text-sm">{cat.emoji}</Text>
                <Text className={`text-xs font-medium ${active ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"}`}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {!isPremium && (
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-3">
            Free plan · {FREE_TOPIC_CAP} topics. Upgrade to follow up to {PREMIUM_TOPIC_CAP}.
          </Text>
        )}
      </View>

      {/* Tone */}
      <SectionHeader title="Tone" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border px-5 py-4">
        <View className="gap-2">
          {TONES.map((tone) => {
            const active = tone.key === preferences.tone;
            return (
              <Pressable
                key={tone.key}
                onPress={() => {
                  if (tone.isPremium && !isPremium) {
                    setPaywallReason("premium-tone");
                    return;
                  }
                  setPreferences({ tone: tone.key });
                  if (userId) persistUserPreferences(userId, { ...preferences, tone: tone.key }).catch(() => {});
                }}
                className={`flex-row items-center justify-between p-3 rounded-xl border active:opacity-80 ${
                  active
                    ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                    : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                }`}
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <Text className="text-base">{tone.emoji}</Text>
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-sm font-medium text-foreground dark:text-dark-foreground">
                        {tone.name}
                      </Text>
                      {tone.isPremium && !isPremium && (
                        <View className="bg-accent/15 px-1.5 py-0.5 rounded-full">
                          <Text className="text-accent text-[9px] font-semibold uppercase tracking-wider">
                            Premium
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5" numberOfLines={1}>
                      {tone.description}
                    </Text>
                  </View>
                </View>
                {active && <Check size={16} color={iconPrimary} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Delivery schedule */}
      <SectionHeader title="Schedule" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        {/* Daily digest toggle */}
        <View className="px-5 py-4 border-b border-border dark:border-dark-border">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-foreground dark:text-dark-foreground font-medium">Daily digest</Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">
                Top stories each morning at {deliveryTime}
              </Text>
            </View>
            <Switch
              value={preferences.dailyDigest}
              onValueChange={(v) => {
                setPreferences({ dailyDigest: v });
                if (userId) persistUserPreferences(userId, { ...preferences, dailyDigest: v }).catch(() => {});
              }}
              trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
              thumbColor={switchThumb}
            />
          </View>

          {/* Delivery time picker (shown when daily digest is enabled) */}
          {preferences.dailyDigest && (
            <View className="mt-4">
              <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-dark-muted-foreground mb-2">
                Delivery time
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {PRESET_TIMES.map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => selectPresetTime(t)}
                    className={`px-3 py-1.5 rounded-xl border active:opacity-80 ${
                      !showCustom && deliveryTime === t
                        ? "bg-primary border-primary"
                        : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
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
                <Pressable
                  onPress={selectCustom}
                  className={`px-3 py-1.5 rounded-xl border active:opacity-80 flex-row items-center gap-1.5 ${
                    showCustom
                      ? "bg-primary border-primary"
                      : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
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

              {showCustom && Platform.OS === "ios" && (
                <View className="mt-3 rounded-2xl overflow-hidden bg-background dark:bg-dark-background border border-border dark:border-dark-border">
                  <DateTimePicker
                    value={pickerDate}
                    mode="time"
                    display="spinner"
                    onChange={handlePickerChange}
                    minuteInterval={5}
                  />
                  <View className="px-4 pb-4 pt-1 flex-row gap-2">
                    <Pressable
                      onPress={() => setShowCustom(false)}
                      className="flex-1 py-2.5 rounded-xl border border-border dark:border-dark-border items-center active:opacity-70"
                    >
                      <Text className="text-sm font-medium text-muted-foreground dark:text-dark-muted-foreground">
                        Cancel
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={saveCustomTime}
                      className="flex-1 py-2.5 rounded-xl bg-primary items-center active:opacity-80"
                    >
                      <Text className="text-sm font-semibold text-primary-foreground">
                        Save {pendingTime}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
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
          )}
        </View>

        {/* Weekly deep dive toggle + day selector */}
        <View className="px-5 py-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-foreground dark:text-dark-foreground font-medium">Weekly deep dive</Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">
                In-depth analysis every {DAYS.find((d) => d.id === preferences.weeklyDeepDiveDay)?.label ?? "Sun"}
              </Text>
            </View>
            <Switch
              value={preferences.weeklyDeepDive}
              onValueChange={(v) => {
                setPreferences({ weeklyDeepDive: v });
                if (userId) persistUserPreferences(userId, { ...preferences, weeklyDeepDive: v }).catch(() => {});
              }}
              trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
              thumbColor={switchThumb}
            />
          </View>

          {preferences.weeklyDeepDive && (
            <View className="mt-4">
              <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-dark-muted-foreground mb-2">
                Delivery day
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = (preferences.weeklyDeepDiveDay || "sunday") === day.id;
                  return (
                    <Pressable
                      key={day.id}
                      onPress={() => {
                        setPreferences({ weeklyDeepDiveDay: day.id });
                        if (userId) persistUserPreferences(userId, { ...preferences, weeklyDeepDiveDay: day.id }).catch(() => {});
                      }}
                      className={`px-3 py-1.5 rounded-xl border active:opacity-80 ${
                        active
                          ? "bg-primary border-primary"
                          : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                      }`}
                    >
                      <Text
                        className={`font-medium text-sm ${
                          active ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
                        }`}
                      >
                        {day.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Delivery channels */}
      <SectionHeader title="Delivery channels" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        {CHANNELS.map((ch, i) => {
          const active = activeChannels.includes(ch.id);
          return (
            <Pressable
              key={ch.id}
              onPress={() => toggleChannel(ch.id)}
              disabled={savingChannels}
              className={`flex-row items-center justify-between px-5 py-4 active:opacity-70 ${
                i < CHANNELS.length - 1 ? "border-b border-border dark:border-dark-border" : ""
              }`}
            >
              <View className="flex-row items-center gap-3">
                <ch.icon size={18} color={iconPrimary} />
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
                  active ? "bg-primary border-primary" : "border-border dark:border-dark-border"
                }`}
              >
                {active && <Check size={10} color={COLORS.primaryForeground} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Notification settings deep-dive */}
      <SectionHeader title="Notifications" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        <SettingsRow
          icon={Bell}
          label="Notification settings"
          value="Configure"
          onPress={() => router.push("/settings/notifications")}
        />
      </View>

      {/* Account */}
      <SectionHeader title="Account" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        <SettingsRow label="Sign out" onPress={handleSignOut} showChevron={false} />
        <View className="border-t border-border dark:border-dark-border">
          <SettingsRow
            label="Delete account"
            onPress={handleDeleteAccount}
            showChevron={false}
            destructive
          />
        </View>
      </View>

      <View className="h-10" />

      <Paywall
        visible={paywallReason !== null}
        reason={paywallReason ?? "general"}
        onDismiss={() => setPaywallReason(null)}
      />
    </ScrollView>
  );
}
