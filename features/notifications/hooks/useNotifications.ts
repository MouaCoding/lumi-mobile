import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../services/notificationService";
import { useNotificationStore } from "../stores/notificationStore";
import { trackMarkRead, trackMarkAllRead } from "../utils/analytics";
import { useAppStore } from "@/lib/store";

export const NOTIFICATIONS_QUERY_KEY = "notifications";

export function useNotifications() {
  const { userId } = useAppStore();
  const { decrementUnread, setUnreadCount } = useNotificationStore();

  const query = useInfiniteQuery({
    queryKey: [NOTIFICATIONS_QUERY_KEY, userId],
    queryFn: ({ pageParam = 0 }) => fetchNotifications({ page: pageParam as number }),
    getNextPageParam: (last, pages) =>
      last.hasMore ? pages.length : undefined,
    initialPageParam: 0,
    enabled: Boolean(userId),
    staleTime: 30_000,
  });

  const notifications = query.data?.pages.flatMap((p) => p.data) ?? [];

  return {
    notifications,
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
  };
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  const { userId } = useAppStore();
  const { decrementUnread } = useNotificationStore();

  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY, userId] });

      const prev = queryClient.getQueryData([NOTIFICATIONS_QUERY_KEY, userId]);

      // Optimistic update
      queryClient.setQueryData([NOTIFICATIONS_QUERY_KEY, userId], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((n: any) =>
              n.id === notificationId
                ? { ...n, read: true, read_at: new Date().toISOString() }
                : n,
            ),
          })),
        };
      });

      decrementUnread();
      trackMarkRead(notificationId);
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData([NOTIFICATIONS_QUERY_KEY, userId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY, userId] });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  const { userId } = useAppStore();
  const { setUnreadCount } = useNotificationStore();

  return useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY, userId] });
      const prev = queryClient.getQueryData([NOTIFICATIONS_QUERY_KEY, userId]);

      queryClient.setQueryData([NOTIFICATIONS_QUERY_KEY, userId], (old: any) => {
        if (!old) return old;
        const now = new Date().toISOString();
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            data: page.data.map((n: any) => ({
              ...n,
              read: true,
              read_at: n.read_at ?? now,
            })),
          })),
        };
      });

      setUnreadCount(0);
      trackMarkAllRead();
      return { prev };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData([NOTIFICATIONS_QUERY_KEY, userId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY, userId] });
    },
  });
}
