import { View, Text } from "react-native";

interface NotificationBadgeProps {
  count: number;
  size?: "sm" | "md";
}

export function NotificationBadge({ count, size = "sm" }: NotificationBadgeProps) {
  if (count <= 0) return null;

  const label = count > 99 ? "99+" : String(count);

  return (
    <View
      className={`absolute -top-1 -right-1 bg-accent rounded-full items-center justify-center ${
        size === "md" ? "min-w-[22px] h-[22px] px-1" : "min-w-[18px] h-[18px] px-0.5"
      }`}
    >
      <Text
        className={`text-white font-bold ${size === "md" ? "text-xs" : "text-[10px]"}`}
      >
        {label}
      </Text>
    </View>
  );
}
