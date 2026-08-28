import type { AppNotification, NotificationGroup, NotificationGroupKey } from "../types";

export function groupNotifications(
  notifications: AppNotification[],
): NotificationGroup[] {
  const now = new Date();
  const today = startOfDay(now);
  const yesterday = startOfDay(new Date(now.getTime() - 86_400_000));
  const weekAgo = startOfDay(new Date(now.getTime() - 7 * 86_400_000));

  const groups: Record<NotificationGroupKey, AppNotification[]> = {
    today: [],
    yesterday: [],
    this_week: [],
    earlier: [],
  };

  for (const n of notifications) {
    const d = new Date(n.created_at);
    if (d >= today) groups.today.push(n);
    else if (d >= yesterday) groups.yesterday.push(n);
    else if (d >= weekAgo) groups.this_week.push(n);
    else groups.earlier.push(n);
  }

  return [
    { label: "Today", data: groups.today },
    { label: "Yesterday", data: groups.yesterday },
    { label: "This Week", data: groups.this_week },
    { label: "Earlier", data: groups.earlier },
  ].filter((g) => g.data.length > 0);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
