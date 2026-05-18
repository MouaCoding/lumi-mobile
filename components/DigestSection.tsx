import { View, Text } from "react-native";
import type { LucideIcon } from "lucide-react-native";

interface DigestSectionProps {
  label: string;
  description?: string;
  icon?: LucideIcon;
  iconColor?: string;
  accent?: boolean;
}

export function DigestSection({ label, description, icon: Icon, iconColor = "#c47c3a", accent }: DigestSectionProps) {
  return (
    <View className={`px-5 pt-5 pb-2 ${accent ? "mt-1" : ""}`}>
      <View className="flex-row items-center gap-2">
        {Icon && <Icon size={14} color={iconColor} />}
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
