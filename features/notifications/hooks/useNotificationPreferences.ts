import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotificationPreferences,
  upsertNotificationPreferences,
} from "../services/notificationService";
import type { NotificationPreferences } from "../types";
import { getUserTimezone } from "../utils/quietHours";
import { useAppStore } from "@/lib/store";

export const PREFS_QUERY_KEY = "notification_preferences";

export function useNotificationPreferences() {
  const { userId } = useAppStore();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [PREFS_QUERY_KEY, userId],
    queryFn: fetchNotificationPreferences,
    enabled: Boolean(userId),
    staleTime: 5 * 60_000,
    placeholderData: defaultPreferences(),
  });

  const mutation = useMutation({
    mutationFn: upsertNotificationPreferences,
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey: [PREFS_QUERY_KEY, userId] });
      const prev = queryClient.getQueryData([PREFS_QUERY_KEY, userId]);

      queryClient.setQueryData([PREFS_QUERY_KEY, userId], (old: NotificationPreferences | null) => ({
        ...defaultPreferences(),
        ...old,
        ...updates,
        updated_at: new Date().toISOString(),
      }));

      return { prev };
    },
    onError: (_err, _updates, ctx) => {
      if (ctx?.prev !== undefined) {
        queryClient.setQueryData([PREFS_QUERY_KEY, userId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [PREFS_QUERY_KEY, userId] });
    },
  });

  return {
    preferences: query.data ?? defaultPreferences(),
    isLoading: query.isLoading,
    isSaving: mutation.isPending,
    updatePreferences: mutation.mutate,
    updatePreferencesAsync: mutation.mutateAsync,
  };
}

function defaultPreferences(): NotificationPreferences {
  return {
    user_id: "",
    push_enabled: true,
    email_enabled: true,
    in_app_enabled: true,
    breaking_news_enabled: false,
    digest_reminders_enabled: true,
    marketing_enabled: false,
    quiet_hours_start: null,
    quiet_hours_end: null,
    timezone: getUserTimezone(),
    weekend_mute: false,
    updated_at: new Date().toISOString(),
  };
}
