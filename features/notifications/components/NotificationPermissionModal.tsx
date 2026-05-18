import { ComponentType } from "react";
import { Modal, View, Text, Pressable } from "react-native";
import { Bell, Sparkles, Zap, Flame } from "lucide-react-native";
import { usePushPermissions } from "../hooks/usePushPermissions";
import { useThemeColors } from "@/hooks/useThemeColors";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

interface NotificationPermissionModalProps {
  visible: boolean;
  onDismiss: () => void;
}

export function NotificationPermissionModal({
  visible,
  onDismiss,
}: NotificationPermissionModalProps) {
  const { requestPermission, isRequesting } = usePushPermissions();
  const { iconPrimary } = useThemeColors();

  async function handleEnable() {
    await requestPermission();
    onDismiss();
  }

  const FEATURES: { Icon: IconComponent; label: string }[] = [
    { Icon: Sparkles, label: "Daily digest alerts" },
    { Icon: Zap,      label: "Breaking news on your topics" },
    { Icon: Flame,    label: "Reading streak reminders" },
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
          {/* Icon */}
          <View className="w-16 h-16 rounded-2xl bg-primary items-center justify-center self-center mb-4">
            <Bell size={28} color="white" />
          </View>

          <Text className="text-xl font-bold text-primary dark:text-dark-foreground text-center mb-2">
            Stay in the loop
          </Text>
          <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed mb-6">
            Enable notifications to know when your daily digest is ready and catch
            breaking stories on topics you care about.
          </Text>

          {/* Features list */}
          <View className="gap-2 mb-6">
            {FEATURES.map((item) => (
              <View key={item.label} className="flex-row items-center gap-3">
                <View className="w-8 h-8 rounded-full bg-primary/10 dark:bg-primary/20 items-center justify-center">
                  <item.Icon size={16} color={iconPrimary} />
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
              {isRequesting ? "Requesting…" : "Enable Notifications"}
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
