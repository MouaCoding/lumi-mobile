import { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Lumi",
  slug: "lumi-mobile",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "lumi",
  userInterfaceStyle: "automatic",
  // New architecture is enabled by default in Expo SDK 55+, no opt-in field needed.
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.lumi.app",
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#faf7f5",
    },
    package: "com.lumi.app",
    permissions: ["NOTIFICATIONS", "RECEIVE_BOOT_COMPLETED", "VIBRATE"],
  },
  web: {
    bundler: "metro",
    // SPA (client-side) rendering. The previous "static" (SSG) pre-rendered each
    // route in Node and hydrated in-browser, which left this native-heavy app
    // stuck on the splash frame. "single" emits one client-rendered index.html.
    output: "single",
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    // Native crash reporting + source-map upload during EAS build. The DSN is
    // read at runtime from EXPO_PUBLIC_SENTRY_DSN; the upload auth token comes
    // from the SENTRY_AUTH_TOKEN EAS secret at build time.
    "@sentry/react-native",
    [
      "expo-notifications",
      {
        icon: "./assets/notification-icon.png",
        color: "#174145",
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#faf7f5",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    // Public client credentials. Overridable per build via EXPO_PUBLIC_* so the
    // project can be pointed at staging without a code change; lib/config.ts
    // falls back to the production values when these are unset.
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    // RevenueCat public SDK keys (platform-specific). Client-visible by design,
    // like the Stripe publishable key. See docs/RFCs/RFC-012-In-App-Purchases.md.
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY,
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY,
    eas: {
      projectId: process.env.EAS_PROJECT_ID ?? "",
    },
  },
});
