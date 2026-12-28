import React, { useState } from "react";
import {
  View,
  Text,
  Switch,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { useNotificationPreferences } from "../hooks/useNotificationPreferences";
import { usePushPermissions } from "../hooks/usePushPermissions";
import { QuietHoursPicker } from "../components/QuietHoursPicker";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { NotificationPermissionModal } from "../components/NotificationPermissionModal";
import { sendTestNotification } from "../services/notificationService";
import { isRunningInExpoGo, presentLocalNotification } from "../services/pushService";
import type { DeliveryChannel, NotificationPreferences } from "../types";

export function NotificationSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { iconPrimary } = useThemeColors();
  const { preferences, isSaving, updatePreferencesAsync } = useNotificationPreferences();
  const { hasPermission } = usePushPermissions();
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");

  async function handleToggle(
    key: keyof NotificationPreferences,
    value: boolean,
  ) {
    // If enabling push and no permission, prompt
    if (key === "push_enabled" && value && !hasPermission) {
      setShowPermissionModal(true);
      return;
    }

    try {
      await updatePreferencesAsync({ [key]: value });
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  }

  async function handleQuietHoursChange(start: string | null, end: string | null) {
    await updatePreferencesAsync({ quiet_hours_start: start, quiet_hours_end: end });
  }

  return (
    <View
      className="flex-1 bg-background dark:bg-dark-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Header */}
      <View className="flex-row items-center px-4 py-3 border-b border-border dark:border-dark-border">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="w-11 h-11 items-center justify-center active:opacity-70"
        >
          <ArrowLeft size={22} color={iconPrimary} />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold text-primary dark:text-dark-foreground">
          Notification Settings
        </Text>
        {isSaving ? (
          <ActivityIndicator size="small" color={COLORS.primary} />
        ) : (
          <View className="w-9">
            {saveStatus === "saved" && (
              <Text className="text-xs text-green-600 text-center">Saved</Text>
            )}
          </View>
        )}
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        {/* Delivery Channels */}
        <Section label="Delivery Channels">
          <SettingRow
            label="Push Notifications"
            description="Receive alerts on your device"
            value={preferences.push_enabled}
            onValueChange={(v) => handleToggle("push_enabled", v)}
          />
          <Divider />
          <SettingRow
            label="Email"
            description="Receive digest summaries by email"
            value={preferences.email_enabled}
            onValueChange={(v) => handleToggle("email_enabled", v)}
          />
          <Divider />
          <SettingRow
            label="In-App"
            description="Show banners while using the app"
            value={preferences.in_app_enabled}
            onValueChange={(v) => handleToggle("in_app_enabled", v)}
          />
        </Section>

        {/* Content Preferences */}
        <Section label="What to notify me about">
          <SettingRow
            label="Digest Reminders"
            description="When your daily or weekly digest is ready"
            value={preferences.digest_reminders_enabled}
            onValueChange={(v) => handleToggle("digest_reminders_enabled", v)}
          />
          <Divider />
          <SettingRow
            label="Breaking News"
            description="Important stories on your topics"
            value={preferences.breaking_news_enabled}
            onValueChange={(v) => handleToggle("breaking_news_enabled", v)}
          />
          <Divider />
          <SettingRow
            label="Marketing & Tips"
            description="Product updates and feature announcements"
            value={preferences.marketing_enabled}
            onValueChange={(v) => handleToggle("marketing_enabled", v)}
          />
        </Section>

        {/* Schedule */}
        <Section label="Schedule">
          <View className="px-4 py-4">
            <QuietHoursPicker
              start={preferences.quiet_hours_start}
              end={preferences.quiet_hours_end}
              onChange={handleQuietHoursChange}
            />
          </View>
          <Divider />
          <SettingRow
            label="Mute on Weekends"
            description="Pause all notifications Saturday and Sunday"
            value={preferences.weekend_mute}
            onValueChange={(v) => handleToggle("weekend_mute", v)}
          />
        </Section>

        {/* Info */}
        <View className="mx-4 mt-6 py-3 pl-2 pr-4 bg-muted dark:bg-dark-muted rounded-2xl flex-row items-center gap-2">
          <LumiAnimation
            state={preferences.weekend_mute || preferences.quiet_hours_start ? "sleepy" : "calm"}
            size={72}
            rest
          />
          <Text className="flex-1 text-xs text-muted-foreground dark:text-dark-muted-foreground leading-relaxed">
            Lumi sends at most one digest notification per day. Breaking news and
            engagement alerts respect your quiet hours and weekend settings.
          </Text>
        </View>

        {__DEV__ && <TestPanel />}
      </ScrollView>

      <NotificationPermissionModal
        visible={showPermissionModal}
        onDismiss={() => setShowPermissionModal(false)}
      />
    </View>
  );
}

interface SectionProps {
  label: string;
  children: React.ReactNode;
}

function Section({ label, children }: SectionProps) {
  return (
    <View className="mt-6">
      <Text className="text-xs font-semibold text-muted-foreground dark:text-dark-muted-foreground uppercase tracking-wider px-4 mb-2">
        {label}
      </Text>
      <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl mx-4 overflow-hidden">
        {children}
      </View>
    </View>
  );
}

interface SettingRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}

