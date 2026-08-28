// Analytics wrapper for notification events.
// Wire up to PostHog by installing posthog-react-native and implementing
// the capture function below.

import type { AppNotification } from "../types";

type AnalyticsEvent =
  | "notification_received"
  | "notification_opened"
  | "notification_dismissed"
  | "push_permission_granted"
  | "push_permission_denied"
  | "digest_notification_opened"
  | "premium_conversion_notification_opened"
  | "notification_mark_read"
  | "notification_mark_all_read";

interface EventProperties {
  notification_id?: string;
  notification_type?: string;
  notification_channel?: string;
  digest_id?: string;
  story_id?: string;
  is_premium?: boolean;
  [key: string]: unknown;
}

let _captureImpl: ((event: string, properties?: Record<string, unknown>) => void) | null = null;
let _warnedNotWired = false;

export function initAnalytics(
  captureImpl: (event: string, properties?: Record<string, unknown>) => void,
): void {
  _captureImpl = captureImpl;
}

function capture(event: AnalyticsEvent, properties?: EventProperties): void {
  if (!_captureImpl) {
    // No analytics backend has been installed — every trackXxx() call in this
    // file is currently a silent no-op, which reads as "analytics works" when
    // it doesn't (docs/ENGINEERING_AUDIT.md §4). Warn once in dev so this is
    // visible rather than invisible; call initAnalytics() (e.g. with PostHog's
    // capture) to make these events real.
    if (__DEV__ && !_warnedNotWired) {
      _warnedNotWired = true;
      console.warn(
        "[analytics] initAnalytics() was never called — notification analytics events are being dropped.",
      );
    }
    return;
  }
  try {
    _captureImpl(event, properties);
  } catch {
    // analytics must never throw
  }
}

export function trackNotificationReceived(notification: AppNotification): void {
  capture("notification_received", {
    notification_id: notification.id,
    notification_type: notification.type,
    notification_channel: "in_app",
  });
}

export function trackNotificationOpened(
  notification: AppNotification,
  source: "push" | "in_app" | "notification_center",
): void {
  const event = notification.type.includes("digest")
    ? "digest_notification_opened"
    : notification.type.includes("premium")
    ? "premium_conversion_notification_opened"
    : "notification_opened";

  capture(event, {
    notification_id: notification.id,
    notification_type: notification.type,
    source,
    digest_id: notification.data?.digestId as string | undefined,
    story_id: notification.data?.storyId as string | undefined,
  });
}

export function trackNotificationDismissed(notification: AppNotification): void {
  capture("notification_dismissed", {
    notification_id: notification.id,
    notification_type: notification.type,
  });
}

export function trackPushPermissionGranted(): void {
  capture("push_permission_granted");
}

export function trackPushPermissionDenied(): void {
  capture("push_permission_denied");
}

export function trackMarkRead(notificationId: string): void {
  capture("notification_mark_read", { notification_id: notificationId });
}

export function trackMarkAllRead(): void {
  capture("notification_mark_all_read");
}
