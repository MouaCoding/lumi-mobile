import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { Sparkles } from "lucide-react-native";
import { COLORS } from "@/constants/theme";

export type LumiState =
  | "calm"
  | "glow"
  | "success"
  | "info"
  | "search-info"
  | "orb-loading";

interface LumiAnimationProps {
  state?: LumiState;
  size?: number;
}

const STATE_COLORS: Record<LumiState, string> = {
  calm: COLORS.primary,
  glow: COLORS.accent,
  success: COLORS.success,
  info: COLORS.companion,
  "search-info": COLORS.citation,
  "orb-loading": COLORS.primary,
};

export function LumiAnimation({ state = "calm", size = 80 }: LumiAnimationProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.88)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    scale.stopAnimation();
    opacity.stopAnimation();
    rotate.stopAnimation();
    scale.setValue(1);
    opacity.setValue(0.88);
    rotate.setValue(0);

    switch (state) {
      case "calm":
        Animated.loop(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.03, duration: 2200, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: 2200, useNativeDriver: true }),
          ])
        ).start();
        break;

      case "glow":
        Animated.loop(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.07, duration: 1100, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: 1100, useNativeDriver: true }),
          ])
        ).start();
        Animated.loop(
          Animated.sequence([
            Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.65, duration: 750, useNativeDriver: true }),
          ])
        ).start();
        break;

      case "success":
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.14, duration: 180, useNativeDriver: true }),
          Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 10 }),
        ]).start();
        break;

      case "info":
        Animated.loop(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.04, duration: 1600, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1, duration: 1600, useNativeDriver: true }),
          ])
        ).start();
        break;

      case "search-info":
        Animated.loop(
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.05, duration: 700, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 0.97, duration: 700, useNativeDriver: true }),
          ])
        ).start();
        Animated.loop(
          Animated.timing(rotate, { toValue: 1, duration: 3500, useNativeDriver: true })
        ).start();
        break;

      case "orb-loading":
        Animated.loop(
          Animated.timing(rotate, { toValue: 1, duration: 1300, useNativeDriver: true })
        ).start();
        Animated.loop(
          Animated.sequence([
            Animated.timing(opacity, { toValue: 1, duration: 550, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.45, duration: 550, useNativeDriver: true }),
          ])
        ).start();
        break;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const color = STATE_COLORS[state];
  const rotation = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ scale }, { rotate: rotation }],
        shadowColor: color,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.28,
        shadowRadius: 14,
        elevation: 10,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Inner glass highlight */}
      <View
        style={{
          position: "absolute",
          width: size * 0.38,
          height: size * 0.38,
          borderRadius: size * 0.19,
          backgroundColor: "rgba(255,255,255,0.22)",
          top: size * 0.13,
          left: size * 0.18,
        }}
      />
      {/* Lumi mark */}
      <Sparkles size={Math.round(size * 0.34)} color="rgba(255,255,255,0.92)" />
    </Animated.View>
  );
}