function SettingRow({ label, description, value, onValueChange }: SettingRowProps) {
  const { switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();
  return (
    <View className="flex-row items-center px-4 py-3.5 gap-3">
      <View className="flex-1">
        <Text className="text-sm font-medium text-primary dark:text-dark-foreground">{label}</Text>
        {description && (
          <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-0.5">{description}</Text>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
        thumbColor={switchThumb}
      />
    </View>
  );
}

function Divider() {
  return <View className="h-px bg-border dark:bg-dark-border mx-4" />;
}

// Dev-only test panel for exercising each notification channel end-to-end.
// Visible only in __DEV__ builds. Calls the notifications-insert API so the
// Realtime subscription, in-app banner, local OS notification, and any
// backend email/push fan-out all run the way they would in production.
function TestPanel() {
  const [busy, setBusy] = useState<DeliveryChannel | "local" | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  async function trigger(channels: DeliveryChannel[], label: DeliveryChannel) {
    setBusy(label);
    setLastError(null);
    try {
      await sendTestNotification({ channels });
    } catch (err) {
      setLastError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function triggerLocalOnly() {
    setBusy("local");
    setLastError(null);
    try {
      await presentLocalNotification({
        id: `local-${Date.now()}`,
        user_id: "",
        type: "daily_digest_ready",
        title: "Test push (local)",
        body: "This is what a push notification looks like in Expo Go.",
        data: { test: true },
        priority: "normal",
        delivery_channels: ["push"],
        read: false,
        read_at: null,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      setLastError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View className="mt-8">
      <Text className="text-xs font-semibold text-muted-foreground dark:text-dark-muted-foreground uppercase tracking-wider px-4 mb-2">
        Dev · Send Test Notification
      </Text>
      <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl mx-4 overflow-hidden">
        <TestRow
          label="In-app banner"
          description="Insert a row with the in_app channel; Realtime fires the banner."
          loading={busy === "in_app"}
          onPress={() => trigger(["in_app"], "in_app")}
        />
        <Divider />
        <TestRow
          label={isRunningInExpoGo ? "Push (Realtime → local tray)" : "Push (remote)"}
          description={
            isRunningInExpoGo
              ? "Inserts a push row; Realtime mirrors it to the system tray."
              : "Inserts a push row; backend sends via Expo Push."
          }
          loading={busy === "push"}
          onPress={() => trigger(["in_app", "push"], "push")}
        />
        <Divider />
        <TestRow
          label="Email"
          description="Inserts an email row; backend fan-out sends it."
          loading={busy === "email"}
          onPress={() => trigger(["in_app", "email"], "email")}
        />
        <Divider />
        <TestRow
          label="Local notification only"
          description="Fires a local OS notification directly (skips DB / Realtime)."
          loading={busy === "local"}
          onPress={triggerLocalOnly}
        />
      </View>
      {lastError && (
        <View className="mx-4 mt-2 p-3 bg-red-50 dark:bg-red-950 rounded-xl">
          <Text className="text-xs text-red-700 dark:text-red-300">{lastError}</Text>
        </View>
      )}
      <View className="mx-4 mt-2">
        <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground leading-relaxed">
          {isRunningInExpoGo
            ? "Running in Expo Go. Remote push tokens are not available; push notifications surface as local OS notifications instead. Email and in-app delivery work normally."
            : "Running in a dev/native build. All three channels go through their production transports."}
        </Text>
      </View>
    </View>
  );
}

interface TestRowProps {
  label: string;
  description: string;
  loading: boolean;
  onPress: () => void;
}

function TestRow({ label, description, loading, onPress }: TestRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      className="flex-row items-center px-4 py-3.5 gap-3 active:opacity-70"
    >
      <View className="flex-1">
        <Text className="text-sm font-medium text-primary dark:text-dark-foreground">{label}</Text>
        <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-0.5">
          {description}
        </Text>
      </View>
      {loading ? (
        <ActivityIndicator size="small" color={COLORS.primary} />
      ) : (
        <Text className="text-xs font-semibold text-accent">Send</Text>
      )}
    </Pressable>
  );
}
