import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  View,
  Text,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronUp } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { LumiAnimation } from "@/components/LumiAnimation";
import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";

// Animation timeline (ms)
const ORB_ENTER_DURATION = 720;
const LETTERS_START = 1020;
const LETTER_STAGGER = 120;
const LETTERS_DONE = LETTERS_START + 4 * LETTER_STAGGER; // last letter has landed
const SUBTITLE_START = LETTERS_DONE + 300;
const FADE_OUT_DELAY_AFTER_SUBTITLE = 1280;
const FADE_OUT_DURATION = 620;
// Show the "tap to continue" affordance early so the user is never stranded on
// a stuck splash (e.g. if auth init hangs after an Expo reload).
const HINT_DELAY = 2200;
// Maximum extra time we'll hold the splash waiting for auth before falling back
// to a generic greeting. useAuth has its own 8 s safety net, so this is just an
// extra guard against an unbounded splash if something goes wrong.
const AUTH_WAIT_TIMEOUT = 9000;

const LETTERS = ["L", "u", "m", "i"] as const;

// Soft easing curve shared by the entrance transforms for a smooth, settled feel.
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

// Build an rgba() string from a token hex so glow tints stay derived from the
// palette (per design rules — no raw hex literals in components).
function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

interface Props {
  isAuthInitialized: boolean;
  isAuthenticated: boolean;
  userName: string;
  onComplete: () => void;
}

