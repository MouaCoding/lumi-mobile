import "../global.css";
import { useEffect, useState, type PropsWithChildren } from "react";
import { LogBox, Platform } from "react-native";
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
import { RevenueCatProvider } from "@/providers/RevenueCatProvider";
import { InAppNotificationBanner } from "@/features/notifications/components/InAppNotificationBanner";
import { AppSplashScreen } from "@/components/AppSplashScreen";
import { ErrorBoundary } from "@/components/ErrorBoundary";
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
// • @stripe/stripe-react-native declares forwardRef render functions without a ref param (React 19 deprecation).
// • react-native-worklets TurboModule cannot install in Expo Go's sandbox.
LogBox.ignoreLogs([
  "forwardRef render functions accept exactly two parameters",
  "Exception in HostFunction",
]);

// @stripe/stripe-react-native requires a native development build — not available in Expo Go.
// StripeProvider is skipped at render time in Expo Go; the top-level import is kept so
// Expo Router's static file analyzer can resolve the module and detect the default export.
function MaybeStripeProvider({ children }: PropsWithChildren) {
  const stripeKey =
    (Constants.expoConfig?.extra?.stripePublishableKey as string | undefined) ?? "";

  if (__DEV__ && !stripeKey) {
    console.warn(
      "[Lumi] EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set — payments will not work."
    );
  }

  // executionEnvironment === "storeClient" means running inside Expo Go.
  // Stripe's native module is not bundled in Expo Go, and on web it is stubbed
  // (metro.config.js) because the SDK imports native-only modules — so skip the
  // provider in both cases.
  if (Constants.executionEnvironment === "storeClient" || Platform.OS === "web") {
    return <>{children}</>;
  }

  return (
    <StripeProvider publishableKey={stripeKey}>
      <>{children}</>
    </StripeProvider>
  );
}

// In Expo Go, expo-splash-screen can reject (the native module isn't always
// installed); swallow it so we don't get an unhandled-rejection warning.
SplashScreen.preventAutoHideAsync().catch(() => {});

function ColorSchemeSync() {
  const isDarkMode = useAppStore((s) => s.isDarkMode);
  const { setColorScheme } = useColorScheme();
  useEffect(() => {
    setColorScheme(isDarkMode ? "dark" : "light");
  }, [isDarkMode, setColorScheme]);
  return null;
}

function AuthGate() {
  const { isAuthenticated, isAuthInitialized, isProfileSynced, hasCompletedOnboarding } = useAppStore();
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

    if (!isAuthenticated && !inAuthGroup) {
      router.replace("/(auth)/welcome");
    } else if (isAuthenticated && !hasCompletedOnboarding && !inOnboarding) {
      router.replace("/(onboarding)/topics");
    } else if (isAuthenticated && hasCompletedOnboarding && (inAuthGroup || inOnboarding)) {
      // Covers two cases:
      // 1. Normal login: user just signed in and is still on an auth screen.
      // 2. Race-condition recovery: profile loaded after AuthGate already
      //    redirected to onboarding; now we know onboarding is done.
      router.replace("/(tabs)");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAuthInitialized, isProfileSynced, hasCompletedOnboarding, segments]);

  return null;
}

function RootLayoutInner() {
  useAuth();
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
          <MaybeStripeProvider>
            <NotificationProvider>
              <PushProvider>
                <RevenueCatProvider>
                  <ErrorBoundary>
                    <RootLayoutInner />
                  </ErrorBoundary>
                </RevenueCatProvider>
              </PushProvider>
            </NotificationProvider>
          </MaybeStripeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Sentry.wrap enables native crash context, touch breadcrumbs, and (with the
// metro Debug IDs) source-mapped stack traces for the whole tree.
export default Sentry.wrap(RootLayout);
