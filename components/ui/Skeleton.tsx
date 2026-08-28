import { useEffect, useRef } from "react";
import { Animated, View, ViewProps, DimensionValue } from "react-native";
import { useThemeColors } from "@/hooks/useThemeColors";

interface SkeletonProps extends ViewProps {
  width?: DimensionValue;
  height?: number;
  rounded?: "sm" | "md" | "lg" | "full";
  className?: string;
}

const RADIUS_MAP = { sm: 4, md: 8, lg: 12, full: 9999 };

export function Skeleton({
  width,
  height = 16,
  rounded = "md",
  className = "",
  style,
  ...props
}: SkeletonProps) {
  const { skeletonBg } = useThemeColors();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      className={className}
      style={[
        {
          width: width ?? "100%",
          height,
          borderRadius: RADIUS_MAP[rounded],
          backgroundColor: skeletonBg,
          opacity,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function SkeletonText({
  lines = 3,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <View className={`gap-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height={14}
          width={i === lines - 1 ? "72%" : "100%"}
          rounded="full"
        />
      ))}
    </View>
  );
}
