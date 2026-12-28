import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { X } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { biteIntro } from "@/features/digest/lib/lumiBite";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAppStore } from "@/lib/store";

interface LumiBiteProps {
  story: {
    id: string;
    title: string;
    summary?: string | null;
    category_slug?: string | null;
    read_time_minutes?: number | null;
  };
  /** Called when the user opens or closes it. */
  onFinish: () => void;
}

/** One story picked for this user, carried in by Lumi at the top of the feed. */
export function LumiBite({ story, onFinish }: LumiBiteProps) {
  const router = useRouter();
  const tone = useAppStore((s) => s.preferences.tone);
  const { iconMuted } = useThemeColors();
  const intro = biteIntro(tone, story.category_slug ?? "");

  const open = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/story/${story.id}`);
    onFinish();
  };
  const close = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onFinish();
  };

  return (
    // Lumi flies in from the card's left edge, which hides it until then.
    <View className="mx-4 mb-4 rounded-3xl bg-accent/10 border border-accent/30 overflow-hidden">
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${intro}. ${story.title}`}
        className="flex-row items-center active:opacity-70"
      >
        <LumiAnimation state="bite" size={116} />
        <View className="flex-1 pl-1 pr-12 py-4">
          <Text className="text-accent-dark dark:text-accent-light text-xs font-semibold">
            {intro}
          </Text>
          <Text
            className="text-foreground dark:text-dark-foreground font-display text-lg leading-snug mt-1"
            numberOfLines={3}
          >
            {story.title}
          </Text>
          {!!story.read_time_minutes && (
            <Text className="text-foreground/70 dark:text-dark-foreground/70 text-xs mt-1.5">
              {story.read_time_minutes} min read
            </Text>
          )}
        </View>
      </Pressable>
      <Pressable
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Hide today's pick"
        className="absolute top-0 right-0 w-11 h-11 items-center justify-center active:opacity-60"
      >
        <X size={18} color={iconMuted} />
      </Pressable>
    </View>
  );
}
