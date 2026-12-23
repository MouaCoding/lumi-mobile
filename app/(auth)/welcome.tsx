import { ComponentType, useState, useEffect } from "react";
import { View, Text, Pressable, Platform, ScrollView } from "react-native";
import { showAlert } from "@/lib/dialog";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BookOpen, Sparkles, Clock } from "lucide-react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";

import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "@/components/ui/Button";
import { useThemeColors } from "@/hooks/useThemeColors";
import { signInWithGoogle } from "@/lib/auth/googleAuth";
import { signInWithApple } from "@/lib/auth/appleAuth";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

const VALUE_PROPS: { icon: IconComponent; title: string; body: string }[] = [
  {
    icon: BookOpen,
    title: "Pick your topics",
    body: "Choose from tech, climate, markets, culture, and more. We track only verified, reputable sources.",
  },
  {
    icon: Sparkles,
    title: "AI does the reading",
    body: "We scan thousands of articles daily and distil the signal from the noise into a clear, cited briefing.",
  },
  {
    icon: Clock,
    title: "Read in 5 minutes",
    body: "Your digest arrives at the time you choose, every day — focused, ad-free, and worth your attention.",
  },
];

export default function WelcomeScreen() {
  const { iconPrimary } = useThemeColors();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
    }
  }, []);

  async function handleGoogleSignIn() {
    try {
      setIsGoogleLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await signInWithGoogle();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      if (message !== "User cancelled") {
        showAlert("Sign in failed", "Could not sign in with Google. Please try again.");
      }
    } finally {
      setIsGoogleLoading(false);
    }
  }

  async function handleAppleSignIn() {
    try {
      setIsAppleLoading(true);
      await signInWithApple();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code !== "ERR_REQUEST_CANCELED") {
        showAlert("Sign in failed", "Could not sign in with Apple. Please try again.");
      }
    } finally {
      setIsAppleLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pt-10 pb-10"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero */}
        <View className="items-center mb-8">
          <LumiAnimation state="glow" size={88} />

          <View className="items-center gap-2 mt-6">
            <Text className="text-5xl font-display text-primary dark:text-dark-foreground text-center leading-tight">
              Lumi
            </Text>
            <Text className="text-lg text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed max-w-xs">
              Stay informed,{"\n"}without the noise.
            </Text>
            <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center max-w-xs mt-1">
              Your personalized news digest — clear, cited, and done in 5 minutes.
            </Text>
          </View>
        </View>

        {/* Value proposition cards */}
        <View className="gap-3 mb-8">
          {VALUE_PROPS.map((step) => (
            <View
              key={step.title}
              className="flex-row items-start gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-4"
            >
              <View className="w-9 h-9 rounded-xl bg-muted dark:bg-dark-muted items-center justify-center mt-0.5">
                <step.icon size={18} color={iconPrimary} />
              </View>
              <View className="flex-1 pt-0.5">
                <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
                  {step.title}
                </Text>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed mt-1">
                  {step.body}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Actions */}
        <View className="gap-3">
          <Link href="/(auth)/sign-up" asChild>
            <Button label="Create a free account" variant="primary" />
          </Link>

          <Link href="/(auth)/sign-in" asChild>
            <Button label="I already have an account" variant="secondary" />
          </Link>

          <View className="flex-row items-center gap-3 mt-1">
            <View className="flex-1 h-px bg-border dark:bg-dark-border" />
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
              or continue with
            </Text>
            <View className="flex-1 h-px bg-border dark:bg-dark-border" />
          </View>

          {appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={12}
              style={{ height: 52 }}
              onPress={handleAppleSignIn}
            />
          )}

          {/* Colors here are Google's Sign-In branding spec (fixed white button,
              their "G" blue, fixed dark text) — not Lumi design tokens, and
              intentionally don't adapt to dark mode since the button itself
              doesn't. Do not replace with COLORS.*. */}
          <Pressable
            onPress={handleGoogleSignIn}
            disabled={isGoogleLoading || isAppleLoading}
            className="flex-row items-center justify-center gap-3 bg-white border border-border rounded-2xl h-[52px] active:opacity-70"
          >
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#4285F4" }}>G</Text>
            <Text className="text-[#374151] text-base font-medium">
              {isGoogleLoading ? "Signing in…" : "Continue with Google"}
            </Text>
          </Pressable>

          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-xs mt-1">
            By continuing you agree to our{" "}
            <Text className="text-accent">Terms of Service</Text>
            {" "}and{" "}
            <Text className="text-accent">Privacy Policy</Text>.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
