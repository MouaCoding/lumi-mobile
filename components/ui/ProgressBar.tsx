import { useEffect, useRef } from "react";
import { Animated, View, Text } from "react-native";
import { MOTION } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

interface ProgressBarProps {
  step: number;
  totalSteps: number;
  showLabel?: boolean;
}

export function ProgressBar({ step, totalSteps, showLabel = true }: ProgressBarProps) {
  const { progressFill } = useThemeColors();
  // Each step is its own screen, so the bar picks up where the last one left it.
  const progress = useRef(new Animated.Value(((step - 1) / totalSteps) * 100)).current;
  const targetWidth = (step / totalSteps) * 100;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: targetWidth,
      duration: MOTION.layout,
      useNativeDriver: false,
    }).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetWidth]);

  const animatedWidth = progress.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <View>
      <View className="h-1 bg-muted dark:bg-dark-muted rounded-full overflow-hidden">
        <Animated.View
          style={{
            height: "100%",
            width: animatedWidth,
            backgroundColor: progressFill,
            borderRadius: 9999,
          }}
        />
      </View>
      {showLabel && (
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs mt-1.5">
          Step {step} of {totalSteps}
        </Text>
      )}
    </View>
  );
}
