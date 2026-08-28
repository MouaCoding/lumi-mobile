import { Bell, Sparkles, Zap, Star, Hand, Tag, Check, Flame } from "lucide-react-native";
import type { ComponentType } from "react";
import type { NotificationType } from "../types";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/**
 * Icon per notification type. Previously a chain of `type.includes(...)`
 * checks (docs/ENGINEERING_AUDIT.md §5) — fragile because a new type could
 * silently match the wrong bucket. This Record is exhaustive over the closed
 * NotificationType union, so the compiler catches a missing entry when the
 * union grows.
 *
 * Note: `missed_digest` maps to Sparkles (not Hand) to match the original
 * `.includes()` chain's behavior exactly — "digest" was checked before
 * "missed" there, so it won every time. Preserved intentionally; revisit if
 * that precedence was never actually intended.
 */
const NOTIFICATION_ICONS: Record<NotificationType, IconComponent> = {
  daily_digest_ready: Sparkles,
  weekly_digest_ready: Sparkles,
  digest_processing_delayed: Sparkles,
  digest_failed: Sparkles,
  digest_updated: Sparkles,
  missed_digest: Sparkles,
  digest_streak: Flame,
  trending_story: Zap,
  breaking_topic_update: Zap,
  category_trending: Zap,
  new_topic_recommendation: Tag,
  premium_trial_started: Star,
  premium_trial_ending: Star,
  premium_subscription_active: Star,
  premium_subscription_failed: Star,
  premium_subscription_cancelled: Star,
  comeback_prompt: Hand,
  content_corrected: Check,
  source_removed: Check,
  saved_story_update: Bell,
  onboarding_reminder: Bell,
};

export function getNotificationIcon(type: NotificationType): IconComponent {
  return NOTIFICATION_ICONS[type] ?? Bell;
}
