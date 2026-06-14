import { createContext, useContext, useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import type { PropsWithChildren } from "react";
import {
  configureNotificationHandler,
  registerForPushNotifications,
  setupAndroidChannels,
} from "../services/pushService";
import { useNotificationStore } from "../stores/notificationStore";
import { useNotificationNavigation } from "../hooks/useNotificationNavigation";
import { trackNotificationOpened, trackNotificationReceived } from "../utils/analytics";
import { parseDeepLinkUrl } from "../utils/deepLinking";
import { useAppStore } from "@/lib/store";
import type { AppNotification } from "../types";
import { queryClient } from "@/lib/query-client";
import { UNREAD_COUNT_QUERY_KEY } from "../hooks/useUnreadNotifications";
import { NOTIFICATIONS_QUERY_KEY } from "../hooks/useNotifications";

interface PushContextValue {
  expoPushToken: string | null;
}

const PushContext = createContext<PushContextValue>({ expoPushToken: null });

export function usePush() {
  return useContext(PushContext);
}

export function PushProvider({ children }: PropsWithChildren) {
  const { isAuthenticated } = useAppStore();
  const { setHasPermission, setPermissionChecked } = useNotificationStore();
  const { navigate } = useNotificationNavigation();
  const tokenRef = useRef<string | null>(null);
  const responseListenerRef = useRef<Notifications.EventSubscription | null>(null);
  const foregroundListenerRef = useRef<Notifications.EventSubscription | null>(null);

  // Configure handler on mount (must happen before any notification arrives)
  useEffect(() => {
    configureNotificationHandler();
    setupAndroidChannels();
  }, []);

  // Register token when user signs in
  useEffect(() => {
    if (!isAuthenticated) return;

    registerForPushNotifications().then((token) => {
      tokenRef.current = token;
      setHasPermission(token !== null);
      setPermissionChecked(true);
    });
  }, [isAuthenticated]);

  // Handle notification taps (app in background/killed — cold start)
  useEffect(() => {
    // Handle notification that opened the app from killed state
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      handleNotificationResponse(response);
    });

    // Handle notification taps while app is running or in background
    responseListenerRef.current = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse,
    );

    // Handle notifications received while the app is foregrounded.
    // configureNotificationHandler already tells the OS to show the banner;
    // this listener updates in-app state (badge, notification list) and
    // tracks analytics for push receipts that arrive while the app is open.
    foregroundListenerRef.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content.data as Record<string, unknown>;

        const synthetic: AppNotification = {
          id: (data.notificationId as string) ?? "",
          user_id: "",
          type: (data.type as AppNotification["type"]) ?? "daily_digest_ready",
          title: notification.request.content.title ?? "",
          body: notification.request.content.body ?? "",
          data,
          priority: "normal",
          delivery_channels: ["push"],
          read: false,
          read_at: null,
          created_at: new Date().toISOString(),
        };

        trackNotificationReceived(synthetic);

        // Invalidate badge + list so the Realtime-inserted DB row is reflected
        // even if the Realtime subscription had a momentary hiccup.
        queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_QUERY_KEY] });
        queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY] });
      },
    );

    return () => {
      responseListenerRef.current?.remove();
      foregroundListenerRef.current?.remove();
    };
  }, []);

  function handleNotificationResponse(
    response: Notifications.NotificationResponse,
  ): void {
    const { notification } = response;
    const data = notification.request.content.data as Record<string, unknown>;

    // Build a minimal AppNotification from push payload for navigation/analytics
    const synthetic: AppNotification = {
      id: (data.notificationId as string) ?? "",
      user_id: "",
      type: data.type as AppNotification["type"] ?? "daily_digest_ready",
      title: notification.request.content.title ?? "",
      body: notification.request.content.body ?? "",
      data,
      priority: "normal",
      delivery_channels: ["push"],
      read: false,
      read_at: null,
      created_at: new Date().toISOString(),
    };

    trackNotificationOpened(synthetic, "push");
    navigate(synthetic, "push");
  }

  return (
    <PushContext.Provider value={{ expoPushToken: tokenRef.current }}>
      {children}
    </PushContext.Provider>
  );
}
