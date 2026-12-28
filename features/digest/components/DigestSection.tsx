import { View, Text } from "react-native";
import type { AppIcon } from "@/components/icons";
import { COLORS } from "@/constants/theme";

interface DigestSectionProps {
  label: string;
  description?: string;
  icon?: AppIcon;
  iconColor?: string;
  accent?: boolean;
}

export function DigestSection({ label, description, icon: Icon, iconColor = COLORS.accent, accent }: DigestSectionProps) {
  return (
    <View className={`px-5 pt-5 pb-2 ${accent ? "mt-1" : ""}`}>
      <View className="flex-row items-center gap-2">
        {Icon && <Icon size={16} weight="fill" color={iconColor} />}
        <Text className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-dark-muted-foreground">
          {label}
        </Text>
      </View>
      {description && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5 leading-relaxed">
          {description}
        </Text>
      )}
    </View>
  );
}
