import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";
import { FacebookLogo } from "@/components/FacebookLogo";
import { GoogleLogo } from "@/components/GoogleLogo";
import { AppleLogo } from "@/components/icons";
import { COLORS } from "@/constants/theme";
import { useSocialProviders } from "@/features/auth/hooks/useSocialProviders";
import { signInWithApple } from "@/lib/auth/appleAuth";
import { authErrorMessage } from "@/lib/auth/messages";
import { signInWithBrowser } from "@/lib/auth/oauth";
import type { SocialProvider } from "@/lib/auth/providers";
import { showAlert } from "@/lib/dialog";

const NAMES: Record<SocialProvider, string> = { apple: "Apple", google: "Google", facebook: "Facebook" };
// Apple requires its own button on iPhones.
const HAS_APPLE_BUTTON = Platform.OS === "ios";

/** "or continue with" and a button for each provider that's switched on. */
export function SocialSignIn() {
  const providers = useSocialProviders();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  if (providers.length === 0) return null;

  const signIn = async (provider: SocialProvider) => {
    if (pending) return;
    setPending(provider);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const signedIn =
        provider === "apple" && HAS_APPLE_BUTTON
          ? await signInWithApple()
          : await signInWithBrowser(provider);
      // The spinner stays until AuthGate moves on once the profile has loaded.
      if (!signedIn) setPending(null);
    } catch (err) {
      setPending(null);
      console.warn(`[SocialSignIn] ${provider}:`, err);
      showAlert(
        "danger",
        `${NAMES[provider]} sign-in didn't work`,
        authErrorMessage(err, "Please try again, or use your email instead."),
      );
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3 my-1">
        <View className="flex-1 h-px bg-border dark:bg-dark-border" />
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
          or continue with
        </Text>
        <View className="flex-1 h-px bg-border dark:bg-dark-border" />
      </View>

      {providers.map((provider) =>
        provider === "apple" && HAS_APPLE_BUTTON ? (
          <AppleAuthentication.AppleAuthenticationButton
            key={provider}
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
            cornerRadius={16}
            style={{ height: 52 }}
            onPress={() => signIn(provider)}
          />
        ) : (
          <ProviderButton
            key={provider}
            provider={provider}
            loading={pending === provider}
            disabled={pending !== null}
            onPress={() => signIn(provider)}
          />
        ),
      )}
    </View>
  );
}

interface ProviderButtonProps {
  provider: SocialProvider;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}

// White in dark mode too: the providers' rules fix the logo's colours and what
// is behind it, so these don't use the app's own colours.
function ProviderButton({ provider, loading, disabled, onPress }: ProviderButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Continue with ${NAMES[provider]}`}
      aria-disabled={disabled}
      aria-busy={loading}
      className="flex-row items-center justify-center gap-3 bg-white border border-border rounded-2xl h-[52px] active:opacity-70"
    >
      {loading ? (
        <ActivityIndicator size="small" color={COLORS.primary} />
      ) : (
        <>
          {provider === "apple" && <AppleLogo size={22} weight="fill" color="#000000" />}
          {provider === "google" && <GoogleLogo size={20} />}
          {provider === "facebook" && <FacebookLogo size={20} />}
          <Text className="text-[#374151] text-base font-medium">Continue with {NAMES[provider]}</Text>
        </>
      )}
    </Pressable>
  );
}
