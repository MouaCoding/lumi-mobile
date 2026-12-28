import { useState } from "react";
import { showAlert } from "@/lib/dialog";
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
      showAlert(
        "info",
        "Purchases don't work here",
        "They need the installed app. Expo Go and the web version can't sell subscriptions.",
      );
      return;
    }

    setLoading(true);
    try {
      const result = await purchasePremium();

      if (result.cancelled) return; // user dismissed the store sheet — silent

      if (!result.ok) {
        showAlert("danger", "The purchase didn't go through", result.error ?? "Please try again.");
        return;
      }

      // RevenueCat-validated entitlement state; bust the 5-min subscription TTL.
      setSubscriptionLastCheckedAt(Date.now());
      setPremium(result.premium);

      if (result.premium) {
        showAlert("success", "You're on Premium", "Thanks for supporting Lumi. Everything is unlocked.");
      } else {
        // Purchase captured but entitlement not active yet (e.g. webhook lag).
        showAlert(
          "info",
          "Payment received",
          "Premium will turn on in a minute or two.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const restore = async () => {
    if (!isRevenueCatAvailable()) {
      showAlert("info", "Purchases can't be restored here", "Open the installed app to restore them.");
      return;
    }
    setLoading(true);
    try {
      const premium = await restorePremium();
      if (premium === null) {
        showAlert("danger", "Couldn't restore your purchases", "Please try again.");
        return;
      }
      setSubscriptionLastCheckedAt(Date.now());
      setPremium(premium);
      showAlert(
        premium ? "success" : "info",
        premium ? "Purchases restored" : "Nothing to restore",
        premium ? "You're on Premium." : "We didn't find an active subscription.",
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
      showAlert(
        "warning",
        "Couldn't open subscription settings",
        "You can manage your subscription in the App Store or Play Store app.",
      );
    }
  };

  return { purchase, restore, manageSubscription, loading };
}
