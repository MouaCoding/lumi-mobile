import { Text, View } from "react-native";

interface FormMessageProps {
  message: string | null;
  tone?: "error" | "info";
}

/** Inline form feedback, announced by screen readers when it appears. */
export function FormMessage({ message, tone = "error" }: FormMessageProps) {
  if (!message) return null;
  const isError = tone === "error";
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={`rounded-xl px-4 py-3 border ${
        isError
          ? "bg-destructive/10 border-destructive/30"
          : "bg-primary/5 dark:bg-primary/15 border-primary/20"
      }`}
    >
      <Text
        className={`text-sm leading-relaxed ${
          isError ? "text-destructive" : "text-foreground dark:text-dark-foreground"
        }`}
      >
        {message}
      </Text>
    </View>
  );
}
