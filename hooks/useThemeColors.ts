import { useAppStore } from "@/lib/store";
import { COLORS } from "@/constants/theme";

export function useThemeColors() {
  const isDarkMode = useAppStore((s) => s.isDarkMode);
  return {
    isDarkMode,
    background: isDarkMode ? COLORS.darkBackground : COLORS.background,
    card: isDarkMode ? COLORS.darkCard : COLORS.card,
    muted: isDarkMode ? COLORS.darkMuted : COLORS.muted,
    border: isDarkMode ? COLORS.darkBorder : COLORS.border,
    input: isDarkMode ? COLORS.darkInput : COLORS.input,
    foreground: isDarkMode ? COLORS.darkForeground : COLORS.foreground,
    mutedForeground: isDarkMode ? COLORS.darkMutedForeground : COLORS.mutedForeground,
    // Contextual icon colors (brand / accent icons stay the same)
    iconPrimary: isDarkMode ? COLORS.darkForeground : COLORS.primary,
    iconMuted: isDarkMode ? COLORS.darkMutedForeground : COLORS.mutedForeground,
    iconAccent: COLORS.accent,
    // Switch component
    switchTrackTrue: COLORS.primary,
    switchTrackFalse: isDarkMode ? COLORS.darkBorder : COLORS.border,
    switchThumb: isDarkMode ? COLORS.darkForeground : COLORS.cream,
    // Skeleton shimmer
    skeletonBg: isDarkMode ? COLORS.darkMuted : COLORS.muted,
    // Progress bar fill
    progressFill: isDarkMode ? COLORS.tealLighter : COLORS.primary,
    // Text input placeholder
    placeholder: isDarkMode ? COLORS.darkMutedForeground : COLORS.mutedForeground,
  };
}
