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
import { trackNotificationOpened } from "../utils/analytics";
import { parseDeepLinkUrl } from "../utils/deepLinking";
import { useAppStore } from "@/lib/store";
import type { AppNotification } from "../types";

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

    return () => {
      responseListenerRef.current?.remove();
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
