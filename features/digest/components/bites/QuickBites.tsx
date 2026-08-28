import { View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronRight } from "lucide-react-native";
import { useThemeColors } from "@/hooks/useThemeColors";
import type { BiteStory } from "./BiteCard";

interface QuickBitesProps {
  items: BiteStory[];
}

/**
 * "Also worth a bite" — a scannable list of secondary stories in Bites mode
 * (RFC-013). Each row opens the full story detail. Renders nothing when empty.
 */
export function QuickBites({ items }: QuickBitesProps) {
  const router = useRouter();
  const { iconMuted } = useThemeColors();

  if (!items.length) return null;

  return (
    <View className="mx-5 mb-4 mt-1">
      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs uppercase tracking-wider font-semibold mb-2">
        Also worth a bite
      </Text>
      <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl overflow-hidden">
        {items.map((story, i) => (
          <Pressable
            key={story.id}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push({ pathname: "/story/[id]", params: { id: story.id } });
            }}
            className={`flex-row items-center gap-2 px-4 py-3 active:opacity-70 ${
              i > 0 ? "border-t border-border dark:border-dark-border" : ""
            }`}
          >
            <Text
              className="flex-1 text-foreground dark:text-dark-foreground text-sm leading-snug"
              numberOfLines={2}
            >
              {story.title}
            </Text>
            <ChevronRight size={16} color={iconMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
