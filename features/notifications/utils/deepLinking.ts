import type { Router } from "expo-router";
import type { AppNotification } from "../types";

export interface NavigationTarget {
  pathname: string;
  params?: Record<string, string>;
}

// Deep links (`lumi://…`) and push payloads are attacker-influenceable: any app
// can fire a custom-scheme URL and push `data` originates off-device. Restrict
// id-like params to a safe token charset before they ever reach `router.push`,
// blocking path-traversal / injection-style values (`../`, spaces, encoded
// payloads). Real IDs in this system are UUIDs, which satisfy this pattern.
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function isSafeId(value: unknown): value is string {
  return typeof value === "string" && SAFE_ID.test(value);
}

export function resolveNotificationTarget(
  notification: AppNotification,
): NavigationTarget | null {
  const { type, data } = notification;

  if (isSafeId(data?.digestId)) {
    return { pathname: "/(tabs)/", params: { digestId: data.digestId } };
  }

  if (isSafeId(data?.storyId)) {
    return { pathname: "/story/[id]", params: { id: data.storyId } };
  }

  if (isSafeId(data?.topicId)) {
    return { pathname: "/(tabs)/", params: { topicId: data.topicId } };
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
  const [segment, rawId] = path.split("/");
  // Only forward the id if it passes the safe-token check; otherwise drop it
  // (or refuse to route, for story which needs a valid id).
  const id = isSafeId(rawId) ? rawId : undefined;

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
