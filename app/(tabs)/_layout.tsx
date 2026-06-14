import { ComponentType } from "react";
import { View, Text } from "react-native";
import { Tabs } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { Newspaper, MessageCircle, CalendarDays, BookMarked, SlidersHorizontal } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TopNavBar } from "@/components/ui/TopNavBar";
import { useThemeColors } from "@/hooks/useThemeColors";
import { COLORS } from "@/constants/theme";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

function TabIcon({
  icon: Icon,
  label,
  focused,
}: {
  icon: IconComponent;
  label: string;
  focused: boolean;
}) {
  const { iconPrimary, iconMuted } = useThemeColors();
  const color = focused ? iconPrimary : iconMuted;
  return (
    <View className="w-full items-center gap-0.5 pt-1">
      <Icon size={22} color={color} strokeWidth={focused ? 2.5 : 2} />
      <Text
        className={`text-xs font-medium ${
          focused ? "text-primary dark:text-dark-foreground" : "text-muted-foreground dark:text-dark-muted-foreground"
        }`}
      >
        {label}
      </Text>
    </View>
  );
}

export default function TabLayout() {
  const { isDarkMode, border } = useThemeColors();
  const insets = useSafeAreaInsets();

  // Tab bar height: icon (22) + gap (2) + label (~14) + top padding (4) ≈ 48.
  // Add a touch of breathing room, plus the device's bottom safe-area inset
  // (home indicator on iOS, gesture bar on Android). 8px is the minimum bottom
  // padding when there is no inset, so the icons never sit flush with the edge.
  const tabBarBottomPadding = insets.bottom > 0 ? insets.bottom : 8;
  const tabBarHeight = 56 + tabBarBottomPadding;

  return (
    <QueryClientProvider client={queryClient}>
    <View className="flex-1 bg-background dark:bg-dark-background">
      <TopNavBar />
      <Tabs
        safeAreaInsets={{ bottom: 0 }}
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: isDarkMode ? COLORS.darkCard : COLORS.background,
            borderTopColor: border,
            borderTopWidth: 1,
            height: tabBarHeight,
            paddingBottom: tabBarBottomPadding,
            paddingTop: 6,
          },
          tabBarIconStyle: {
            flex: 1,
            width: "100%",
          },
          tabBarShowLabel: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={Newspaper} label="Digest" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={MessageCircle} label="Chat" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="archive"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={CalendarDays} label="Archive" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={BookMarked} label="Saved" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={SlidersHorizontal} label="Settings" focused={focused} />
            ),
          }}
        />
      </Tabs>
    </View>
    </QueryClientProvider>
  );
}
