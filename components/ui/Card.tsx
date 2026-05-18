import { View, ViewProps } from "react-native";
import { SHADOWS } from "@/constants/theme";

interface CardProps extends ViewProps {
  elevated?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Card({ elevated = false, children, className = "", style, ...props }: CardProps) {
  return (
    <View
      className={`bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-5 ${className}`}
      style={[elevated ? SHADOWS.elevated : SHADOWS.card, style]}
      {...props}
    >
      {children}
    </View>
  );
}
