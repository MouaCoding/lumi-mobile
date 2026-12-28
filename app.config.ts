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
  // The new architecture is always on; there is no opt-in field.
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.lumi.app",
    usesAppleSignIn: true,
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
    // Where Firebase's file is, which Android needs for push notifications. On EAS
    // it's a file variable: see docs/runbooks/push-notifications.md.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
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
    "expo-image",
    "expo-apple-authentication",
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
    // Public client credentials. Overridable per build via EXPO_PUBLIC_* so the
    // project can be pointed at staging without a code change; lib/config.ts
    // falls back to the production values when these are unset.
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    // RevenueCat public SDK keys (platform-specific). Client-visible by design —
    // see docs/RFCs/RFC-012-In-App-Purchases.md.
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY,
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY,
    eas: {
      // @mouacoding/lumi-mobile on expo.dev. Not a secret: it ships in the app.
      projectId: process.env.EAS_PROJECT_ID ?? "ca927b2d-5fb6-4953-9d9d-2a4e5e4969e8",
    },
  },
});
