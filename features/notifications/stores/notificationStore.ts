import { create } from "zustand";
import type { AppNotification } from "../types";

export interface InAppBanner {
  id: string;
  notification: AppNotification;
}

interface NotificationState {
  unreadCount: number;
  hasPermission: boolean;
  permissionChecked: boolean;
  bannerQueue: InAppBanner[];
  lastSeenNotificationId: string | null;

  setUnreadCount: (count: number) => void;
  incrementUnread: () => void;
  decrementUnread: (by?: number) => void;
  setHasPermission: (v: boolean) => void;
  setPermissionChecked: (v: boolean) => void;
  pushBanner: (notification: AppNotification) => void;
  dismissBanner: (id: string) => void;
  setLastSeenNotificationId: (id: string) => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  hasPermission: false,
  permissionChecked: false,
  bannerQueue: [],
  lastSeenNotificationId: null,

  setUnreadCount: (count) => set({ unreadCount: Math.max(0, count) }),
  incrementUnread: () =>
    set((s) => ({ unreadCount: s.unreadCount + 1 })),
  decrementUnread: (by = 1) =>
    set((s) => ({ unreadCount: Math.max(0, s.unreadCount - by) })),
  setHasPermission: (v) => set({ hasPermission: v }),
  setPermissionChecked: (v) => set({ permissionChecked: v }),
  pushBanner: (notification) =>
    set((s) => ({
      bannerQueue: [
        ...s.bannerQueue.filter((b) => b.id !== notification.id),
        { id: notification.id, notification },
      ].slice(-3), // max 3 in queue
    })),
  dismissBanner: (id) =>
    set((s) => ({
      bannerQueue: s.bannerQueue.filter((b) => b.id !== id),
    })),
  setLastSeenNotificationId: (id) => set({ lastSeenNotificationId: id }),
  reset: () =>
    set({
      unreadCount: 0,
      bannerQueue: [],
      lastSeenNotificationId: null,
    }),
}));
