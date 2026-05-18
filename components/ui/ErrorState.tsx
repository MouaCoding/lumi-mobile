import { View, Text } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { Button } from "./Button";
import { useThemeColors } from "@/hooks/useThemeColors";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  message = "Lumi couldn't load this content. Tap to try again.",
  onRetry,
  className = "",
}: ErrorStateProps) {
  const { iconMuted } = useThemeColors();

  return (
    <View className={`items-center py-12 px-8 ${className}`}>
      <View className="mb-4">
        <AlertTriangle size={40} color={iconMuted} />
      </View>
      <Text className="text-foreground dark:text-dark-foreground font-semibold text-base text-center mb-1">
        {title}
      </Text>
      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm text-center leading-relaxed mb-6">
        {message}
      </Text>
      {onRetry && (
        <Button
          label="Try again"
          onPress={onRetry}
          variant="secondary"
          size="sm"
          fullWidth={false}
        />
      )}
    </View>
  );
}
