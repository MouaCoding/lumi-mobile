import { supabase } from "@/lib/supabase";
import type {
  AppNotification,
  DeliveryChannel,
  DeviceTokenRegistration,
  NotificationPreferences,
} from "../types";

const PAGE_SIZE = 20;
/** Signing out waits for this, so it can't take long. */
const REMOVE_TOKEN_TIMEOUT_MS = 3_000;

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

  let query = supabase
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

  const { count, error } = await supabase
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

/** Stops push notifications on all the user's devices. Needs a session. */
export async function removeDeviceToken(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;

  const { error } = await supabase.functions.invoke("register-device-token", {
    method: "DELETE",
    body: {},
    headers: { Authorization: `Bearer ${session.access_token}` },
    timeout: REMOVE_TOKEN_TIMEOUT_MS,
  });
  if (error) throw error;
}

/**
 * Sends the user a notification the way the backend sends real ones. "deferred"
 * means their quiet hours or weekend mute held it back.
 */
export async function sendTestNotification(channels: DeliveryChannel[]): Promise<"sent" | "deferred"> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { data, error } = await supabase.functions.invoke("send-notification", {
    body: {
      userId: session.user.id,
      type: "daily_digest_ready",
      title: "Notifications work",
      body: "This is how Lumi tells you your digest is ready.",
      data: { test: true },
      channels,
    },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) throw error;
  return data?.deferred ? "deferred" : "sent";
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences | null> {
  const { data, error } = await supabase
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

  const { error } = await supabase
    .from("notification_preferences")
    .upsert(
      { ...prefs, user_id: user.id, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) throw error;
}