export function AppSplashScreen({
  isAuthInitialized,
  isAuthenticated,
  userName,
  onComplete,
}: Props) {
  const insets = useSafeAreaInsets();
  const isDarkMode = useAppStore((s) => s.isDarkMode);

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const orbOpacity = useRef(new Animated.Value(0)).current;
  const orbScale = useRef(new Animated.Value(0.6)).current;
  // Continuous, gentle breathing of the glow halo behind the orb.
  const glowPulse = useRef(new Animated.Value(0)).current;
  // One-shot "light up" bloom that flares the orb when the wordmark lands.
  const lightUp = useRef(new Animated.Value(0)).current;
  // "Tap to continue" affordance opacity.
  const hintOpacity = useRef(new Animated.Value(0)).current;

  const letterAnims = useRef(
    LETTERS.map(() => ({
      opacity: new Animated.Value(0),
      y: new Animated.Value(20),
      scale: new Animated.Value(0.92),
    }))
  ).current;

  const subOpacity = useRef(new Animated.Value(0)).current;
  const subY = useRef(new Animated.Value(14)).current;

  const mountTimeRef = useRef(Date.now());
  const subtitleStartedRef = useRef(false);
  // Fallback that flips to true if auth never initializes — keeps the splash
  // bounded even though useAuth already has its own 8 s safety net.
  const [forceReady, setForceReady] = useState(false);

  // Keep the latest onComplete reachable from the (stable) gesture handler.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Dismiss the splash immediately on user input (tap / swipe up). Guarded so it
  // only runs once and never races the auto fade-out path.
  const dismissedRef = useRef(false);
  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onCompleteRef.current();
    });
  }, [overlayOpacity]);

  // A single responder handles both a tap and an upward swipe to continue.
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 6 || Math.abs(g.dx) > 6,
      onPanResponderRelease: (_, g) => {
        const isTap = Math.abs(g.dx) < 12 && Math.abs(g.dy) < 12;
        const isSwipeUp = g.dy < -36;
        if (isTap || isSwipeUp) dismiss();
      },
    })
  ).current;

  // Phases 1 & 2 — start immediately so the splash plays in Expo Go before auth
  // resolves. Phases 3 & 4 wait until auth is initialized (or AUTH_WAIT_TIMEOUT).
  useEffect(() => {
    Animated.parallel([
      Animated.timing(orbOpacity, {
        toValue: 1,
        duration: ORB_ENTER_DURATION,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(orbScale, {
        toValue: 1,
        friction: 7,
        tension: 42,
        useNativeDriver: true,
      }),
    ]).start();

    // Breathing halo — loops for the lifetime of the splash.
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    const letterTimers = LETTERS.map((_, i) =>
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(letterAnims[i].opacity, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(letterAnims[i].y, {
            toValue: 0,
            duration: 460,
            easing: EASE_OUT,
            useNativeDriver: true,
          }),
          Animated.timing(letterAnims[i].scale, {
            toValue: 1,
            duration: 460,
            easing: EASE_OUT,
            useNativeDriver: true,
          }),
        ]).start();
      }, LETTERS_START + i * LETTER_STAGGER)
    );

    // "Light up" bloom — the orb flares bright as the wordmark finishes, then
    // settles. Plays regardless of auth so it shows even if the splash stalls.
    const bloomTimer = setTimeout(() => {
      Animated.sequence([
        Animated.timing(lightUp, {
          toValue: 1,
          duration: 540,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(lightUp, {
          toValue: 0.4,
          duration: 1000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    }, LETTERS_DONE);

    const hintTimer = setTimeout(() => {
      Animated.timing(hintOpacity, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }, HINT_DELAY);

    const fallback = setTimeout(() => setForceReady(true), AUTH_WAIT_TIMEOUT);
    return () => {
      letterTimers.forEach(clearTimeout);
      clearTimeout(bloomTimer);
      clearTimeout(hintTimer);
      clearTimeout(fallback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phase 3 & 4 — run once auth is initialized (or the fallback fires). The
  // subtitle won't fade in earlier than SUBTITLE_START so the letter animation
  // has room to play; if auth resolves later, phase 3 runs immediately.
  useEffect(() => {
    if (!isAuthInitialized && !forceReady) return;
    if (subtitleStartedRef.current) return;
    subtitleStartedRef.current = true;

    const remaining = Math.max(
      0,
      SUBTITLE_START - (Date.now() - mountTimeRef.current)
    );

    const subtitleTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(subOpacity, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(subY, {
          toValue: 0,
          duration: 620,
          easing: EASE_OUT,
          useNativeDriver: true,
        }),
      ]).start();
    }, remaining);

    const fadeOutTimer = setTimeout(() => {
      if (dismissedRef.current) return; // user already tapped through
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: FADE_OUT_DURATION,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onComplete();
      });
    }, remaining + FADE_OUT_DELAY_AFTER_SUBTITLE);

    return () => {
      clearTimeout(subtitleTimer);
      clearTimeout(fadeOutTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthInitialized, forceReady]);

  const firstName = userName.trim().split(" ")[0];
  const greeting = isAuthenticated
    ? firstName
      ? `${timeOfDayGreeting()}, ${firstName}`
      : timeOfDayGreeting()
    : "Welcome to Lumi";
  const tagline = isAuthenticated
    ? "Here's what's worth your attention today."
    : "Your daily briefing, distilled.";

  const glowScale = glowPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.12],
  });
  const glowOpacity = glowPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  // Bloom flares to full then settles (lightUp: 0 → 1 → 0.4).
  const bloomOpacity = lightUp.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.9],
  });
  const bloomScale = lightUp.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1.45],
  });

  const bgColors: [string, string, string] = isDarkMode
    ? [COLORS.darkBackground, COLORS.darkBackground, COLORS.darkCard]
    : [COLORS.cream, COLORS.background, COLORS.creamDark];
  const wordmarkColor = isDarkMode ? COLORS.darkForeground : COLORS.primary;
  const greetingColor = isDarkMode ? COLORS.darkForeground : COLORS.foreground;
  const taglineColor = isDarkMode
    ? COLORS.darkMutedForeground
    : COLORS.mutedForeground;

  return (
    <Animated.View
      style={[styles.overlay, { opacity: overlayOpacity }]}
      {...panResponder.panHandlers}
    >
      <LinearGradient
        colors={bgColors}
        locations={[0, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.inner, { paddingTop: insets.top }]}>
        {/* Orb + breathing glow halo + light-up bloom */}
        <View style={styles.orbWrap}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glowFill,
              { opacity: glowOpacity, transform: [{ scale: glowScale }] },
            ]}
          >
            <View
              style={[
                styles.glowOuter,
                { backgroundColor: withAlpha(COLORS.accent, 0.1) },
              ]}
            />
            <View
              style={[
                styles.glowInner,
                { backgroundColor: withAlpha(COLORS.primary, 0.12) },
              ]}
            />
          </Animated.View>

          {/* Light-up bloom layer */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.bloom,
              {
                backgroundColor: withAlpha(COLORS.accent, 0.5),
                opacity: bloomOpacity,
                transform: [{ scale: bloomScale }],
              },
            ]}
          />

          <Animated.View
            style={{
              opacity: orbOpacity,
              transform: [{ scale: orbScale }],
            }}
          >
            <LumiAnimation state="calm" size={104} />
          </Animated.View>
        </View>

        {/* "Lumi" spelled out letter by letter */}
        <View style={styles.wordRow}>
          {LETTERS.map((letter, i) => (
            <Animated.View
              key={i}
              style={{
                opacity: letterAnims[i].opacity,
                transform: [
                  { translateY: letterAnims[i].y },
                  { scale: letterAnims[i].scale },
                ],
              }}
            >
              <Text style={[styles.letter, { color: wordmarkColor }]}>
                {letter}
              </Text>
            </Animated.View>
          ))}
        </View>

        {/* Personalized welcome */}
        <Animated.View
          style={[
            styles.subtitleWrap,
            {
              opacity: subOpacity,
              transform: [{ translateY: subY }],
            },
          ]}
        >
          <Text style={[styles.greeting, { color: greetingColor }]}>
            {greeting}
          </Text>
          <Text style={[styles.tagline, { color: taglineColor }]}>
            {tagline}
          </Text>
        </Animated.View>
      </View>

      {/* Tap / swipe-up affordance — lets the user continue if the splash stalls */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.hintWrap,
          { opacity: hintOpacity, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <ChevronUp size={18} color={taglineColor} />
        <Text style={[styles.hint, { color: taglineColor }]}>
          Tap or swipe up to continue
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const GLOW_SIZE = 260;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  inner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    rowGap: 20,
  },
  orbWrap: {
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  glowFill: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  glowOuter: {
    position: "absolute",
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    borderRadius: GLOW_SIZE / 2,
  },
  glowInner: {
    position: "absolute",
    width: GLOW_SIZE * 0.62,
    height: GLOW_SIZE * 0.62,
    borderRadius: (GLOW_SIZE * 0.62) / 2,
  },
  bloom: {
    position: "absolute",
    width: GLOW_SIZE * 0.78,
    height: GLOW_SIZE * 0.78,
    borderRadius: (GLOW_SIZE * 0.78) / 2,
  },
  wordRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: -4,
  },
  letter: {
    fontSize: 64,
    fontWeight: "800",
    letterSpacing: -1.5,
    lineHeight: 72,
    includeFontPadding: false,
  },
  subtitleWrap: {
    alignItems: "center",
    rowGap: 6,
    paddingHorizontal: 32,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.4,
    lineHeight: 30,
  },
  tagline: {
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
    letterSpacing: -0.1,
    lineHeight: 21,
  },
  hintWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    rowGap: 2,
  },
  hint: {
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: -0.1,
  },
});
