import { Text } from "react-native";
import { Appear } from "@/components/Motion";
import { LumiAnimation, type LumiState } from "@/components/LumiAnimation";
import { Button } from "./Button";

interface EmptyStateProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Lumi's mood; asleep unless there's a better fit. */
  lumi?: LumiState;
  className?: string;
}

export function EmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
  lumi = "sleepy",
  className = "",
}: EmptyStateProps) {
  return (
    <Appear className={`items-center py-10 px-8 ${className}`}>
      <LumiAnimation state={lumi} size={140} />
      <Text className="text-foreground dark:text-dark-foreground font-semibold text-lg text-center mt-3 mb-2">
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
    </Appear>
  );
}
