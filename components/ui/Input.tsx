import { useState } from "react";
import {
  TextInput,
  TextInputProps,
  View,
  Text,
} from "react-native";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface InputProps extends Omit<TextInputProps, "style"> {
  label?: string;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
  containerClassName?: string;
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
}

export function Input({
  label,
  error,
  hint,
  rightElement,
  containerClassName = "",
  ref,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const { placeholder } = useThemeColors();

  return (
    <View className={`gap-1.5 ${containerClassName}`}>
      {label && (
        <Text className="text-foreground dark:text-dark-foreground text-sm font-medium">{label}</Text>
      )}

      <View
        className={`flex-row items-center h-11 rounded-lg border bg-input dark:bg-dark-input px-3 ${
          error
            ? "border-destructive"
            : focused
            ? "border-primary dark:border-dark-foreground"
            : "border-border dark:border-dark-border"
        }`}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          // The border around it shows the focus.
          className="flex-1 text-foreground dark:text-dark-foreground text-sm web:outline-none"
          placeholderTextColor={placeholder}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
        />
        {rightElement && <View className="ml-2">{rightElement}</View>}
      </View>

      {!!error && (
        <Text className="text-destructive text-xs">{error}</Text>
      )}
      {hint && !error && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">{hint}</Text>
      )}
    </View>
  );
}
