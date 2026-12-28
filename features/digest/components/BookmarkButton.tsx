import { Pressable, type GestureResponderEvent } from "react-native";
import * as Haptics from "expo-haptics";
import { BookmarkSimple } from "@/components/icons";
import { Pop } from "@/components/Motion";
import { useBookmarkToggle, useIsBookmarked } from "@/features/digest/hooks/useBookmarkToggle";
import { useThemeColors } from "@/hooks/useThemeColors";

interface BookmarkButtonProps {
  storyId: string;
  size?: number;
  label?: string;
  /** Replaces the plain toggle. */
  onPress?: () => void;
}

export function BookmarkButton({ storyId, size = 20, label = "Bookmark", onPress }: BookmarkButtonProps) {
  const isBookmarked = useIsBookmarked(storyId);
  const { toggle } = useBookmarkToggle();
  const { iconPrimary, iconMuted } = useThemeColors();

  const press = (event: GestureResponderEvent) => {
    // It usually sits on a card that opens the story.
    event.stopPropagation?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onPress) onPress();
    else toggle(storyId);
  };

  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={isBookmarked ? "Remove bookmark" : label}
      hitSlop={10}
      className="p-1 active:opacity-70"
    >
      <Pop when={isBookmarked}>
        <BookmarkSimple
          size={size}
          weight={isBookmarked ? "fill" : "regular"}
          color={isBookmarked ? iconPrimary : iconMuted}
        />
      </Pop>
    </Pressable>
  );
}
