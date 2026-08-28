import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { useNotificationStore } from "../stores/notificationStore";
import type { AppNotification } from "../types";
import { NOTIFICATIONS_QUERY_KEY } from "./useNotifications";
import { UNREAD_COUNT_QUERY_KEY } from "./useUnreadNotifications";
import { useNotificationPreferences } from "./useNotificationPreferences";
import { trackNotificationReceived } from "../utils/analytics";
import { isInQuietHours, isWeekend } from "../utils/quietHours";
import { isRunningInExpoGo, presentLocalNotification } from "../services/pushService";

// Debounce period after network restoration before reconnecting the realtime
// channel — avoids thrashing during a WiFi → cellular handoff.
const NETINFO_RECONNECT_DEBOUNCE_MS = 2_000;

export function useRealtimeNotifications(
  onNewNotification?: (notification: AppNotification) => void,
) {
  const { userId } = useAppStore();
  const { incrementUnread, pushBanner } = useNotificationStore();
  const { preferences: notificationPrefs } = useNotificationPreferences();
  const queryClient = useQueryClient();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read via ref inside the Realtime callback below so it always sees the
  // latest preferences without needing to resubscribe the channel on change.
  const notificationPrefsRef = useRef(notificationPrefs);
  notificationPrefsRef.current = notificationPrefs;

  useEffect(() => {
    if (!userId) return;

    function subscribe() {
      // Tear down any existing channel before creating a fresh one
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }

      const channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const notification = payload.new as AppNotification;

            // Prepend to query cache
            queryClient.setQueryData(
              [NOTIFICATIONS_QUERY_KEY, userId],
              (old: any) => {
                if (!old) return old;
                const firstPage = old.pages[0] ?? { data: [], hasMore: false, total: 0 };
                return {
                  ...old,
                  pages: [
                    {
                      ...firstPage,
                      data: [notification, ...firstPage.data],
                      total: firstPage.total + 1,
                    },
                    ...old.pages.slice(1),
                  ],
                };
              },
            );

            // Update unread count
            incrementUnread();
            queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_QUERY_KEY, userId] });

            // Track analytics
            trackNotificationReceived(notification);

            // Quiet hours + weekend mute suppress interruptive delivery
            // (in-app banner, and the Expo-Go local-notification mirror
            // below) — the notification still lands in the inbox and updates
            // the unread count above, it just doesn't pop up. Both are
            // configured per-user in notification settings
            // (docs/ENGINEERING_AUDIT.md §4 — previously unwired).
            const prefs = notificationPrefsRef.current;
            const quiet =
              isInQuietHours(prefs.quiet_hours_start, prefs.quiet_hours_end, prefs.timezone) ||
              (prefs.weekend_mute && isWeekend());

            if (!quiet) {
              // Queue in-app banner
              pushBanner(notification);

              // Expo Go fallback: remote push tokens are unavailable, so the
              // server-side Expo Push call cannot reach this device. Mirror the
              // notification to a local OS notification so the system tray
              // reflects the same delivery the user would see in production.
              if (
                isRunningInExpoGo &&
                notification.delivery_channels.includes("push")
              ) {
                void presentLocalNotification(notification);
              }
            }

            // External handler (e.g., provider's foreground banner)
            onNewNotification?.(notification);
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const updated = payload.new as AppNotification;
            queryClient.setQueryData(
              [NOTIFICATIONS_QUERY_KEY, userId],
              (old: any) => {
                if (!old) return old;
                return {
                  ...old,
                  pages: old.pages.map((page: any) => ({
                    ...page,
                    data: page.data.map((n: AppNotification) =>
                      n.id === updated.id ? { ...n, ...updated } : n,
                    ),
                  })),
                };
              },
            );
          },
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR") {
            console.warn("Realtime notifications channel error — resubscribing in 5s");
            retryTimeoutRef.current = setTimeout(() => {
              subscribe();
            }, 5_000);
          }
        });

      channelRef.current = channel;
    }

    // Initial subscription
    subscribe();

    // NetInfo listener: reconnect + re-fetch unread count whenever the device
    // regains internet connectivity (covers WiFi → cellular handoffs).
    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable) {
        clearTimeout(reconnectTimerRef.current!);
        reconnectTimerRef.current = setTimeout(() => {
          subscribe();
          // Catch up on any notifications received while offline
          queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_QUERY_KEY, userId] });
        }, NETINFO_RECONNECT_DEBOUNCE_MS);
      }
    });

    return () => {
      if (retryTimeoutRef.current !== null) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      unsubscribeNetInfo();
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId]);
}
