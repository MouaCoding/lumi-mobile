import { Pressable, View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import type { AppNotification } from "../types";
import { getNotificationIcon } from "../utils/notificationIcon";
import { TwoToneIcon } from "@/components/TwoToneIcon";

interface NotificationCardProps {
  notification: AppNotification;
  onPress: (notification: AppNotification) => void;
  onMarkRead?: (id: string) => void;
}

const SWIPE_THRESHOLD = 80;
const CARD_HEIGHT = 88;

export function NotificationCard({
  notification,
  onPress,
  onMarkRead,
}: NotificationCardProps) {
  const translateX = useSharedValue(0);
  const actionOpacity = useSharedValue(0);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      // Only allow left swipe (negative x)
      if (e.translationX < 0) {
        translateX.value = e.translationX;
        actionOpacity.value = Math.min(1, Math.abs(e.translationX) / SWIPE_THRESHOLD);
      }
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE_THRESHOLD && onMarkRead && !notification.read) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
        runOnJS(onMarkRead)(notification.id);
      }
      translateX.value = withSpring(0, { damping: 20 });
      actionOpacity.value = withSpring(0);
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const actionStyle = useAnimatedStyle(() => ({
    opacity: actionOpacity.value,
  }));

  const timeAgo = formatTimeAgo(notification.created_at);
  const IconComponent = getNotificationIcon(notification.type);

  return (
    <View className="relative overflow-hidden">
      {/* Swipe action background */}
      <View className="absolute right-0 top-0 bottom-0 w-20">
        <Animated.View style={[{ flex: 1 }, actionStyle]}>
          <View className="flex-1 bg-primary items-center justify-center">
            <Text className="text-white text-xs font-medium">Mark{"\n"}Read</Text>
          </View>
        </Animated.View>
      </View>

      <GestureDetector gesture={panGesture}>
        <Animated.View style={cardStyle}>
          <Pressable
            onPress={() => onPress(notification)}
            className={`flex-row items-start px-4 py-4 gap-3 ${
              notification.read ? "bg-background dark:bg-dark-background" : "bg-card dark:bg-dark-card"
            } active:opacity-80`}
          >
            {/* Unread dot */}
            {!notification.read && (
              <View className="w-2 h-2 rounded-full bg-accent mt-1.5 shrink-0" />
            )}
            {notification.read && <View className="w-2 shrink-0" />}

            {/* Icon */}
            <View className="w-9 h-9 rounded-full bg-muted dark:bg-dark-muted items-center justify-center shrink-0">
              <TwoToneIcon icon={IconComponent} size={20} />
            </View>

            {/* Content */}
            <View className="flex-1 gap-0.5">
              <Text
                className={`text-sm leading-snug ${
                  notification.read
                    ? "text-muted-foreground dark:text-dark-muted-foreground font-normal"
                    : "text-primary dark:text-dark-foreground font-semibold"
                }`}
                numberOfLines={2}
              >
                {notification.title}
              </Text>
              <Text
                className="text-xs text-muted-foreground dark:text-dark-muted-foreground leading-normal"
                numberOfLines={2}
              >
                {notification.body}
              </Text>
              <Text className="text-[11px] text-muted-foreground mt-0.5">
                {timeAgo}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
