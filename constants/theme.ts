import { Platform, ViewStyle } from "react-native";

export const COLORS = {
  // Surfaces
  background: "#f9f5f0",
  foreground: "#26211d",
  card: "#f7f3ee",
  cardForeground: "#26211d",
  muted: "#ede8e1",
  mutedForeground: "#7a726c",
  border: "#e0d8d0",
  input: "#e8e2d9",

  // Brand
  primary: "#0f3438",
  primaryLight: "#1a4f55",
  primaryForeground: "#f9f5f0",
  accent: "#c47c3a",
  accentLight: "#d49558",
  accentDark: "#9e5f28",
  accentForeground: "#f9f5f0",

  // Aliases
  teal: "#0f3438",
  tealLight: "#1a4f55",
  tealLighter: "#2d6b73",
  copper: "#c47c3a",
  copperLight: "#d49558",
  copperDark: "#9e5f28",
  cream: "#f9f5f0",
  creamDark: "#ede8e1",

  // State
  success: "#3a7a52",
  successLight: "#4a9a65",
  successForeground: "#f9f5f0",
  warning: "#d97706",
  warningForeground: "#f9f5f0",
  destructive: "#dc2626",
  destructiveForeground: "#f9f5f0",

  // Domain
  premium: "#c9900c",
  premiumLight: "#d4a827",
  premiumForeground: "#f9f5f0",
  companion: "#2a5d65",
  companionForeground: "#f9f5f0",
  citation: "#4a6785",
  citationForeground: "#f9f5f0",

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
