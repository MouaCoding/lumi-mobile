import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Moon, Sun, User } from "@/components/icons";
import { LumiPortrait } from "@/components/LumiAnimation";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { useAppStore } from "@/lib/store";
import { COLORS, MOTION } from "@/constants/theme";

const SWAP = ZoomIn.duration(MOTION.state);

export function TopNavBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userName, userEmail, isDarkMode, toggleDarkMode } = useAppStore();

  // Derive initial from name first, email second; fall back to null so we render an icon.
  const initial = (userName || userEmail || "").trim()[0]?.toUpperCase() ?? null;
  const bg = isDarkMode ? COLORS.darkBackground : COLORS.background;
  const borderColor = isDarkMode ? COLORS.darkBorder : COLORS.border;
  const iconColor = isDarkMode ? COLORS.darkForeground : COLORS.primary;

  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        paddingBottom: 12,
        paddingHorizontal: 20,
        backgroundColor: bg,
        borderBottomWidth: 1,
        borderBottomColor: borderColor,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {/* Logo */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <LumiPortrait size={30} />
        <Text
          style={{
            fontSize: 22,
            fontWeight: "700",
            color: iconColor,
            letterSpacing: -0.5,
          }}
        >
          lumi
        </Text>
      </View>

      {/* Right actions */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
        <NotificationBell size={22} />

        <Pressable
          onPress={toggleDarkMode}
          style={{ padding: 8 }}
          hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
          accessibilityLabel={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          accessibilityRole="button"
        >
          <Animated.View key={isDarkMode ? "sun" : "moon"} entering={SWAP}>
            {isDarkMode ? (
              <Sun size={22} color={iconColor} />
            ) : (
              <Moon size={22} color={iconColor} />
            )}
          </Animated.View>
        </Pressable>

        <Pressable
          onPress={() => router.push("/(tabs)/settings")}
          hitSlop={{ top: 8, right: 4, bottom: 8, left: 4 }}
          accessibilityLabel="Profile and settings"
          accessibilityRole="button"
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: COLORS.primary,
            alignItems: "center",
            justifyContent: "center",
            marginLeft: 4,
          }}
        >
          {initial ? (
            <Text
              style={{
                color: COLORS.primaryForeground,
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              {initial}
            </Text>
          ) : (
            <User size={18} color={COLORS.primaryForeground} />
          )}
        </Pressable>
      </View>
    </View>
  );
}
