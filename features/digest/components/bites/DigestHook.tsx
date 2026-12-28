import { View, Text } from "react-native";
import { Hash } from "@/components/icons";
import { useThemeColors } from "@/hooks/useThemeColors";

interface DigestHookProps {
  hookText: string | null | undefined;
}

/**
 * "Today's number" — a one-line framing for the day's Bites digest (RFC-013).
 * Renders nothing when no hook is available (never fabricated server-side).
 */
export function DigestHook({ hookText }: DigestHookProps) {
  const { iconAccent } = useThemeColors();
  if (!hookText) return null;

  return (
    <View className="mx-5 mb-4 bg-accent/5 border border-accent/20 rounded-2xl p-4">
      <View className="flex-row items-center gap-1.5 mb-1.5">
        <Hash size={14} weight="bold" color={iconAccent} />
        <Text className="text-accent text-[11px] font-semibold uppercase tracking-wider">
          Today&apos;s number
        </Text>
      </View>
      <Text className="text-foreground dark:text-dark-foreground text-base leading-snug">
        {hookText}
      </Text>
    </View>
  );
}
