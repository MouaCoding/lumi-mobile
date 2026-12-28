import { useState, useEffect } from "react";
import { View, Text, Pressable, Platform, ScrollView } from "react-native";
import { showAlert } from "@/lib/dialog";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Coffee, Newspaper, Tag, type AppIcon } from "@/components/icons";
import { GoogleLogo } from "@/components/GoogleLogo";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";

import { LumiAnimation } from "@/components/LumiAnimation";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { Button } from "@/components/ui/Button";
import { signInWithGoogle } from "@/lib/auth/googleAuth";
import { signInWithApple } from "@/lib/auth/appleAuth";

const VALUE_PROPS: { icon: AppIcon; title: string; body: string }[] = [
  {
    icon: Tag,
    title: "Pick your topics",
    body: "Choose from tech, climate, markets, culture, and more. We track only verified, reputable sources.",
  },
  {
    icon: Newspaper,
    title: "AI does the reading",
    body: "Lumi goes through thousands of articles a day and writes you a short briefing with its sources.",
  },
  {
    icon: Coffee,
    title: "Read in 5 minutes",
    body: "Your digest arrives at the time you choose. No ads.",
  },
];

export default function WelcomeScreen() {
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
        showAlert("danger", "Google sign-in didn't work", "Please try again, or use your email instead.");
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
        showAlert("danger", "Apple sign-in didn't work", "Please try again, or use your email instead.");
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
          <LumiAnimation state="happy" size={144} />

          <View className="items-center gap-2 mt-2">
            <Text className="text-5xl font-display text-primary dark:text-dark-foreground text-center leading-tight">
              Lumi
            </Text>
            <Text className="text-lg text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed max-w-xs">
              Stay informed,{"\n"}without the noise.
            </Text>
            <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center max-w-xs mt-1">
              A short news digest on your topics, with sources. About 5 minutes to read.
            </Text>
          </View>
        </View>

        {/* Value proposition cards */}
        <View className="gap-3 mb-8">
          {VALUE_PROPS.map((step, i) => (
            <Appear
              key={step.title}
              index={i + 1}
              className="flex-row items-start gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-4"
            >
              <View className="w-10 h-10 rounded-xl bg-muted dark:bg-dark-muted items-center justify-center">
                <TwoToneIcon icon={step.icon} size={22} />
              </View>
              <View className="flex-1 pt-0.5">
                <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
                  {step.title}
                </Text>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed mt-1">
                  {step.body}
                </Text>
              </View>
            </Appear>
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
              their logo, fixed dark text) — not Lumi design tokens, and
              intentionally don't adapt to dark mode since the button itself
              doesn't. Do not replace with COLORS.*. */}
          <Pressable
            onPress={handleGoogleSignIn}
            disabled={isGoogleLoading || isAppleLoading}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-3 bg-white border border-border rounded-2xl h-[52px] active:opacity-70"
          >
            <GoogleLogo size={20} />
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
