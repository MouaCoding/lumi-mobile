import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Bell } from "@/components/icons";
import { Pop } from "@/components/Motion";
import { NotificationBadge } from "./NotificationBadge";
import { useNotificationStore } from "../stores/notificationStore";
import { useThemeColors } from "@/hooks/useThemeColors";

interface NotificationBellProps {
  size?: number;
}

export function NotificationBell({ size = 24 }: NotificationBellProps) {
  const router = useRouter();
  const { unreadCount } = useNotificationStore();
  const { iconPrimary } = useThemeColors();

  return (
    <Pressable
      onPress={() => router.push("/notifications")}
      className="relative p-2 active:opacity-70"
      hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
      accessibilityLabel={
        unreadCount > 0
          ? `${unreadCount} unread notifications`
          : "Notifications"
      }
      accessibilityRole="button"
    >
      <Pop when={unreadCount > 0}>
        <Bell size={size} weight={unreadCount > 0 ? "fill" : "regular"} color={iconPrimary} />
      </Pop>
      <NotificationBadge count={unreadCount} />
    </Pressable>
  );
}
