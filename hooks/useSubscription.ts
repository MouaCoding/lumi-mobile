import { useState } from "react";
import { Alert } from "react-native";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import {
  isRevenueCatAvailable,
  purchasePremium,
  restorePremium,
} from "@/lib/revenuecat";

/**
 * Premium purchase via native IAP (RevenueCat) — replaces the previous Stripe
 * PaymentSheet flow on mobile (App Store / Play require native IAP for digital
 * subscriptions; see docs/RFCs/RFC-012-In-App-Purchases.md). Stripe remains the
 * web app's billing path.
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

  const subscribe = async () => {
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

  // Subscription management on mobile is handled by the OS (App Store / Play
  // Store subscription settings). The Stripe customer portal remains for users
  // who subscribed via the web app.
  const openCustomerPortal = async () => {
    try {
      const { data } = await supabase.functions.invoke("customer-portal");
      return data?.url as string | undefined;
    } catch {
      return undefined;
    }
  };

  return { subscribe, restore, openCustomerPortal, loading };
}
