import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { fetchUnreadCount } from "../services/notificationService";
import { useNotificationStore } from "../stores/notificationStore";
import { useAppStore } from "@/lib/store";

export const UNREAD_COUNT_QUERY_KEY = "notifications_unread_count";

export function useUnreadNotifications() {
  const { userId } = useAppStore();
  const { setUnreadCount, unreadCount } = useNotificationStore();

  const query = useQuery({
    queryKey: [UNREAD_COUNT_QUERY_KEY, userId],
    queryFn: fetchUnreadCount,
    enabled: Boolean(userId),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });

  useEffect(() => {
    if (query.data !== undefined) {
      setUnreadCount(query.data);
    }
  }, [query.data]);

  return {
    unreadCount,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
