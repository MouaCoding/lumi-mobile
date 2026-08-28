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
