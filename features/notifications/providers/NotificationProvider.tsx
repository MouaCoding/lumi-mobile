import type { PropsWithChildren } from "react";
import { useRealtimeNotifications } from "../hooks/useRealtimeNotifications";
import { useNotificationBadges } from "../hooks/useNotificationBadges";
import { useUnreadNotifications } from "../hooks/useUnreadNotifications";

/**
 * Mounts the notification side-effects (unread count polling, realtime
 * subscription, badge sync). Previously also exposed a NotificationContext
 * with just `unreadCount` — redundant with useNotificationStore, which
 * already holds that value and had no consumers reading it through this
 * context (docs/ENGINEERING_AUDIT.md §5).
 */
export function NotificationProvider({ children }: PropsWithChildren) {
  useUnreadNotifications();

  // Sets up realtime subscription; passes new notifications to the banner queue
  useRealtimeNotifications();

  // Keeps app badge in sync with unread count
  useNotificationBadges();

  return <>{children}</>;
}
