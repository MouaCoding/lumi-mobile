import { useState } from "react";
import { Linking, Modal, View, Text, Pressable } from "react-native";
import { Broadcast, Fire, Newspaper, type AppIcon } from "@/components/icons";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { LumiAnimation } from "@/components/LumiAnimation";
import { usePushPermissions } from "../hooks/usePushPermissions";

interface NotificationPermissionModalProps {
  visible: boolean;
  onDismiss: () => void;
  /** The user allowed notifications. */
  onGranted: () => void;
}

export function NotificationPermissionModal({
  visible,
  onDismiss,
  onGranted,
}: NotificationPermissionModalProps) {
  const { requestPermission, isRequesting } = usePushPermissions();
  // Phones only ask once or twice. After that, the switch is in their settings.
  const [isBlocked, setIsBlocked] = useState(false);

  async function handleEnable() {
    if (isBlocked) {
      onDismiss();
      await Linking.openSettings();
      return;
    }
    if ((await requestPermission()) === "granted") {
      onDismiss();
      onGranted();
    } else {
      setIsBlocked(true);
    }
  }

  const FEATURES: { icon: AppIcon; label: string }[] = [
    { icon: Newspaper, label: "Daily digest alerts" },
    { icon: Broadcast, label: "Breaking news on your topics" },
    { icon: Fire, label: "Reading streak reminders" },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View className="flex-1 bg-black/50 items-center justify-center px-6">
        <View className="bg-background dark:bg-dark-card rounded-3xl p-6 w-full max-w-sm">
          <View className="items-center">
            <LumiAnimation state="info" size={120} />
          </View>

          <Text className="text-xl font-bold text-primary dark:text-dark-foreground text-center mb-2">
            {isBlocked ? "Your phone is blocking them" : "Want a heads-up?"}
          </Text>
          <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed mb-6">
            {isBlocked
              ? "Notifications for Lumi are off in your phone's settings. Turn them on there, then come back and flip the switch again."
              : "Lumi can tell you when your digest is ready, and when there's big news on your topics."}
          </Text>

          {/* Features list */}
          <View className="gap-2 mb-6">
            {FEATURES.map((item) => (
              <View key={item.label} className="flex-row items-center gap-3">
                <View className="w-8 h-8 rounded-full bg-primary/10 dark:bg-primary/20 items-center justify-center">
                  <TwoToneIcon icon={item.icon} size={18} />
                </View>
                <Text className="text-sm text-primary dark:text-dark-foreground font-medium">{item.label}</Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={handleEnable}
            disabled={isRequesting}
            className="bg-primary rounded-xl py-3.5 items-center mb-3 active:opacity-80"
          >
            <Text className="text-white font-semibold text-base">
              {isRequesting ? "Requesting…" : isBlocked ? "Open settings" : "Turn on notifications"}
            </Text>
          </Pressable>

          <Pressable onPress={onDismiss} className="py-2 items-center active:opacity-70">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">Not now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
