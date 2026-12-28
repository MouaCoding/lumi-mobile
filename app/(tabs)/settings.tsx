import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  Platform,
} from "react-native";
import { showAlert } from "@/lib/dialog";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import {
  ArrowsClockwise,
  Bell,
  CaretRight,
  Clock,
  Crown,
  ShieldCheck,
  SignOut,
  Trash,
  type AppIcon,
} from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { COLORS } from "@/constants/theme";
import { deleteAccount } from "@/lib/auth/deleteAccount";
import { signOut as endSession } from "@/lib/auth/signOut";
import { useAppStore } from "@/lib/store";
import { useSubscription } from "@/features/billing/hooks/useSubscription";
import { useCredits } from "@/features/billing/hooks/useCredits";
import { useAuthenticator } from "@/features/auth/hooks/useAuthenticator";
import { CATEGORIES } from "@/constants/categories";
import { TONES } from "@/constants/tones";
import { CHANNELS } from "@/constants/channels";
import { FREE_TOPIC_CAP, PREMIUM_TOPIC_CAP, topicCapFor } from "@/constants/topics";
import { useSavePreferences } from "@/features/preferences/hooks/useSavePreferences";
import { useTimePicker, PRESET_TIMES } from "@/features/preferences/hooks/useTimePicker";
import { useThemeColors } from "@/hooks/useThemeColors";
import { Paywall } from "@/components/ui/Paywall";
import { SelectionMark } from "@/components/ui/SelectionMark";

