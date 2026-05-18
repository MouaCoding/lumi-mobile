import { ComponentType } from "react";
import { View, Text } from "react-native";
import { FileText } from "lucide-react-native";
import { Button } from "./Button";
import { useThemeColors } from "@/hooks/useThemeColors";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

interface EmptyStateProps {
  icon?: IconComponent;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon = FileText,
  title,
  subtitle,
  actionLabel,
  onAction,
  className = "",
}: EmptyStateProps) {
  const { iconMuted } = useThemeColors();

  return (
    <View className={`items-center py-16 px-8 ${className}`}>
      <View className="mb-4">
        <Icon size={48} color={iconMuted} />
      </View>
      <Text className="text-foreground dark:text-dark-foreground font-semibold text-lg text-center mb-2">
        {title}
      </Text>
      {subtitle && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm text-center leading-relaxed mb-6">
          {subtitle}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          size="sm"
          fullWidth={false}
        />
      )}
    </View>
  );
}
