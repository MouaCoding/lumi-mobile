import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LumiAnimation } from "@/components/LumiAnimation";
import { COLORS } from "@/constants/theme";

// Animation timeline (ms)
const ORB_ENTER_DURATION = 700;
const LETTERS_START = 1050;
const LETTER_STAGGER = 130;
const SUBTITLE_START = LETTERS_START + 4 * LETTER_STAGGER + 320;
const FADE_OUT_DELAY_AFTER_SUBTITLE = 1210;
const FADE_OUT_DURATION = 580;
// Maximum extra time we'll hold the splash waiting for auth before falling back
// to a generic greeting. useAuth has its own 8 s safety net, so this is just an
// extra guard against an unbounded splash if something goes wrong.
const AUTH_WAIT_TIMEOUT = 9000;

const LETTERS = ["L", "u", "m", "i"] as const;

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

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const orbOpacity = useRef(new Animated.Value(0)).current;
  const orbScale = useRef(new Animated.Value(0.5)).current;

  const letterAnims = useRef(
    LETTERS.map(() => ({
      opacity: new Animated.Value(0),
      y: new Animated.Value(22),
    }))
  ).current;

  const subOpacity = useRef(new Animated.Value(0)).current;
  const subY = useRef(new Animated.Value(14)).current;

  const mountTimeRef = useRef(Date.now());
  const subtitleStartedRef = useRef(false);
  // Fallback that flips to true if auth never initializes — keeps the splash
  // bounded even though useAuth already has its own 8 s safety net.
  const [forceReady, setForceReady] = useState(false);

  // Phases 1 & 2 — start immediately so the splash plays in Expo Go before auth
  // resolves. Phases 3 & 4 wait until auth is initialized (or AUTH_WAIT_TIMEOUT).
  useEffect(() => {
    Animated.parallel([
      Animated.timing(orbOpacity, {
        toValue: 1,
        duration: ORB_ENTER_DURATION,
        useNativeDriver: true,
      }),
      Animated.spring(orbScale, {
        toValue: 1,
        friction: 7,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();

    const letterTimers = LETTERS.map((_, i) =>
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(letterAnims[i].opacity, {
            toValue: 1,
            duration: 360,
            useNativeDriver: true,
          }),
          Animated.timing(letterAnims[i].y, {
            toValue: 0,
            duration: 420,
            useNativeDriver: true,
          }),
        ]).start();
      }, LETTERS_START + i * LETTER_STAGGER)
    );

    const fallback = setTimeout(() => setForceReady(true), AUTH_WAIT_TIMEOUT);
    return () => {
      letterTimers.forEach(clearTimeout);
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
          duration: 560,
          useNativeDriver: true,
        }),
        Animated.timing(subY, {
          toValue: 0,
          duration: 560,
          useNativeDriver: true,
        }),
      ]).start();
    }, remaining);

    const fadeOutTimer = setTimeout(() => {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: FADE_OUT_DURATION,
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
      ? `Welcome back, ${firstName}`
      : "Welcome back"
    : "Your daily briefing,\ndistilled.";
  const tagline = isAuthenticated ? null : "Stay informed in under 5 minutes.";

  return (
    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
      <View style={[styles.inner, { paddingTop: insets.top }]}>
        {/* Pulsing orb */}
        <Animated.View
          style={{
            opacity: orbOpacity,
            transform: [{ scale: orbScale }],
          }}
        >
          <LumiAnimation state="calm" size={96} />
        </Animated.View>

        {/* "Lumi" spelled out letter by letter */}
        <View style={styles.wordRow}>
          {LETTERS.map((letter, i) => (
            <Animated.View
              key={i}
              style={{
                opacity: letterAnims[i].opacity,
                transform: [{ translateY: letterAnims[i].y }],
              }}
            >
              <Text style={styles.letter}>{letter}</Text>
            </Animated.View>
          ))}
        </View>

        {/* Greeting or sign-up prompt */}
        <Animated.View
          style={[
            styles.subtitleWrap,
            {
              opacity: subOpacity,
              transform: [{ translateY: subY }],
            },
          ]}
        >
          <Text style={styles.greeting}>{greeting}</Text>
          {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
    zIndex: 9999,
  },
  inner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    rowGap: 32,
  },
  wordRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  letter: {
    fontSize: 62,
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: -1,
    lineHeight: 74,
    includeFontPadding: false,
  },
  subtitleWrap: {
    alignItems: "center",
    rowGap: 6,
  },
  greeting: {
    fontSize: 20,
    fontWeight: "600",
    color: COLORS.foreground,
    textAlign: "center",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  tagline: {
    fontSize: 15,
    color: COLORS.mutedForeground,
    textAlign: "center",
    letterSpacing: -0.1,
  },
});
