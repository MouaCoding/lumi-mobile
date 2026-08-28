import { useEffect, useRef } from "react";
import { Pressable, View, Text } from "react-native";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import { useNotificationStore } from "../stores/notificationStore";
import { useNotificationNavigation } from "../hooks/useNotificationNavigation";
import { trackNotificationDismissed } from "../utils/analytics";
import { getNotificationIcon } from "../utils/notificationIcon";
import type { AppNotification } from "../types";

const BANNER_TIMEOUT_MS = 4_500;
const DISMISS_SWIPE_THRESHOLD = -50;

export function InAppNotificationBanner() {
  const { bannerQueue, dismissBanner } = useNotificationStore();
  const { navigate } = useNotificationNavigation();
  const insets = useSafeAreaInsets();

  const current = bannerQueue[bannerQueue.length - 1] ?? null;

  if (!current) return null;

  return (
    <Banner
      key={current.id}
      notification={current.notification}
      topInset={insets.top}
      onDismiss={() => dismissBanner(current.id)}
      onPress={() => {
        dismissBanner(current.id);
        navigate(current.notification, "in_app");
      }}
    />
  );
}

interface BannerProps {
  notification: AppNotification;
  topInset: number;
  onDismiss: () => void;
  onPress: () => void;
}

function Banner({ notification, topInset, onDismiss, onPress }: BannerProps) {
  const translateY = useSharedValue(-200);
  const opacity = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function dismiss() {
    if (timerRef.current) clearTimeout(timerRef.current);
    opacity.value = withTiming(0, { duration: 200 });
    translateY.value = withSpring(-200, { damping: 20 }, () => {
      runOnJS(onDismiss)();
    });
    runOnJS(trackNotificationDismissed)(notification);
  }

  useEffect(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    translateY.value = withSpring(0, { damping: 16, stiffness: 150 });
    opacity.value = withTiming(1, { duration: 200 });

    timerRef.current = setTimeout(dismiss, BANNER_TIMEOUT_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const panGesture = Gesture.Pan()
    .activeOffsetY([-5, 5])
    .onUpdate((e) => {
      if (e.translationY < 0) {
        translateY.value = e.translationY;
        opacity.value = 1 - Math.abs(e.translationY) / 100;
      }
    })
    .onEnd((e) => {
      if (e.translationY < DISMISS_SWIPE_THRESHOLD) {
        runOnJS(dismiss)();
      } else {
        translateY.value = withSpring(0);
        opacity.value = withTiming(1);
      }
    });

  const bannerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const IconComponent = getNotificationIcon(notification.type);

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          bannerStyle,
          {
            position: "absolute",
            top: topInset + 8,
            left: 16,
            right: 16,
            zIndex: 1000,
          },
        ]}
      >
        <Pressable
          onPress={onPress}
          className="bg-primary rounded-2xl p-3 flex-row items-center gap-3 shadow-lg active:opacity-90"
        >
          <View className="w-9 h-9 rounded-full bg-white/20 items-center justify-center shrink-0">
            <IconComponent size={16} color="white" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-semibold text-sm" numberOfLines={1}>
              {notification.title}
            </Text>
            <Text className="text-white/80 text-xs mt-0.5" numberOfLines={2}>
              {notification.body}
            </Text>
          </View>
          <Pressable
            onPress={dismiss}
            hitSlop={8}
            className="w-6 h-6 items-center justify-center"
          >
            <X size={14} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}
