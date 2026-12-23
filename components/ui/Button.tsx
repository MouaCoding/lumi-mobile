import { ActivityIndicator, Pressable, Text, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, GRADIENTS, SHADOWS } from "@/constants/theme";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "premium" | "icon";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps {
  onPress?: () => void;
  children?: React.ReactNode;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "py-2.5 px-4 rounded-xl",
  md: "py-4 px-6 rounded-2xl",
  lg: "py-5 px-8 rounded-2xl",
};

const SIZE_TEXT: Record<ButtonSize, string> = {
  sm: "text-sm font-semibold",
  md: "text-button font-semibold",
  lg: "text-base font-semibold",
};

export function Button({
  onPress,
  children,
  label,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = true,
  icon,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;

  if (variant === "primary" || variant === "premium") {
    const gradientColors = variant === "premium" ? GRADIENTS.premium : GRADIENTS.copper;
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-disabled={isDisabled} aria-busy={loading}
        style={[{ opacity: isDisabled ? 0.5 : 1, width: fullWidth ? "100%" : undefined }, style]}
        className="active:opacity-75"
      >
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            {
              borderRadius: size === "sm" ? 12 : 16,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 8,
            },
            SIZE_CLASSES[size] === "py-2.5 px-4 rounded-xl"
              ? { paddingVertical: 10, paddingHorizontal: 16 }
              : size === "lg"
              ? { paddingVertical: 20, paddingHorizontal: 32 }
              : { paddingVertical: 16, paddingHorizontal: 24 },
            SHADOWS.floating,
          ]}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.primaryForeground} size="small" />
          ) : (
            <>
              {icon}
              <Text
                style={{ color: COLORS.primaryForeground }}
                className={SIZE_TEXT[size]}
              >
                {label ?? children}
              </Text>
            </>
          )}
        </LinearGradient>
      </Pressable>
    );
  }

  if (variant === "icon") {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-disabled={isDisabled} aria-busy={loading}
        className="w-10 h-10 rounded-full bg-muted dark:bg-dark-muted items-center justify-center active:opacity-70"
        style={[{ opacity: isDisabled ? 0.5 : 1 }, style]}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.primary} size="small" />
        ) : (
          children ?? icon
        )}
      </Pressable>
    );
  }

  const variantClasses: Record<string, string> = {
    secondary: "bg-muted dark:bg-dark-muted border border-border dark:border-dark-border",
    ghost: "bg-transparent",
    danger: "bg-destructive",
  };

  const variantTextColors: Record<string, string> = {
    secondary: "text-foreground dark:text-dark-foreground",
    ghost: "text-primary dark:text-dark-foreground",
    danger: "text-destructive-foreground",
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={isDisabled} aria-busy={loading}
      style={[{ opacity: isDisabled ? 0.5 : 1, width: fullWidth ? "100%" : undefined }, style]}
      className={`items-center justify-center flex-row gap-2 ${SIZE_CLASSES[size]} ${variantClasses[variant]} active:opacity-70`}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "danger" ? COLORS.destructiveForeground : COLORS.primary}
          size="small"
        />
      ) : (
        <>
          {icon}
          <Text className={`${SIZE_TEXT[size]} ${variantTextColors[variant]}`}>
            {label ?? children}
          </Text>
        </>
      )}
    </Pressable>
  );
}
