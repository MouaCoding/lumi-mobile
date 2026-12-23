// getSentryExpoConfig is a drop-in for getDefaultConfig that also injects Sentry
// Debug IDs into the bundle so EAS builds can upload source maps (readable
// stack traces). It calls getDefaultConfig internally, so the resolver override
// and NativeWind wrapping below still apply on top.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = getSentryExpoConfig(__dirname);

// ── EAS native build detection ────────────────────────────────────────────────
// EAS automatically sets EAS_BUILD=true in CI. When building a native binary
// (eas build), react-native-purchases is registered by CocoaPods/Gradle and its
// JS layer must be included in the bundle so the JS ↔ native bridge works.
// In Expo Go dev (no EAS_BUILD), stub the package to prevent a fatal startup
// crash: react-native-purchases/dist/purchases.js runs module-level code
// (`new NativeEventEmitter(RNPurchases)`) that calls NativeJSLogger.addListener
// on load — but RNPurchases is undefined in Expo Go, crashing the JS runtime
// before the app can register ("main" has not been registered).
const isEASBuild = process.env.EAS_BUILD === "true";

// ── Cache per backend ────────────────────────────────────────────────────────
// On web the app config, including the Supabase URL, is compiled into the bundle,
// but Metro's cache ignores changes to it. Without this, a production export made
// after an E2E build would point at the test server, and the other way round.
config.cacheVersion = [
  config.cacheVersion,
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
].join("|");

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // ── @opentelemetry stub ───────────────────────────────────────────────────
  // @supabase/supabase-js (>=2.106) lazily does `import('@opentelemetry/api')`
  // for optional tracing. The package is not a dependency, so Metro cannot
  // transform the dynamic import and leaves a raw `import()` that Hermes cannot
  // compile — breaking `expo export` / production release builds.
  if (moduleName === "@opentelemetry/api" || moduleName.startsWith("@opentelemetry/")) {
    return { type: "empty" };
  }

  // ── react-native-purchases stub (Expo Go only) ────────────────────────────
  // RevenueCat's SDK runs module-level NativeEventEmitter setup on load, which
  // crashes Expo Go. Stub it to an empty module unless this is an EAS native
  // build (where CocoaPods/Gradle registers the actual native module).
  if (
    !isEASBuild &&
    (moduleName === "react-native-purchases" ||
      moduleName === "react-native-purchases-ui" ||
      moduleName === "@revenuecat/purchases-js" ||
      moduleName.startsWith("@revenuecat/purchases-js/"))
  ) {
    return { type: "empty" };
  }

  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./global.css" });
