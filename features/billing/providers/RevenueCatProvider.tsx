import { useEffect, type PropsWithChildren } from "react";
import { useAppStore } from "@/lib/store";
import { configureRevenueCat, isRevenueCatAvailable } from "@/features/billing/lib/revenuecat";

/**
 * Configures RevenueCat for the signed-in user and reflects native IAP premium
 * locally. Mirrors MaybeStripeProvider's Expo Go guard: a no-op passthrough when
 * the native module is unavailable (Expo Go, or before the package is installed).
 *
 * Important: this only ever UPGRADES local premium (setPremium(true) when
 * RevenueCat confirms an active entitlement). It never sets premium false — the
 * canonical downgrade comes from the `entitlements` table via check-subscription
 * / useAuth, so an active Stripe (web) subscription is never clobbered, and there
 * is no flip-flop race with the auth sync.
 */
export function RevenueCatProvider({ children }: PropsWithChildren) {
  const userId = useAppStore((s) => s.userId);
  const setPremium = useAppStore((s) => s.setPremium);

  useEffect(() => {
    if (!userId || !isRevenueCatAvailable()) return;
    let cancelled = false;
    configureRevenueCat(userId)
      .then((premium) => {
        if (!cancelled && premium === true) setPremium(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, setPremium]);

  return <>{children}</>;
}
