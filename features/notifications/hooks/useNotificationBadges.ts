import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { useNotificationStore } from "../stores/notificationStore";
import { setBadgeCount, clearBadge } from "../services/pushService";
import { useAppStore } from "@/lib/store";

export function useNotificationBadges() {
  const { unreadCount } = useNotificationStore();
  const { isAuthenticated } = useAppStore();
  const appState = useRef<AppStateStatus>(AppState.currentState);

  // Sync badge count whenever unread count changes
  useEffect(() => {
    if (!isAuthenticated) return;
    setBadgeCount(unreadCount);
  }, [unreadCount, isAuthenticated]);

  // Clear badge when app comes to foreground
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (
        appState.current.match(/inactive|background/) &&
        next === "active" &&
        isAuthenticated
      ) {
        // Badge will be reset by the actual unread count sync
        // We just ensure it's in sync
        setBadgeCount(unreadCount);
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [unreadCount, isAuthenticated]);

  // Clear badge on sign out
  useEffect(() => {
    if (!isAuthenticated) {
      clearBadge();
    }
  }, [isAuthenticated]);
}
