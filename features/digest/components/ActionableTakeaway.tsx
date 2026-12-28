import { View, Text } from "react-native";
import { Eye, TrendUp, Warning } from "@/components/icons";
import { COLORS, SHADOWS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

interface Takeaway {
  label: "Watch" | "Risk" | "Opportunity" | string;
  text: string;
}

interface ActionableTakeawayProps {
  takeaways: Takeaway[];
}

function iconForLabel(label: string, iconPrimary: string) {
  switch (label.toLowerCase()) {
    case "watch": return { Icon: Eye, color: iconPrimary, bg: "bg-primary/5 dark:bg-primary/10", text: "text-primary dark:text-teal-lighter" };
    case "risk": return { Icon: Warning, color: COLORS.warning, bg: "bg-yellow-50 dark:bg-yellow-950/30", text: "text-yellow-800 dark:text-yellow-300" };
    case "opportunity": return { Icon: TrendUp, color: COLORS.success, bg: "bg-green-50 dark:bg-green-950/30", text: "text-green-800 dark:text-green-300" };
    default: return { Icon: Eye, color: COLORS.accent, bg: "bg-accent/5 dark:bg-accent/10", text: "text-accent" };
  }
}

export function ActionableTakeaway({ takeaways }: ActionableTakeawayProps) {
  const { iconPrimary } = useThemeColors();
  if (!takeaways.length) return null;

  return (
    <View className="mx-4 mb-4 rounded-2xl border border-border dark:border-dark-border overflow-hidden" style={SHADOWS.soft}>
      {takeaways.map((item, i) => {
        const { Icon, color, bg, text } = iconForLabel(item.label, iconPrimary);
        return (
          <View
            key={i}
            className={`${bg} p-4 ${i < takeaways.length - 1 ? "border-b border-border dark:border-dark-border" : ""}`}
          >
            <View className="flex-row items-center gap-1.5 mb-1">
              <Icon size={14} weight="bold" color={color} />
              <Text className={`text-[10px] font-semibold uppercase tracking-widest ${text}`}>
                {item.label}
              </Text>
            </View>
            <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
              {item.text}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
