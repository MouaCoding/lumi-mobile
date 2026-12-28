import { useEffect, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { MOTION } from "@/constants/theme";
import { useReduceMotion } from "@/hooks/useReduceMotion";

// Rendered from animations/lumi (see its README). Metro needs literal paths.
const ART = {
  calm: [require("@/assets/lumi/calm.webp"), require("@/assets/lumi/calm-still.webp")],
  hello: [require("@/assets/lumi/hello.webp"), require("@/assets/lumi/hello-still.webp")],
  happy: [require("@/assets/lumi/happy.webp"), require("@/assets/lumi/happy-still.webp")],
  success: [require("@/assets/lumi/success.webp"), require("@/assets/lumi/success-still.webp")],
  info: [require("@/assets/lumi/info.webp"), require("@/assets/lumi/info-still.webp")],
  warning: [require("@/assets/lumi/warning.webp"), require("@/assets/lumi/warning-still.webp")],
  danger: [require("@/assets/lumi/danger.webp"), require("@/assets/lumi/danger-still.webp")],
  loading: [require("@/assets/lumi/loading.webp"), require("@/assets/lumi/loading-still.webp")],
  bite: [require("@/assets/lumi/bite.webp"), require("@/assets/lumi/bite-still.webp")],
  sleepy: [require("@/assets/lumi/sleepy.webp"), require("@/assets/lumi/sleepy-still.webp")],
  reading: [require("@/assets/lumi/reading.webp"), require("@/assets/lumi/reading-still.webp")],
  shy: [require("@/assets/lumi/shy.webp"), require("@/assets/lumi/shy-still.webp")],
  love: [require("@/assets/lumi/love.webp"), require("@/assets/lumi/love-still.webp")],
  wow: [require("@/assets/lumi/wow.webp"), require("@/assets/lumi/wow-still.webp")],
  idea: [require("@/assets/lumi/idea.webp"), require("@/assets/lumi/idea-still.webp")],
};
const PORTRAIT = require("@/assets/lumi/portrait.webp");

export type LumiState = keyof typeof ART;
export const LUMI_STATES = Object.keys(ART) as LumiState[];

/** Two or three rounds of the scenes that loop. */
const REST_AFTER_MS = 6_000;

interface LumiAnimationProps {
  state?: LumiState;
  size?: number;
  /** Settles down after a few seconds. For screens people stay on to read. */
  rest?: boolean;
}

/**
 * Lumi, the app's character. Decorative: screen readers skip it, so the text
 * next to it has to carry the meaning.
 */
export function LumiAnimation({ state = "calm", size = 96, rest = false }: LumiAnimationProps) {
  const reduceMotion = useReduceMotion();
  const [firstState] = useState(state);
  const [restingState, setRestingState] = useState<LumiState | null>(null);
  const resting = rest && restingState === state;
  const [animated, still] = ART[state];

  useEffect(() => {
    if (!rest) return;
    const timer = setTimeout(() => setRestingState(state), REST_AFTER_MS);
    return () => clearTimeout(timer);
  }, [rest, state]);

  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Image
        testID="lumi"
        source={reduceMotion || resting ? still : animated}
        style={{ width: size, height: size }}
        contentFit="contain"
        // One mood melts into the next. The first shows at once, because on the
        // splash screen it takes over from the launch image.
        transition={state === firstState && !resting ? 0 : MOTION.state}
        // Apple's own decoder drops frames and leaves trails on transparent WebP.
        useAppleWebpCodec={false}
      />
    </View>
  );
}

/** Lumi's picture without the glow, at icon size: the logo and the chat avatar. */
export function LumiPortrait({ size = 28 }: { size?: number }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Image source={PORTRAIT} style={{ width: size, height: size }} contentFit="contain" />
    </View>
  );
}