const DAYS = [
  { id: "monday",    label: "Mon" },
  { id: "tuesday",   label: "Tue" },
  { id: "wednesday", label: "Wed" },
  { id: "thursday",  label: "Thu" },
  { id: "friday",    label: "Fri" },
  { id: "saturday",  label: "Sat" },
  { id: "sunday",    label: "Sun" },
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
}: {
  icon?: AppIcon;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  destructive?: boolean;
}) {
  const { iconPrimary } = useThemeColors();
  return (
    <Pressable
      className="flex-row items-center justify-between px-5 py-4 bg-card dark:bg-dark-card active:opacity-70"
      onPress={onPress}
      disabled={!onPress}
    >
      <View className="flex-row items-center gap-3 flex-1">
        {Icon && <Icon size={20} color={destructive ? COLORS.destructive : iconPrimary} />}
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
        {showChevron && onPress && <CaretRight size={16} color={COLORS.mutedForeground} />}
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { userName, userEmail, isPremium, preferences, hasPassword, signOut } = useAppStore();
  const { iconPrimary, switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();
  const { purchase, restore, manageSubscription, loading: subLoading } = useSubscription();
  const { data: credits, isError: creditsFailed } = useCredits();
  const { data: authenticatorId } = useAuthenticator();
  const { save } = useSavePreferences();
  const [savingChannels, setSavingChannels] = useState(false);

  const activeChannels = preferences.channels.length ? preferences.channels : ["push"];

  const currentTone = TONES.find((t) => t.key === preferences.tone) ?? TONES[0];
  const topicCap = topicCapFor(isPremium);
  const [paywallReason, setPaywallReason] = useState<"topic-limit" | "premium-tone" | null>(null);

  const {
    deliveryTime,
    pickerDate,
    pendingTime,
    showCustom,
    showAndroidPicker,
    selectPresetTime,
    selectCustom,
    handlePickerChange,
    saveCustomTime,
    setShowCustom,
  } = useTimePicker({
    initialTime: preferences.deliveryTime || "08:00",
    onCommit: (time) => save({ deliveryTime: time }),
  });

  const toggleChannel = async (id: string) => {
    const next = activeChannels.includes(id)
      ? activeChannels.filter((c) => c !== id)
      : [...activeChannels, id];
    if (next.length === 0) {
      showAlert("warning", "Keep at least one channel on", "Otherwise your digest has no way to reach you.");
      return;
    }
    setSavingChannels(true);
    await save({ channels: next });
    setSavingChannels(false);
  };

  const handleSignOut = () => {
    showAlert("warning", "Sign out of Lumi?", "Your topics and saved stories will be here when you come back.", [
      { text: "Stay signed in", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await endSession();
          signOut();
          router.replace("/(auth)/welcome");
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    showAlert(
      "danger",
      "Delete your account?",
      "Your account, digests and saved stories will be gone for good. You can't undo this.",
      [
        { text: "Keep my account", style: "cancel" },
        {
          text: "Delete my account",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteAccount();
              signOut();
              router.replace("/(auth)/welcome");
            } catch {
              showAlert("danger", "Couldn't delete your account", "Please try again, or contact support if it keeps happening.");
            }
          },
        },
      ],
    );
  };

  const handleRestore = async () => {
    // restore() surfaces its own success/failure alerts.
    await restore();
  };

  const creditsUsagePct =
    credits && credits.creditsLimit > 0
      ? Math.min(100, Math.round((credits.creditsUsed / credits.creditsLimit) * 100))
      : 0;

  return (
    <ScrollView
      className="flex-1 bg-background dark:bg-dark-background"
      showsVerticalScrollIndicator={false}
    >
      {/* Profile */}
      <View className="px-5 pt-6 pb-3 flex-row items-center gap-3">
        <LumiAnimation state="hello" size={96} />
        <View className="flex-1">
          <Text className="text-xl font-display text-primary dark:text-dark-foreground">
            {userName || (userEmail ? userEmail.split("@")[0] : "")}
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-0.5">
            {userEmail}
          </Text>
        </View>
      </View>

      {/* Subscription */}
      <SectionHeader title="Subscription" />
      <View className="bg-card dark:bg-dark-card border-y border-border dark:border-dark-border">
        {isPremium ? (
          <SettingsRow
            icon={Crown}
            label="Premium · Active"
            value="Manage"
            onPress={manageSubscription}
          />
        ) : (
          <Pressable
            className="flex-row items-center gap-3 px-5 py-4 active:opacity-70"
            onPress={purchase}
            disabled={subLoading}
          >
            <Crown size={20} weight="fill" color={COLORS.premium} />
            <View className="flex-1">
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
            icon={ArrowsClockwise}
            label="Restore Purchases"
            value={subLoading ? "…" : undefined}
            onPress={handleRestore}
          />
        </View>

        {/* AI credit meter. It has its place before it's loaded, so nothing below moves. */}
        {(credits || !creditsFailed) && (
          <View className="border-t border-border dark:border-dark-border px-5 py-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-medium text-foreground dark:text-dark-foreground">
                AI Credits
              </Text>
              <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground tabular-nums">
                {credits ? `${credits.creditsUsed} / ${credits.creditsLimit}` : " "}
              </Text>
            </View>
            <View className="h-2 bg-muted dark:bg-dark-muted rounded-full overflow-hidden">
              <View
                className="h-2 rounded-full"
                style={{
                  width: `${creditsUsagePct}%`,
                  backgroundColor: credits?.creditsRemaining === 0
                    ? COLORS.destructive
                    : creditsUsagePct > 75
                    ? COLORS.warning
                    : COLORS.primary,
                }}
              />
            </View>
            <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-1.5">
              {!credits
                ? " "
                : credits.creditsRemaining > 0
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
                    save({ topics: next });
                    return;
                  }
                  if (preferences.topics.length >= topicCap) {
                    if (!isPremium) setPaywallReason("topic-limit");
                    return;
                  }
                  save({ topics: [...preferences.topics, cat.slug] });
                }}
                accessibilityRole="checkbox"
                accessibilityLabel={cat.name}
                aria-checked={active}
                className={`flex-row items-center gap-1.5 px-3 py-2 rounded-full border active:opacity-80 ${
                  active
                    ? "bg-primary border-primary"
                    : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                }`}
              >
                <TwoToneIcon icon={cat.icon} size={16} onPrimary={active} />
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
        <View className="flex-row items-center gap-2 mb-3">
          <LumiAnimation state={currentTone.lumi} size={84} rest />
          <View className="flex-1">
            <Appear
              key={currentTone.key}
              className="bg-muted dark:bg-dark-muted rounded-2xl rounded-bl-sm px-4 py-3"
            >
              <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
                {currentTone.sample}
              </Text>
            </Appear>
          </View>
        </View>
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
                  save({ tone: tone.key });
                }}
                accessibilityRole="radio"
                accessibilityLabel={tone.name}
                aria-checked={active}
                className={`flex-row items-center justify-between p-3 rounded-xl border active:opacity-80 ${
                  active
                    ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                    : "bg-background dark:bg-dark-background border-border dark:border-dark-border"
                }`}
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <TwoToneIcon icon={tone.icon} size={20} />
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
                {active && <SelectionMark active />}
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
              onValueChange={(v) => { save({ dailyDigest: v }); }}
              trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
              thumbColor={switchThumb}
            />
          </View>

          {/* Delivery time picker (shown when daily digest is enabled) */}
          {preferences.dailyDigest && (
            <Appear className="mt-4">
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
                  <Clock size={14} weight="bold" color={showCustom ? COLORS.primaryForeground : iconPrimary} />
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
            </Appear>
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
              onValueChange={(v) => { save({ weeklyDeepDive: v }); }}
              trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
              thumbColor={switchThumb}
            />
          </View>

          {preferences.weeklyDeepDive && (
            <Appear className="mt-4">
              <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-dark-muted-foreground mb-2">
                Delivery day
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = (preferences.weeklyDeepDiveDay || "sunday") === day.id;
                  return (
                    <Pressable
                      key={day.id}
                      onPress={() => save({ weeklyDeepDiveDay: day.id })}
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
            </Appear>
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
              accessibilityRole="checkbox"
              accessibilityLabel={ch.label}
              aria-checked={active}
              disabled={savingChannels}
              className={`flex-row items-center justify-between px-5 py-4 active:opacity-70 ${
                i < CHANNELS.length - 1 ? "border-b border-border dark:border-dark-border" : ""
              }`}
            >
              <View className="flex-row items-center gap-3">
                <TwoToneIcon icon={ch.icon} size={22} />
                <View>
                  <Text className="text-foreground dark:text-dark-foreground font-medium">
                    {ch.label}
                  </Text>
                  <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                    {ch.description}
                  </Text>
                </View>
              </View>
              <SelectionMark active={active} />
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
        {/* Google, Facebook and Apple have two-step verification of their own. */}
        {hasPassword && (
          <View className="border-b border-border dark:border-dark-border">
            <SettingsRow
              icon={ShieldCheck}
              label="Two-step verification"
              value={authenticatorId === undefined ? undefined : authenticatorId ? "On" : "Off"}
              onPress={() => router.push("/settings/two-step")}
            />
          </View>
        )}
        <SettingsRow icon={SignOut} label="Sign out" onPress={handleSignOut} showChevron={false} />
        <View className="border-t border-border dark:border-dark-border">
          <SettingsRow
            icon={Trash}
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
