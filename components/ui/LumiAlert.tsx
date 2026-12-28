import { Pressable, Text, View } from "react-native";
import { X } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { useThemeColors } from "@/hooks/useThemeColors";
import type { LumiTone } from "@/lib/dialog";

const BOX: Record<LumiTone, string> = {
  success: "bg-success/10 border-success/40 dark:bg-success/20",
  info: "bg-citation/15 border-citation/50 dark:bg-citation/25",
  warning: "bg-warning/10 border-warning/50 dark:bg-warning/15",
  danger: "bg-destructive/10 border-destructive/40 dark:bg-destructive/15",
};

interface LumiAlertProps {
  tone: LumiTone;
  title?: string;
  message?: string;
  onDismiss?: () => void;
  /** Lumi's size. */
  size?: number;
}

/** A message in the page, read out by screen readers when it appears. */
export function LumiAlert({ tone, title, message, onDismiss, size = 56 }: LumiAlertProps) {
  const { iconMuted } = useThemeColors();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion={tone === "danger" || tone === "warning" ? "assertive" : "polite"}
      // Solid underneath, so a tinted message is readable on top of other content.
      className="bg-card dark:bg-dark-card rounded-2xl"
    >
      <View
        className={`flex-row items-center gap-2 border rounded-2xl pl-2 pr-3 py-2 ${BOX[tone]}`}
      >
        <LumiAnimation state={tone} size={size} />
        <View className="flex-1 py-1">
          {title && (
            <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm leading-snug">
              {title}
            </Text>
          )}
          {message && (
            <Text
              className={`text-foreground dark:text-dark-foreground text-sm leading-snug ${title ? "mt-0.5" : ""}`}
            >
              {message}
            </Text>
          )}
        </View>
        {onDismiss && (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            className="w-11 h-11 -mr-2 items-center justify-center active:opacity-60"
          >
            <X size={18} color={iconMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
