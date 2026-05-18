export type NotificationType =
  | "daily_digest_ready"
  | "weekly_digest_ready"
  | "digest_processing_delayed"
  | "digest_failed"
  | "trending_story"
  | "breaking_topic_update"
  | "saved_story_update"
  | "new_topic_recommendation"
  | "category_trending"
  | "premium_trial_started"
  | "premium_trial_ending"
  | "premium_subscription_active"
  | "premium_subscription_failed"
  | "premium_subscription_cancelled"
  | "onboarding_reminder"
  | "digest_streak"
  | "missed_digest"
  | "comeback_prompt"
  | "content_corrected"
  | "source_removed"
  | "digest_updated";

export type NotificationPriority = "low" | "normal" | "high" | "critical";
export type DeliveryChannel = "push" | "email" | "in_app";

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  priority: NotificationPriority;
  delivery_channels: DeliveryChannel[];
  read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  push_enabled: boolean;
  email_enabled: boolean;
  in_app_enabled: boolean;
  breaking_news_enabled: boolean;
  digest_reminders_enabled: boolean;
  marketing_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone: string;
  weekend_mute: boolean;
  updated_at: string;
}

export interface DeviceTokenRegistration {
  expoPushToken: string;
  platform: "ios" | "android" | "web";
  deviceName?: string;
  appVersion?: string;
}

export interface NotificationGroup {
  label: string;
  data: AppNotification[];
}

// Route data attached to notification taps
export interface NotificationNavigationData {
  type: NotificationType;
  digestId?: string;
  storyId?: string;
  topicId?: string;
  screen?: string;
}

export type NotificationGroupKey = "today" | "yesterday" | "this_week" | "earlier";

export function groupNotifications(
  notifications: AppNotification[],
): NotificationGroup[] {
  const now = new Date();
  const today = startOfDay(now);
  const yesterday = startOfDay(new Date(now.getTime() - 86_400_000));
  const weekAgo = startOfDay(new Date(now.getTime() - 7 * 86_400_000));

  const groups: Record<NotificationGroupKey, AppNotification[]> = {
    today: [],
    yesterday: [],
    this_week: [],
    earlier: [],
  };

  for (const n of notifications) {
    const d = new Date(n.created_at);
    if (d >= today) groups.today.push(n);
    else if (d >= yesterday) groups.yesterday.push(n);
    else if (d >= weekAgo) groups.this_week.push(n);
    else groups.earlier.push(n);
  }

  return [
    { label: "Today", data: groups.today },
    { label: "Yesterday", data: groups.yesterday },
    { label: "This Week", data: groups.this_week },
    { label: "Earlier", data: groups.earlier },
  ].filter((g) => g.data.length > 0);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

import { Bell, Sparkles, Zap, Star, Hand, Tag, Check, Flame } from "lucide-react-native";
import type { ComponentType } from "react";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function getNotificationIcon(type: NotificationType): IconComponent {
  if (type.includes("streak")) return Flame;
  if (type.includes("digest")) return Sparkles;
  if (type.includes("trending") || type.includes("breaking")) return Zap;
  if (type.includes("premium") || type.includes("subscription")) return Star;
  if (type.includes("comeback") || type.includes("missed")) return Hand;
  if (type.includes("topic") || type.includes("category")) return Tag;
  if (type.includes("content") || type.includes("source")) return Check;
  return Bell;
}

export function getDeepLinkUrl(data: Record<string, unknown>, type: NotificationType): string | null {
  if (data.digestId) return `lumi://digest/${data.digestId}`;
  if (data.storyId) return `lumi://story/${data.storyId}`;
  if (data.topicId) return `lumi://topic/${data.topicId}`;
  if (type.includes("premium")) return "lumi://premium";
  if (type.includes("notification")) return "lumi://settings/notifications";
  return null;
}
