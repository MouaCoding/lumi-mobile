import React, { useState } from "react";
import {
  View,
  Text,
  Switch,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useNotificationPreferences } from "../hooks/useNotificationPreferences";
import { usePushPermissions } from "../hooks/usePushPermissions";
import { QuietHoursPicker } from "../components/QuietHoursPicker";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { NotificationPermissionModal } from "../components/NotificationPermissionModal";
import type { NotificationPreferences } from "../types";

export function NotificationSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
          className="w-9 h-9 items-center justify-center active:opacity-70"
        >
          <Text className="text-2xl text-primary dark:text-dark-foreground">←</Text>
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
        <View className="mx-4 mt-2 p-4 bg-muted dark:bg-dark-muted rounded-2xl">
          <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground leading-relaxed">
            Lumi sends at most one digest notification per day. Breaking news and
            engagement alerts respect your quiet hours and weekend settings.
          </Text>
        </View>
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
