import { View, Text } from "react-native";
import { Tabs } from "expo-router";
import {
  BookmarkSimple,
  CalendarDots,
  ChatCircle,
  Newspaper,
  SlidersHorizontal,
  type AppIcon,
} from "@/components/icons";
import { Pop } from "@/components/Motion";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TopNavBar } from "@/components/ui/TopNavBar";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useThemeColors } from "@/hooks/useThemeColors";
import { COLORS } from "@/constants/theme";

function TabIcon({
  icon: Icon,
  label,
  focused,
}: {
  icon: AppIcon;
  label: string;
  focused: boolean;
}) {
  const { iconPrimary, iconMuted } = useThemeColors();
  const color = focused ? iconPrimary : iconMuted;
  return (
    <View className="w-full items-center gap-0.5 pt-1">
      <Pop when={focused}>
        <Icon size={24} color={color} weight={focused ? "fill" : "regular"} />
      </Pop>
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
  const reduceMotion = useReduceMotion();

  // Tab bar height: icon (24) + gap (2) + label (~14) + top padding (4) ≈ 48.
  // Add a touch of breathing room, plus the device's bottom safe-area inset
  // (home indicator on iOS, gesture bar on Android). 8px is the minimum bottom
  // padding when there is no inset, so the icons never sit flush with the edge.
  const tabBarBottomPadding = insets.bottom > 0 ? insets.bottom : 8;
  const tabBarHeight = 56 + tabBarBottomPadding;

  return (
    <View className="flex-1 bg-background dark:bg-dark-background">
      <TopNavBar />
      <Tabs
        safeAreaInsets={{ bottom: 0 }}
        screenOptions={{
          headerShown: false,
          // Slides a little towards the tab you picked.
          animation: reduceMotion ? "none" : "shift",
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
              <TabIcon icon={ChatCircle} label="Chat" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="archive"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={CalendarDots} label="Archive" focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={BookmarkSimple} label="Saved" focused={focused} />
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
  );
}
