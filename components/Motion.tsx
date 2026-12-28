import { useEffect, useRef, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "@/constants/theme";

// Reanimated skips all of this for people who turned on reduced motion.

const STAGGER_MS = 40;
// Anything further down a list is off screen, so it doesn't wait any longer.
// No withInitialValues here: on the web, Reanimated pins such a view in place
// (position: absolute) once it's done, and everything below slides under it.
const RISES = Array.from({ length: 7 }, (_, i) =>
  FadeInDown.duration(MOTION.state).delay(i * STAGGER_MS),
);

const alreadyShown = new Set<string>();

interface AppearProps {
  children: ReactNode;
  /** Place in a list; each item follows shortly after the one before. */
  index?: number;
  /**
   * An id for something in a scrolling list, which is taken down and put back as
   * it scrolls. It appears once and is simply there after that.
   */
  once?: string;
  className?: string;
}

/** Fades in and rises into place when it's first shown. */
export function Appear({ children, index = 0, once, className }: AppearProps) {
  const [seen] = useState(() => once !== undefined && alreadyShown.has(once));
  useEffect(() => {
    if (once !== undefined) alreadyShown.add(once);
  }, [once]);

  return (
    <Animated.View entering={seen ? undefined : RISES[Math.min(index, RISES.length - 1)]}>
      {/* NativeWind ignores className on an animated view. */}
      {className ? <View className={className}>{children}</View> : children}
    </Animated.View>
  );
}

/**
 * Keeps the height of its content, and gets there smoothly when that changes.
 * Put it around something that comes and goes above other content, and leave it
 * in place while it's empty, so what's below slides instead of jumping.
 */
export function Unfold({ children }: { children: ReactNode }) {
  const height = useSharedValue<number | null>(null);
  const style = useAnimatedStyle(() => {
    const now = height.get();
    return now === null ? {} : { height: now };
  });
  const follow = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    // What's there from the start is simply there.
    height.set(height.get() === null ? next : withTiming(next, { duration: MOTION.layout }));
  };

  return (
    <Animated.View style={[{ overflow: "hidden" }, style]}>
      <View onLayout={follow}>{children}</View>
    </Animated.View>
  );
}

/** Gives its content a quick bounce each time `when` turns on. */
export function Pop({ when, children }: { when: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const before = useRef(when);

  useEffect(() => {
    if (when && !before.current) {
      scale.set(
        withSequence(
          withTiming(1.3, { duration: MOTION.feedback }),
          withSpring(1, { damping: 11, stiffness: 240 }),
        ),
      );
    }
    before.current = when;
  }, [when, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Makes something sink a little under the finger. Spread `handlers` on the Pressable. */
export function usePressScale() {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const handlers = {
    onPressIn: () => scale.set(withTiming(0.97, { duration: MOTION.feedback })),
    onPressOut: () => scale.set(withTiming(1, { duration: MOTION.state })),
  };
  return { style, handlers };
}

/** Turns its content upside down while `flipped`, for arrows that open and close. */
export function Flip({ flipped, children }: { flipped: boolean; children: ReactNode }) {
  const turn = useSharedValue(flipped ? 180 : 0);
  useEffect(() => {
    turn.set(withTiming(flipped ? 180 : 0, { duration: MOTION.state }));
  }, [flipped, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
