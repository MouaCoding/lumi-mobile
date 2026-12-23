import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";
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
import { navigateToDeepLinkUrl } from "../utils/deepLinking";
import { useAppStore } from "@/lib/store";
import type { AppNotification } from "../types";
import { queryClient } from "@/lib/query-client";
import { UNREAD_COUNT_QUERY_KEY } from "../hooks/useUnreadNotifications";
import { NOTIFICATIONS_QUERY_KEY } from "../hooks/useNotifications";

/** Builds a minimal AppNotification from a raw push payload's title/body/data
 * — used for both the cold-start/foreground tap handler and the foreground
 * receipt listener below, which previously each built this object inline. */
function toAppNotification(content: {
  title?: string | null;
  body?: string | null;
  data: Record<string, unknown>;
}): AppNotification {
  return {
    id: (content.data.notificationId as string) ?? "",
    user_id: "",
    type: (content.data.type as AppNotification["type"]) ?? "daily_digest_ready",
    title: content.title ?? "",
    body: content.body ?? "",
    data: content.data,
    priority: "normal",
    delivery_channels: ["push"],
    read: false,
    read_at: null,
    created_at: new Date().toISOString(),
  };
}

/**
 * Mounts push-notification handling (permission/token registration, tap
 * navigation, foreground receipts) plus `lumi://` deep links opened from
 * outside the app (browser, email, QR code, another app). Previously exposed
 * a PushContext whose only value was a ref snapshot that could never trigger
 * a re-render in consumers, and had no consumers anyway
 * (docs/ENGINEERING_AUDIT.md §5/§4) — dropped in favor of plain effects.
 */
export function PushProvider({ children }: PropsWithChildren) {
  const canRegister = useAppStore(
    (s) => s.isAuthenticated && s.isProfileSynced && s.hasCompletedOnboarding,
  );
  const wantsPush = useAppStore((s) => s.preferences.channels.includes("push"));
  const { setHasPermission, setPermissionChecked } = useNotificationStore();
  const { navigate } = useNotificationNavigation();
  const router = useRouter();
  const responseListenerRef = useRef<Notifications.EventSubscription | null>(null);
  const foregroundListenerRef = useRef<Notifications.EventSubscription | null>(null);

  function handleNotificationResponse(
    response: Notifications.NotificationResponse,
  ): void {
    const { notification } = response;
    const synthetic = toAppNotification({
      title: notification.request.content.title,
      body: notification.request.content.body,
      data: notification.request.content.data as Record<string, unknown>,
    });

    trackNotificationOpened(synthetic, "push");
    navigate(synthetic, "push");
  }

  // Configure handler on mount (must happen before any notification arrives)
  useEffect(() => {
    configureNotificationHandler();
    setupAndroidChannels();
  }, []);

  // Register once the user has finished setup and chosen push there or in
  // settings, so the permission prompt follows their choice.
  useEffect(() => {
    if (Platform.OS === "web" || !canRegister || !wantsPush) return;

    registerForPushNotifications({ prompt: true }).then((token) => {
      setHasPermission(token !== null);
      setPermissionChecked(true);
    });
  }, [canRegister, wantsPush, setHasPermission, setPermissionChecked]);

  // Handle notification taps (app in background/killed — cold start)
  useEffect(() => {
    // Browsers have no push here, and some of these calls throw on web.
    if (Platform.OS === "web") return;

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
        const synthetic = toAppNotification({
          title: notification.request.content.title,
          body: notification.request.content.body,
          data: notification.request.content.data as Record<string, unknown>,
        });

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

  // Handle lumi:// URLs opened from outside the app — cold start (app.json's
  // `scheme` launched it) and while already running.
  useEffect(() => {
    Linking.getInitialURL().then((url) => {
      if (url) navigateToDeepLinkUrl(router, url);
    });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      navigateToDeepLinkUrl(router, url);
    });

    return () => subscription.remove();
  }, [router]);

  return <>{children}</>;
}
