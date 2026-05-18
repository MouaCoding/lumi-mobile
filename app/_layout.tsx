import "../global.css";
import { useEffect, type PropsWithChildren } from "react";
import { Stack, useRouter, useSegments, useNavigationContainerRef } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { StripeProvider } from "@stripe/stripe-react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import Constants from "expo-constants";
import { useColorScheme } from "nativewind";

import { queryClient } from "@/lib/query-client";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/hooks/useAuth";
import { NotificationProvider } from "@/features/notifications/providers/NotificationProvider";
import { PushProvider } from "@/features/notifications/providers/PushProvider";
import { InAppNotificationBanner } from "@/features/notifications/components/InAppNotificationBanner";

const STRIPE_PUBLISHABLE_KEY =
  "pk_test_51Qxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";

// @stripe/stripe-react-native requires a native development build — not available in Expo Go.
function MaybeStripeProvider({ children }: PropsWithChildren) {
  // executionEnvironment === "storeClient" means running inside Expo Go.
  // Stripe's native module is not bundled in Expo Go, so skip the provider there.
  if (Constants.executionEnvironment === "storeClient") {
    return <>{children}</>;
  }
  return (
    <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY}>
      <>{children}</>
    </StripeProvider>
  );
}

SplashScreen.preventAutoHideAsync();

function ColorSchemeSync() {
  const isDarkMode = useAppStore((s) => s.isDarkMode);
  const { setColorScheme } = useColorScheme();
  useEffect(() => {
    setColorScheme(isDarkMode ? "dark" : "light");
  }, [isDarkMode, setColorScheme]);
  return null;
}

function AuthGate() {
  const { isAuthenticated, isAuthInitialized, hasCompletedOnboarding } = useAppStore();
  const segments = useSegments();
  const router = useRouter();
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    if (!navigationRef.isReady()) return;
    // Wait until the persisted session has been resolved before redirecting,
    // to prevent a flash of the welcome screen for already-authenticated users.
    if (!isAuthInitialized) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "(onboarding)";

    if (!isAuthenticated && !inAuthGroup) {
      router.replace("/(auth)/welcome");
    } else if (isAuthenticated && !hasCompletedOnboarding && !inOnboarding) {
      router.replace("/(onboarding)/topics");
    } else if (isAuthenticated && hasCompletedOnboarding && inAuthGroup) {
      router.replace("/(tabs)");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAuthInitialized, hasCompletedOnboarding, segments]);

  return null;
}

function RootLayoutInner() {
  useAuth();
  const { isAuthInitialized, isDarkMode } = useAppStore();

  useEffect(() => {
    if (isAuthInitialized) {
      SplashScreen.hideAsync();
    }
  }, [isAuthInitialized]);

  return (
    <>
      <ColorSchemeSync />
      <AuthGate />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="story/[id]"
          options={{
            presentation: "card",
            animation: "slide_from_right",
          }}
        />
        <Stack.Screen
          name="notifications/index"
          options={{
            presentation: "card",
            animation: "slide_from_right",
          }}
        />
        <Stack.Screen
          name="settings/notifications"
          options={{ presentation: "card", animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="settings/topics"
          options={{ presentation: "card", animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="settings/tone"
          options={{ presentation: "card", animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="settings/schedule"
          options={{ presentation: "card", animation: "slide_from_right" }}
        />
        <Stack.Screen name="+not-found" />
      </Stack>
      <InAppNotificationBanner />
      <StatusBar style={isDarkMode ? "light" : "dark"} />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <MaybeStripeProvider>
            <NotificationProvider>
              <PushProvider>
                <RootLayoutInner />
              </PushProvider>
            </NotificationProvider>
          </MaybeStripeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
