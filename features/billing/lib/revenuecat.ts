import Constants from "expo-constants";
import { Linking, Platform } from "react-native";

/**
 * Thin wrapper around `react-native-purchases` (RevenueCat) — the sole mobile
 * billing path. App Store Review Guideline 3.1.1 / Play Billing require native
 * IAP for unlocking digital subscriptions consumed in-app, so this is the only
 * purchase mechanism on mobile (the web app's Stripe checkout is a separate,
 * unrelated billing surface — see docs/RFCs/RFC-012-In-App-Purchases.md).
 *
 * Design constraints:
 * - Must typecheck/lint BEFORE the package is installed, so we declare the small
 *   subset of the SDK surface we use locally and load the module via a guarded
 *   dynamic `require` rather than a static import.
 * - Must no-op in Expo Go (native module unavailable) — stubbed out in
 *   metro.config.js instead of being rendered conditionally.
 * - The webhook (`revenuecat-webhook`) + `entitlements` table remain canonical
 *   for entitlement truth; `customerInfo` here is RevenueCat-server-validated and
 *   used only to reflect a just-completed purchase locally.
 */

const ENTITLEMENT_ID = "premium"; // must match the RevenueCat Entitlement identifier

// ── Minimal local typings for the subset we use ──────────────────────────────
export interface RCPackage {
  identifier: string;
}
interface RCEntitlementInfo {
  isActive?: boolean;
}
interface RCCustomerInfo {
  entitlements: { active: Record<string, RCEntitlementInfo | undefined> };
}
interface RCOfferings {
  current?: { availablePackages: RCPackage[] } | null;
}
interface PurchasesModule {
  configure(opts: { apiKey: string; appUserID?: string }): void;
  getOfferings(): Promise<RCOfferings>;
  purchasePackage(pkg: RCPackage): Promise<{ customerInfo: RCCustomerInfo }>;
  restorePurchases(): Promise<RCCustomerInfo>;
  getCustomerInfo(): Promise<RCCustomerInfo>;
}

const isExpoGo = Constants.executionEnvironment === "storeClient";

let _cached: PurchasesModule | null | undefined;

/** Lazily resolve the native module; null in Expo Go or before it's installed. */
function getPurchases(): PurchasesModule | null {
  if (_cached !== undefined) return _cached;
  if (isExpoGo) {
    _cached = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("react-native-purchases");
    _cached = (mod.default ?? mod) as PurchasesModule;
  } catch {
    _cached = null; // package not installed yet (npx expo install react-native-purchases)
  }
  return _cached;
}

function apiKey(): string | undefined {
  const extra = Constants.expoConfig?.extra as
    | Record<string, string | undefined>
    | undefined;
  return Platform.OS === "ios" ? extra?.revenueCatIosKey : extra?.revenueCatAndroidKey;
}

function isPremiumActive(info: RCCustomerInfo): boolean {
  return Boolean(info.entitlements.active[ENTITLEMENT_ID]?.isActive ?? info.entitlements.active[ENTITLEMENT_ID]);
}

/** True when native IAP can run (dev/standalone build with the package present). */
export function isRevenueCatAvailable(): boolean {
  return getPurchases() !== null && Boolean(apiKey());
}

/**
 * Configure RevenueCat for the signed-in user. `appUserID` must be the Supabase
 * user id so the webhook maps back to `entitlements.user_id`. Returns the
 * current premium state (RevenueCat-validated), or null if unavailable.
 */
export async function configureRevenueCat(appUserID: string): Promise<boolean | null> {
  const Purchases = getPurchases();
  const key = apiKey();
  if (!Purchases || !key) return null;

  Purchases.configure({ apiKey: key, appUserID });
  try {
    const info = await Purchases.getCustomerInfo();
    return isPremiumActive(info);
  } catch {
    return null;
  }
}

export interface PurchaseResult {
  ok: boolean;
  premium: boolean;
  cancelled: boolean;
  error?: string;
}

/** Present the store purchase sheet for the Premium package. */
export async function purchasePremium(): Promise<PurchaseResult> {
  const Purchases = getPurchases();
  if (!Purchases) {
    return { ok: false, premium: false, cancelled: false, error: "IAP unavailable" };
  }
  try {
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages?.[0];
    if (!pkg) {
      return { ok: false, premium: false, cancelled: false, error: "The subscription isn't available right now. Please try again later." };
    }
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { ok: true, premium: isPremiumActive(customerInfo), cancelled: false };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    if (err.userCancelled) {
      return { ok: false, premium: false, cancelled: true };
    }
    return { ok: false, premium: false, cancelled: false, error: err.message ?? "Purchase failed" };
  }
}

/** Restore previous purchases (App Store submission requirement). */
export async function restorePremium(): Promise<boolean | null> {
  const Purchases = getPurchases();
  if (!Purchases) return null;
  try {
    const info = await Purchases.restorePurchases();
    return isPremiumActive(info);
  } catch {
    return null;
  }
}

/**
 * Opens the OS-native subscription management screen. This is the only
 * "manage my subscription" affordance on mobile — App Store / Play Store own
 * cancellation, plan changes, and billing history for IAP subscriptions; there
 * is no in-app equivalent to build.
 */
export async function openNativeSubscriptionManagement(): Promise<boolean> {
  const url =
    Platform.OS === "ios"
      ? "itms-apps://apps.apple.com/account/subscriptions"
      : "https://play.google.com/store/account/subscriptions?package=com.lumi.app";
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) return false;
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
