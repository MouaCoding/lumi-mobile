import { useState } from "react";
import { Alert } from "react-native";
import {
  useStripe,
  PaymentSheetError,
} from "@stripe/stripe-react-native";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";

export function useSubscription() {
  const [loading, setLoading] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const setPremium = useAppStore((s) => s.setPremium);

  const subscribe = async () => {
    setLoading(true);
    try {
      // Ask the backend to create a PaymentIntent for the premium subscription
      const { data, error } = await supabase.functions.invoke(
        "create-checkout",
        { body: { mode: "payment_sheet" } }
      );

      if (error || !data?.clientSecret) {
        Alert.alert("Error", "Could not start checkout. Please try again.");
        return;
      }

      const isSetupIntent = data.clientSecret.startsWith("seti_");
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: "Lumi",
        ...(isSetupIntent
          ? { setupIntentClientSecret: data.clientSecret }
          : { paymentIntentClientSecret: data.clientSecret }),
        customerId: data.customerId,
        customerEphemeralKeySecret: data.ephemeralKey,
        defaultBillingDetails: {},
        allowsDelayedPaymentMethods: false,
        appearance: {
          colors: {
            primary: "#0f3438",
            background: "#f9f5f0",
            componentBackground: "#f7f3ee",
            componentBorder: "#e0d8d0",
            componentDivider: "#e0d8d0",
            primaryText: "#26211d",
            secondaryText: "#7a726c",
            componentText: "#26211d",
            placeholderText: "#7a726c",
          },
        },
      });

      if (initError) {
        Alert.alert("Error", initError.message);
        return;
      }

      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== PaymentSheetError.Canceled) {
          Alert.alert("Payment failed", presentError.message);
        }
        return;
      }

      // Payment successful — sync subscription status
      await supabase.functions.invoke("check-subscription");
      setPremium(true);
      Alert.alert("Welcome to Premium!", "Enjoy unlimited digests.");
    } finally {
      setLoading(false);
    }
  };

  const openCustomerPortal = async () => {
    try {
      const { data } = await supabase.functions.invoke("customer-portal");
      // data.url is a Stripe portal URL — open in browser
      return data?.url as string | undefined;
    } catch {
      return undefined;
    }
  };

  return { subscribe, openCustomerPortal, loading };
}
