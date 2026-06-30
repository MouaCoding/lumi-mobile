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

  // ── @stripe/stripe-react-native stub (web only) ───────────────────────────
  // Stripe's RN SDK imports native-only modules (codegenNativeCommands) that
  // can't bundle for web. It's eagerly imported in app/_layout.tsx for the
  // static route analyzer; MaybeStripeProvider already skips rendering it on
  // web, so stubbing the module on web is safe.
  if (
    platform === "web" &&
    (moduleName === "@stripe/stripe-react-native" ||
      moduleName.startsWith("@stripe/stripe-react-native/"))
  ) {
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
