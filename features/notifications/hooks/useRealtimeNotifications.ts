import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { useNotificationStore } from "../stores/notificationStore";
import type { AppNotification } from "../types";
import { NOTIFICATIONS_QUERY_KEY } from "./useNotifications";
import { UNREAD_COUNT_QUERY_KEY } from "./useUnreadNotifications";
import { trackNotificationReceived } from "../utils/analytics";

export function useRealtimeNotifications(
  onNewNotification?: (notification: AppNotification) => void,
) {
  const { userId } = useAppStore();
  const { incrementUnread, pushBanner } = useNotificationStore();
  const queryClient = useQueryClient();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!userId) return;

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

          // Queue in-app banner
          pushBanner(notification);

          // Track analytics
          trackNotificationReceived(notification);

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
            channelRef.current?.subscribe();
          }, 5_000);
        }
      });

    channelRef.current = channel;

    return () => {
      if (retryTimeoutRef.current !== null) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId]);
}
