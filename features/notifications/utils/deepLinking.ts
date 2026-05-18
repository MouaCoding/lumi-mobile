import type { Router } from "expo-router";
import type { AppNotification } from "../types";

export interface NavigationTarget {
  pathname: string;
  params?: Record<string, string>;
}

export function resolveNotificationTarget(
  notification: AppNotification,
): NavigationTarget | null {
  const { type, data } = notification;

  if (data?.digestId) {
    return { pathname: "/(tabs)/", params: { digestId: data.digestId as string } };
  }

  if (data?.storyId) {
    return { pathname: "/story/[id]", params: { id: data.storyId as string } };
  }

  if (data?.topicId) {
    return { pathname: "/(tabs)/", params: { topicId: data.topicId as string } };
  }

  switch (type) {
    case "daily_digest_ready":
    case "weekly_digest_ready":
    case "missed_digest":
    case "digest_streak":
    case "comeback_prompt":
      return { pathname: "/(tabs)/" };

    case "premium_trial_started":
    case "premium_trial_ending":
    case "premium_subscription_active":
    case "premium_subscription_failed":
    case "premium_subscription_cancelled":
      return { pathname: "/(tabs)/settings" };

    case "onboarding_reminder":
      return { pathname: "/(onboarding)/topics" };

    default:
      return { pathname: "/(tabs)" };
  }
}

export function navigateFromNotification(
  router: Router,
  notification: AppNotification,
): void {
  const target = resolveNotificationTarget(notification);
  if (!target) return;

  try {
    if (target.params) {
      router.push({ pathname: target.pathname as never, params: target.params });
    } else {
      router.push(target.pathname as never);
    }
  } catch (err) {
    console.error("navigateFromNotification:", err);
    // Fallback to tabs root
    router.push("/(tabs)");
  }
}

export function parseDeepLinkUrl(url: string): NavigationTarget | null {
  if (!url.startsWith("lumi://")) return null;

  const path = url.replace("lumi://", "");
  const [segment, id] = path.split("/");

  switch (segment) {
    case "digest":
      return id
        ? { pathname: "/(tabs)/", params: { digestId: id } }
        : { pathname: "/(tabs)/" };
    case "story":
      return id
        ? { pathname: "/story/[id]", params: { id } }
        : null;
    case "topic":
      return id
        ? { pathname: "/(tabs)/", params: { topicId: id } }
        : { pathname: "/(tabs)/" };
    case "settings":
      return path.includes("notifications")
        ? { pathname: "/settings/notifications" }
        : { pathname: "/(tabs)/settings" };
    case "premium":
      return { pathname: "/(tabs)/settings" };
    default:
      return { pathname: "/(tabs)/" };
  }
}
