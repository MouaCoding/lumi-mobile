import { Platform, ViewStyle } from "react-native";

export const COLORS = {
  // Surfaces — exact hex conversions of the web's HSL design tokens in
  // lumi-news-digest/src/index.css. Keep in sync with tailwind.config.js.
  background: "#faf7f5",        // hsl(30 33% 97%)
  foreground: "#2a2522",        // hsl(20 10% 15%)
  card: "#f8f5f2",              // hsl(30 30% 96%)
  cardForeground: "#2a2522",
  muted: "#f1edea",             // hsl(30 20% 93%)
  mutedForeground: "#8a7c75",   // hsl(20 8% 50%)
  border: "#e6e0da",            // hsl(30 20% 88%)
  input: "#eae5e0",             // hsl(30 20% 90%)

  // Brand
  primary: "#174145",           // hsl(185 50% 18%)
  primaryLight: "#2e666b",      // hsl(185 40% 30%)
  primaryForeground: "#faf7f5",
  accent: "#d18147",            // hsl(25 60% 55%)
  accentLight: "#dba270",       // hsl(28 60% 65%)
  accentDark: "#995833",        // hsl(22 50% 40%)
  accentForeground: "#faf7f5",

  // Aliases
  teal: "#174145",
  tealLight: "#2e666b",
  tealLighter: "#47979e",       // hsl(185 38% 45%) — dark-mode progress fill
  copper: "#c87941",            // hsl(25 55% 52%)
  copperLight: "#dba270",
  copperDark: "#995833",
  cream: "#faf7f5",
  creamDark: "#f0ebe6",         // hsl(30 25% 92%)

  // State
  success: "#3a7a52",
  successLight: "#4a9a65",
  successForeground: "#faf7f5",
  warning: "#d97706",
  warningForeground: "#faf7f5",
  destructive: "#ef4444",       // hsl(0 84% 60%) — match web red-500
  destructiveDark: "#c62828",    // behind text: 5:1 with the foreground
  destructiveForeground: "#faf7f5",

  // Domain
  premium: "#c9900c",
  premiumLight: "#d4a827",
  premiumForeground: "#faf7f5",
  companion: "#2a5d65",
  companionForeground: "#faf7f5",
  citation: "#4a6785",
  citationForeground: "#faf7f5",

  // Dark mode surfaces
  darkBackground: "#151b22",
  darkForeground: "#e8dfd6",
  darkCard: "#1c2229",
  darkMuted: "#252d35",
  darkMutedForeground: "#8a8278",
  darkBorder: "#2d3740",
  darkInput: "#252d35",
} as const;

export const SHADOWS = {
  soft: Platform.select({
    ios: {
      shadowColor: COLORS.foreground,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
    },
    android: { elevation: 2 },
    default: {},
  }) as ViewStyle,

  card: Platform.select({
    ios: {
      shadowColor: COLORS.foreground,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: { elevation: 4 },
    default: {},
  }) as ViewStyle,

  elevated: Platform.select({
    ios: {
      shadowColor: COLORS.foreground,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 20,
    },
    android: { elevation: 8 },
    default: {},
  }) as ViewStyle,

  modal: Platform.select({
    ios: {
      shadowColor: COLORS.foreground,
      shadowOffset: { width: 0, height: 24 },
      shadowOpacity: 0.18,
      shadowRadius: 32,
    },
    android: { elevation: 24 },
    default: {},
  }) as ViewStyle,

  floating: Platform.select({
    ios: {
      shadowColor: COLORS.accent,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
    },
    android: { elevation: 12 },
    default: {},
  }) as ViewStyle,
} as const;

export const MOTION = {
  feedback: 120,
  state: 220,
  layout: 380,
  entrance: 500,
} as const;

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 16,
  xl: 20,
  "2xl": 16,
  "3xl": 24,
  pill: 9999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
} as const;

export const FONT_SIZES = {
  displayXl: 36,
  displayLg: 30,
  h1: 28,
  h2: 22,
  h3: 18,
  bodyLg: 17,
  body: 16,
  sm: 14,
  caption: 12,
  button: 15,
} as const;

export const LINE_HEIGHTS = {
  tight: 1.1,
  snug: 1.3,
  normal: 1.5,
  relaxed: 1.7,
} as const;

// Gradient stop pairs for use with LinearGradient
export const GRADIENTS = {
  copper: [COLORS.accentLight, COLORS.copper] as [string, string],
  teal: [COLORS.tealLight, COLORS.teal] as [string, string],
  premium: [COLORS.premiumLight, COLORS.premium] as [string, string],
  warm: [COLORS.cream, COLORS.creamDark] as [string, string],
} as const;
