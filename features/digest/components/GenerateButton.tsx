import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { CaretRight } from "@/components/icons";
import { LumiAnimation, LumiPortrait } from "@/components/LumiAnimation";
import { MOTION } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

const SWAP = FadeIn.duration(MOTION.state);

interface GenerateButtonProps {
  label: string;
  hint: string;
  busyLabel: string;
  isGenerating: boolean;
  onPress: () => void;
}

/** Asks for a new digest. Lumi reads the news while it's being made. */
export function GenerateButton({ label, hint, busyLabel, isGenerating, onPress }: GenerateButtonProps) {
  const { iconMuted } = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={isGenerating}
      accessibilityRole="button"
      aria-busy={isGenerating}
      className="flex-row items-center gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl pl-3 pr-4 py-2.5 active:opacity-70"
    >
      <View className="w-14 h-14 items-center justify-center">
        <Animated.View key={isGenerating ? "busy" : "idle"} entering={SWAP}>
          {isGenerating ? <LumiAnimation state="reading" size={64} /> : <LumiPortrait size={44} />}
        </Animated.View>
      </View>
      <View className="flex-1">
        <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
          {isGenerating ? busyLabel : label}
        </Text>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-0.5">
          {isGenerating ? "This usually takes 10 to 30 seconds" : hint}
        </Text>
      </View>
      {!isGenerating && <CaretRight size={16} color={iconMuted} />}
    </Pressable>
  );
}
