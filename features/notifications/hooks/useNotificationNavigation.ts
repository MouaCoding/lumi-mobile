import { useCallback } from "react";
import { useRouter } from "expo-router";
import type { AppNotification } from "../types";
import { navigateFromNotification } from "../utils/deepLinking";
import { trackNotificationOpened } from "../utils/analytics";

export function useNotificationNavigation() {
  const router = useRouter();

  const navigate = useCallback(
    (
      notification: AppNotification,
      source: "push" | "in_app" | "notification_center" = "notification_center",
    ) => {
      trackNotificationOpened(notification, source);
      navigateFromNotification(router, notification);
    },
    [router],
  );

  return { navigate };
}
