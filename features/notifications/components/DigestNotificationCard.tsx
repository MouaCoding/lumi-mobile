import { Pressable, View, Text } from "react-native";
import { Newspaper } from "@/components/icons";
import { COLORS } from "@/constants/theme";
import type { AppNotification } from "../types";
import { useThemeColors } from "@/hooks/useThemeColors";

interface DigestNotificationCardProps {
  notification: AppNotification;
  onPress: (notification: AppNotification) => void;
}

export function DigestNotificationCard({
  notification,
  onPress,
}: DigestNotificationCardProps) {
  const isWeekly = notification.type === "weekly_digest_ready";
  const categorySlug = notification.data?.categorySlug as string | undefined;
  const digestType = isWeekly ? "Weekly Deep Dive" : "Daily Digest";
  const { iconPrimary } = useThemeColors();

  return (
    <Pressable
      onPress={() => onPress(notification)}
      className={`mx-4 rounded-2xl p-4 mb-3 ${
        notification.read ? "bg-card dark:bg-dark-card" : "bg-primary"
      } active:opacity-90`}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Newspaper
          size={20}
          weight="fill"
          color={notification.read ? iconPrimary : COLORS.primaryForeground}
        />
        <View className="flex-1">
          <Text
            className={`text-xs font-semibold uppercase tracking-wide ${
              notification.read ? "text-muted-foreground dark:text-dark-muted-foreground" : "text-white/70"
            }`}
          >
            {digestType}
            {categorySlug ? ` · ${formatCategory(categorySlug)}` : ""}
          </Text>
        </View>
        {!notification.read && (
          <View className="w-2 h-2 rounded-full bg-accent" />
        )}
      </View>

      <Text
        className={`text-base font-semibold leading-snug mb-1 ${
          notification.read ? "text-primary" : "text-white"
        }`}
      >
        {notification.title}
      </Text>
      <Text
        className={`text-sm leading-normal ${
          notification.read ? "text-muted-foreground dark:text-dark-muted-foreground" : "text-white/80"
        }`}
        numberOfLines={2}
      >
        {notification.body}
      </Text>

      <View className="flex-row items-center justify-between mt-3">
        <Text
          className={`text-xs ${
            notification.read ? "text-muted-foreground dark:text-dark-muted-foreground" : "text-white/60"
          }`}
        >
          {formatTimeAgo(notification.created_at)}
        </Text>
        <View
          className={`flex-row items-center gap-1 px-3 py-1 rounded-full ${
            notification.read ? "bg-primary/10 dark:bg-primary/20" : "bg-white/20"
          }`}
        >
          <Text
            className={`text-xs font-medium ${
              notification.read ? "text-primary dark:text-dark-foreground" : "text-white"
            }`}
          >
            Read Now
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function formatCategory(slug: string): string {
  return slug.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
