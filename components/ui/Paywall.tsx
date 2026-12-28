import { Modal, View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Check } from "@/components/icons";
import { COLORS, SHADOWS } from "@/constants/theme";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "./Button";

type PaywallReason =
  | "topic-limit"
  | "weekly-deep-dive"
  | "premium-tone"
  | "general";

interface PaywallProps {
  visible: boolean;
  reason?: PaywallReason;
  onDismiss: () => void;
}

const REASON_COPY: Record<PaywallReason, { headline: string; benefits: string[] }> = {
  "topic-limit": {
    headline: "Follow more topics",
    benefits: [
      "Track up to 9 topics at once",
      "See how stories in your topics connect",
      "Priority source coverage",
    ],
  },
  "weekly-deep-dive": {
    headline: "Get a weekly deep dive",
    benefits: [
      "Weekly deep-dive digest with full analysis",
      "Cross-topic insights and trend tracking",
      "Extended source list",
    ],
  },
  "premium-tone": {
    headline: "Make Lumi sound like you",
    benefits: [
      "Analytical, Optimistic & Direct tones",
      "Personalised framing per digest",
      "More topics & delivery times",
    ],
  },
  general: {
    headline: "Make Lumi yours",
    benefits: [
      "Up to 9 topics · multiple delivery times",
      "Weekly deep-dive with cross-topic insights",
      "Three more tones for your digest",
    ],
  },
};

export function Paywall({ visible, reason = "general", onDismiss }: PaywallProps) {
  const router = useRouter();
  const copy = REASON_COPY[reason];

  const handleUpgrade = () => {
    onDismiss();
    router.push("/(tabs)/settings");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
    >
      <Pressable
        className="flex-1 bg-black/40 justify-end"
        onPress={onDismiss}
      >
        <Pressable
          className="bg-background dark:bg-dark-card rounded-t-3xl px-6 pt-6 pb-10"
          style={SHADOWS.modal}
          onPress={() => {}}
        >
          {/* Handle */}
          <View className="w-10 h-1 bg-border dark:bg-dark-border rounded-full self-center mb-6" />

          {/* Lumi mark */}
          <View className="items-center mb-5">
            <LumiAnimation state="happy" size={120} />
            <Text className="text-2xl font-display text-primary dark:text-dark-foreground text-center">
              {copy.headline}
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm text-center mt-1">
              $9.99/month · cancel any time
            </Text>
          </View>

          {/* Benefits */}
          <View className="gap-3 mb-8">
            {copy.benefits.map((b, i) => (
              <View key={i} className="flex-row items-center gap-3">
                <View className="w-6 h-6 rounded-full bg-success/10 items-center justify-center">
                  <Check size={12} weight="bold" color={COLORS.success} />
                </View>
                <Text className="text-foreground dark:text-dark-foreground text-sm flex-1">{b}</Text>
              </View>
            ))}
          </View>

          {/* CTAs */}
          <Button label="Upgrade Lumi" onPress={handleUpgrade} variant="premium" />
          <Pressable onPress={onDismiss} className="mt-3 py-2 items-center">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">Maybe later</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
