import { Pressable, Text } from "react-native";

interface CategoryPillProps {
  label: string;
  emoji?: string;
  active: boolean;
  onPress: () => void;
}

export function CategoryPill({ label, emoji, active, onPress }: CategoryPillProps) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-1.5 px-4 py-2 rounded-full border ${
        active
          ? "bg-primary border-primary"
          : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
      }`}
    >
      {emoji && <Text className="text-sm">{emoji}</Text>}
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
