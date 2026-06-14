import { supabase } from "@/lib/supabase";
import type {
  AppNotification,
  DeliveryChannel,
  DeviceTokenRegistration,
  NotificationPreferences,
} from "../types";

const PAGE_SIZE = 20;

export interface FetchNotificationsParams {
  page?: number;
  unreadOnly?: boolean;
}

export interface FetchNotificationsResult {
  data: AppNotification[];
  hasMore: boolean;
  total: number;
}

export async function fetchNotifications(
  params: FetchNotificationsParams = {},
): Promise<FetchNotificationsResult> {
  const { page = 0, unreadOnly = false } = params;
  const from = page * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // Defense-in-depth: filter by the authenticated user explicitly instead of
  // trusting RLS alone. A single RLS regression would otherwise expose every
  // user's notifications through this unscoped read.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  let query = (supabase as any)
    .from("notifications")
    .select("*", { count: "exact" })
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (unreadOnly) {
    query = query.eq("read", false);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    data: (data ?? []) as AppNotification[],
    hasMore: (count ?? 0) > to + 1,
    total: count ?? 0,
  };
}

export async function fetchUnreadCount(): Promise<number> {
  // Defense-in-depth: scope to the authenticated user, not RLS alone.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return 0;

  const { count, error } = await (supabase as any)
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.user.id)
    .eq("read", false);

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { error } = await supabase.functions.invoke("mark-notification-read", {
    body: { notificationId },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { error } = await supabase.functions.invoke("mark-notification-read", {
    body: { markAll: true },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) throw error;
}

export async function registerDeviceToken(
  registration: DeviceTokenRegistration,
): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { error } = await supabase.functions.invoke("register-device-token", {
    body: registration,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) throw error;
}

export async function removeDeviceToken(expoPushToken?: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;

  await supabase.functions.invoke("register-device-token", {
    body: expoPushToken ? { expoPushToken } : {},
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "x-http-method-override": "DELETE",
    },
  });
}

// Inserts a notification row for the current user. Used by the dev-only
// "Send test notification" panel to exercise the full pipeline:
// Realtime → in-app banner → local OS notification (in Expo Go) → backend
// email/push fan-out (whichever channels are included).
export async function sendTestNotification(params: {
  channels: DeliveryChannel[];
  type?: AppNotification["type"];
  title?: string;
  body?: string;
}): Promise<void> {
  const { channels, type = "daily_digest_ready", title, body } = params;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await (supabase as any).from("notifications").insert({
    user_id: user.id,
    type,
    title: title ?? "Test notification",
    body:
      body ??
      `Sent via ${channels.join(" + ")} at ${new Date().toLocaleTimeString()}`,
    data: { test: true },
    priority: "normal",
    delivery_channels: channels,
    read: false,
  });

  if (error) throw error;
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences | null> {
  const { data, error } = await (supabase as any)
    .from("notification_preferences")
    .select("*")
    .maybeSingle();

  if (error) throw error;
  return data as NotificationPreferences | null;
}

export async function upsertNotificationPreferences(
  prefs: Partial<NotificationPreferences>,
): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await (supabase as any)
    .from("notification_preferences")
    .upsert(
      { ...prefs, user_id: user.id, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw error;
}
