import type { AppIcon } from "@/components/icons";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

interface TwoToneIconProps {
  icon: AppIcon;
  size?: number;
  /** Sitting on a solid teal chip, where teal lines would disappear. */
  onPrimary?: boolean;
}

/** Topics, tones and other pictures: teal lines with a copper tint. */
export function TwoToneIcon({ icon: Icon, size = 20, onPrimary = false }: TwoToneIconProps) {
  const { iconPrimary } = useThemeColors();
  return (
    <Icon
      size={size}
      weight="duotone"
      color={onPrimary ? COLORS.primaryForeground : iconPrimary}
      duotoneColor={COLORS.accent}
      duotoneOpacity={onPrimary ? 0.7 : 0.45}
    />
  );
}
