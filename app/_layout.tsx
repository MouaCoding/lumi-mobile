import "../global.css";
import { useEffect, useState } from "react";
import { LogBox } from "react-native";
import { Stack, useRouter, useSegments, useNavigationContainerRef } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import * as WebBrowser from "expo-web-browser";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { queryClient } from "@/lib/query-client";
import { useAppStore } from "@/lib/store";
import { useResetLink } from "@/features/auth/hooks/useResetLink";
import { useAuth } from "@/hooks/useAuth";
import { resumeRoute } from "@/features/onboarding/lib/steps";
import { NotificationProvider } from "@/features/notifications/providers/NotificationProvider";
import { PushProvider } from "@/features/notifications/providers/PushProvider";
import { RevenueCatProvider } from "@/features/billing/providers/RevenueCatProvider";
import { InAppNotificationBanner } from "@/features/notifications/components/InAppNotificationBanner";
import { AppSplashScreen } from "@/components/AppSplashScreen";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LumiDialogHost } from "@/components/LumiDialogHost";
import * as Sentry from "@sentry/react-native";

// Crash/error reporting. Initialized as early as possible (module load). It is a
// no-op until EXPO_PUBLIC_SENTRY_DSN is set AND the build is a release build
// (enabled: !__DEV__), so dev/Expo Go are unaffected. beforeSend strips PII so
// no email/username/IP ever reaches Sentry.
Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: __DEV__ ? "development" : "production",
  enabled: !__DEV__,
  sendDefaultPii: false,
  tracesSampleRate: __DEV__ ? 1.0 : 0.1,
  beforeSend(event) {
    if (event.user) {
      delete event.user.email;
      delete event.user.username;
      delete event.user.ip_address;
    }
    return event;
  },
});

// Suppress known Expo Go incompatibilities — these do not affect device/simulator builds:
// • react-native-worklets TurboModule cannot install in Expo Go's sandbox.
LogBox.ignoreLogs([
  "Exception in HostFunction",
]);

// In Expo Go, expo-splash-screen can reject (the native module isn't always
// installed); swallow it so we don't get an unhandled-rejection warning.
SplashScreen.preventAutoHideAsync().catch(() => {});

// On the web, a Google, Facebook or Apple sign-in ends with this app opening in a
// popup. This hands the result to the page behind it, which closes the popup.
WebBrowser.maybeCompleteAuthSession();

function ColorSchemeSync() {
  const isDarkMode = useAppStore((s) => s.isDarkMode);
  const { setColorScheme } = useColorScheme();
  useEffect(() => {
    setColorScheme(isDarkMode ? "dark" : "light");
  }, [isDarkMode, setColorScheme]);
  return null;
}

function AuthGate() {
  const {
    isAuthenticated,
    isCodeNeeded,
    isChoosingPassword,
    isAuthInitialized,
    isProfileSynced,
    hasCompletedOnboarding,
    onboardingStep,
  } = useAppStore();
  const segments = useSegments();
  const router = useRouter();
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    if (!navigationRef.isReady()) return;
    // Wait until the persisted session has been resolved before redirecting,
    // to prevent a flash of the welcome screen for already-authenticated users.
    if (!isAuthInitialized) return;

    // If the user is authenticated but we haven't yet loaded their profile from
    // the DB, don't redirect. Acting on hasCompletedOnboarding=false (the store
    // default) before the real value arrives would send every returning user to
    // the onboarding screen, then leave them stuck there.
    if (isAuthenticated && !isProfileSynced) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "(onboarding)";

    const onCodeScreen = inAuthGroup && segments.at(1) === "verify-code";
    const onPasswordScreen = inAuthGroup && segments.at(1) === "new-password";

    if (!isAuthenticated && isCodeNeeded) {
      if (!onCodeScreen) router.replace("/(auth)/verify-code");
    } else if (!isAuthenticated && (!inAuthGroup || onCodeScreen || onPasswordScreen)) {
      router.replace("/(auth)/welcome");
    } else if (isAuthenticated && isChoosingPassword) {
      if (!onPasswordScreen) router.replace("/(auth)/new-password");
    } else if (isAuthenticated && !hasCompletedOnboarding && !inOnboarding) {
      router.replace(resumeRoute(onboardingStep));
    } else if (isAuthenticated && hasCompletedOnboarding && (inAuthGroup || inOnboarding)) {
      // Covers two cases:
      // 1. Normal login: user just signed in and is still on an auth screen.
      // 2. Race-condition recovery: profile loaded after AuthGate already
      //    redirected to onboarding; now we know onboarding is done.
      router.replace("/(tabs)");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isCodeNeeded, isChoosingPassword, isAuthInitialized, isProfileSynced, hasCompletedOnboarding, segments]);

  return null;
}

function RootLayoutInner() {
  useAuth();
  useResetLink();
  const { isAuthInitialized, isDarkMode, isAuthenticated, userName } = useAppStore();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    // Hide the native splash immediately on mount so the JS-animated splash
    // (which renders below) becomes visible right away — in Expo Go this avoids
    // a long stretch of Expo Go's default splash before the Lumi branding shows.
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <>
      <ColorSchemeSync />
      <AuthGate />
      <Stack screenOptions={{ headerShown: false }}>
        {/* These replace each other, so they fade; everything else slides in on top. */}
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        <Stack.Screen name="(onboarding)" options={{ animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen
          name="story/[id]"
          options={{
            presentation: "card",
            animation: "slide_from_right",
          }}
        />
        <Stack.Screen
          name="digest/[id]"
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
          name="settings/two-step"
          options={{ presentation: "card", animation: "slide_from_right" }}
        />
        <Stack.Screen name="+not-found" />
      </Stack>
      <InAppNotificationBanner />
      <LumiDialogHost />
      <StatusBar style={isDarkMode ? "light" : "dark"} />
      {!splashDone && (
        <AppSplashScreen
          isAuthInitialized={isAuthInitialized}
          isAuthenticated={isAuthenticated}
          userName={userName}
          onComplete={() => setSplashDone(true)}
        />
      )}
    </>
  );
}

function RootLayout() {
  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NotificationProvider>
            <PushProvider>
              <RevenueCatProvider>
                <ErrorBoundary>
                  <RootLayoutInner />
                </ErrorBoundary>
              </RevenueCatProvider>
            </PushProvider>
          </NotificationProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Sentry.wrap enables native crash context, touch breadcrumbs, and (with the
// metro Debug IDs) source-mapped stack traces for the whole tree.
export default Sentry.wrap(RootLayout);
