import { createContext, useContext, useCallback } from "react";
import type { PropsWithChildren } from "react";
import { useRealtimeNotifications } from "../hooks/useRealtimeNotifications";
import { useNotificationBadges } from "../hooks/useNotificationBadges";
import { useUnreadNotifications } from "../hooks/useUnreadNotifications";
import { useNotificationStore } from "../stores/notificationStore";
import type { AppNotification } from "../types";

interface NotificationContextValue {
  unreadCount: number;
}

const NotificationContext = createContext<NotificationContextValue>({
  unreadCount: 0,
});

export function useNotificationContext() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ children }: PropsWithChildren) {
  const { unreadCount } = useUnreadNotifications();

  // Sets up realtime subscription; passes new notifications to the banner queue
  useRealtimeNotifications();

  // Keeps app badge in sync with unread count
  useNotificationBadges();

  return (
    <NotificationContext.Provider value={{ unreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
}
