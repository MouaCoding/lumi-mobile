import { Pressable, Text } from "react-native";
import type { AppIcon } from "@/components/icons";
import { TwoToneIcon } from "@/components/TwoToneIcon";

interface CategoryPillProps {
  label: string;
  icon?: AppIcon;
  active: boolean;
  onPress: () => void;
}

export function CategoryPill({ label, icon, active, onPress }: CategoryPillProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      // Phones read out "selected", browsers "pressed".
      aria-selected={active}
      aria-pressed={active}
      className={`flex-row items-center gap-1.5 px-4 py-2 rounded-full border active:opacity-80 ${
        active
          ? "bg-primary border-primary"
          : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
      }`}
    >
      {icon && <TwoToneIcon icon={icon} size={16} onPrimary={active} />}
      <Text
        className={`text-sm font-medium ${
          active ? "text-primary-foreground" : "text-foreground dark:text-dark-foreground"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
