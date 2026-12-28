import {
  Bell,
  Broadcast,
  Check,
  Crown,
  Fire,
  HandWaving,
  Newspaper,
  Tag,
  TrendUp,
  type AppIcon,
} from "@/components/icons";
import type { LumiState } from "@/components/LumiAnimation";
import type { NotificationType } from "../types";

/**
 * Icon per notification type. Previously a chain of `type.includes(...)`
 * checks (docs/ENGINEERING_AUDIT.md §5) — fragile because a new type could
 * silently match the wrong bucket. This Record is exhaustive over the closed
 * NotificationType union, so the compiler catches a missing entry when the
 * union grows.
 *
 * Note: `missed_digest` maps to Newspaper (not HandWaving) to match the original
 * `.includes()` chain's behavior exactly — "digest" was checked before
 * "missed" there, so it won every time. Preserved intentionally; revisit if
 * that precedence was never actually intended.
 */
const NOTIFICATION_ICONS: Record<NotificationType, AppIcon> = {
  daily_digest_ready: Newspaper,
  weekly_digest_ready: Newspaper,
  digest_processing_delayed: Newspaper,
  digest_failed: Newspaper,
  digest_updated: Newspaper,
  missed_digest: Newspaper,
  digest_streak: Fire,
  trending_story: TrendUp,
  breaking_topic_update: Broadcast,
  category_trending: TrendUp,
  new_topic_recommendation: Tag,
  premium_trial_started: Crown,
  premium_trial_ending: Crown,
  premium_subscription_active: Crown,
  premium_subscription_failed: Crown,
  premium_subscription_cancelled: Crown,
  comeback_prompt: HandWaving,
  content_corrected: Check,
  source_removed: Check,
  saved_story_update: Bell,
  onboarding_reminder: Bell,
};

export function getNotificationIcon(type: NotificationType): AppIcon {
  return NOTIFICATION_ICONS[type] ?? Bell;
}

/** How Lumi looks when it brings the notification; "info" for the rest. */
const NOTIFICATION_LUMI: Partial<Record<NotificationType, LumiState>> = {
  daily_digest_ready: "bite",
  weekly_digest_ready: "bite",
  digest_updated: "bite",
  digest_processing_delayed: "reading",
  digest_failed: "danger",
  digest_streak: "success",
  trending_story: "wow",
  breaking_topic_update: "wow",
  category_trending: "wow",
  premium_subscription_active: "success",
  premium_subscription_failed: "danger",
  comeback_prompt: "hello",
};

export function getNotificationLumi(type: NotificationType): LumiState {
  return NOTIFICATION_LUMI[type] ?? "info";
}
