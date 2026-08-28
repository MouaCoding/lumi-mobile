import { useState } from "react";
import { Alert } from "react-native";
import { useAppStore } from "@/lib/store";
import {
  isRevenueCatAvailable,
  purchasePremium,
  restorePremium,
  openNativeSubscriptionManagement,
} from "@/features/billing/lib/revenuecat";

/**
 * Premium purchase via native IAP (RevenueCat) — the only mobile billing path
 * (App Store / Play require native IAP for digital subscriptions; see
 * docs/RFCs/RFC-012-In-App-Purchases.md).
 *
 * Entitlement truth stays canonical in `entitlements` (written by the
 * revenuecat-webhook). `customerInfo` from RevenueCat is server-validated, so we
 * use it to reflect a just-completed purchase locally without waiting on the
 * webhook round-trip.
 */
export function useSubscription() {
  const [loading, setLoading] = useState(false);
  const setPremium = useAppStore((s) => s.setPremium);
  const setSubscriptionLastCheckedAt = useAppStore((s) => s.setSubscriptionLastCheckedAt);

  const purchase = async () => {
    if (!isRevenueCatAvailable()) {
      Alert.alert(
        "Not available",
        "Purchases require a development or production build, not Expo Go.",
      );
      return;
    }

    setLoading(true);
    try {
      const result = await purchasePremium();

      if (result.cancelled) return; // user dismissed the store sheet — silent

      if (!result.ok) {
        Alert.alert("Purchase failed", result.error ?? "Please try again.");
        return;
      }

      // RevenueCat-validated entitlement state; bust the 5-min subscription TTL.
      setSubscriptionLastCheckedAt(Date.now());
      setPremium(result.premium);

      if (result.premium) {
        Alert.alert("Welcome to Premium!", "Enjoy unlimited digests.");
      } else {
        // Purchase captured but entitlement not active yet (e.g. webhook lag).
        Alert.alert(
          "Payment received",
          "Your subscription is being activated — premium will unlock shortly.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const restore = async () => {
    if (!isRevenueCatAvailable()) {
      Alert.alert("Not available", "Restoring purchases requires a native build.");
      return;
    }
    setLoading(true);
    try {
      const premium = await restorePremium();
      if (premium === null) {
        Alert.alert("Restore failed", "Could not restore purchases. Please try again.");
        return;
      }
      setSubscriptionLastCheckedAt(Date.now());
      setPremium(premium);
      Alert.alert(
        premium ? "Purchases restored" : "Nothing to restore",
        premium ? "Your Premium subscription is active." : "No active subscription was found.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Subscription management on mobile is entirely owned by the OS (App Store /
  // Play Store subscription settings) — there is no in-app portal to build.
  const manageSubscription = async () => {
    const opened = await openNativeSubscriptionManagement();
    if (!opened) {
      Alert.alert(
        "Could not open subscription settings",
        "Manage your subscription from the App Store / Play Store app instead.",
      );
    }
  };

  return { purchase, restore, manageSubscription, loading };
}
