import { useState, type ReactNode } from "react";
import { Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { ArrowLeft, Check, Copy } from "@/components/icons";
import { LumiAnimation, type LumiState } from "@/components/LumiAnimation";
import { Appear } from "@/components/Motion";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormMessage } from "@/components/ui/FormMessage";
import { LumiAlert } from "@/components/ui/LumiAlert";
import { CodeInput } from "@/features/auth/components/CodeInput";
import { useAuthenticator } from "@/features/auth/hooks/useAuthenticator";
import { useThemeColors } from "@/hooks/useThemeColors";
import { authErrorMessage } from "@/lib/auth/messages";
import {
  confirmCode,
  removeAuthenticator,
  startAuthenticatorSetup,
  type AuthenticatorSetup,
} from "@/lib/auth/mfa";
import { showAlert } from "@/lib/dialog";

/** Settings screen for signing in with a password and a code from an app. */
export function TwoStepVerification() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { iconPrimary } = useThemeColors();
  const { data: factorId, isError, refetch } = useAuthenticator();
  const [setup, setSetup] = useState<AuthenticatorSetup | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      setSetup(await startAuthenticatorSetup());
    } catch (err) {
      showAlert("danger", "Couldn't start the set-up", authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    await refetch();
    setSetup(null);
  };

  const turnOff = async (id: string) => {
    setBusy(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await removeAuthenticator(id);
      await refetch();
    } catch (err) {
      showAlert("danger", "Two-step verification is still on", authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const askToTurnOff = (id: string) =>
    showAlert("warning", "Turn off two-step verification?", "Your password alone will be enough to sign in.", [
      { text: "Keep it on", style: "cancel" },
      { text: "Turn it off", style: "destructive", onPress: () => turnOff(id) },
    ]);

  let content: ReactNode;
  if (setup) {
    content = <Setup setup={setup} onDone={finish} />;
  } else if (factorId) {
    content = (
      <Intro
        lumi="success"
        title="Two-step verification is on"
        body="From now on, signing in takes your password and a code from your authenticator app."
      >
        <Button label="Turn it off" variant="secondary" onPress={() => askToTurnOff(factorId)} loading={busy} />
      </Intro>
    );
  } else if (factorId === null) {
    content = (
      <Intro
        lumi="info"
        title="Protect your account with a code"
        body="Lumi asks for a 6-digit code after your password, so someone who learns your password still can't get in. You need an authenticator app, like Google Authenticator, Microsoft Authenticator or 1Password."
      >
        <Button label="Set it up" onPress={start} loading={busy} />
      </Intro>
    );
  } else if (isError) {
    content = (
      <ErrorState
        title="Couldn't check your account"
        message="Check your connection, then try again."
        onRetry={refetch}
      />
    );
  } else {
    content = <PageLoadingSpinner />;
  }

  return (
    <View className="flex-1 bg-background dark:bg-dark-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-4 py-3 border-b border-border dark:border-dark-border">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="w-11 h-11 items-center justify-center active:opacity-70"
        >
          <ArrowLeft size={22} color={iconPrimary} />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold text-primary dark:text-dark-foreground">
          Two-step verification
        </Text>
        <View className="w-11" />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {content}
      </ScrollView>
    </View>
  );
}

interface IntroProps {
  lumi: LumiState;
  title: string;
  body: string;
  children: ReactNode;
}

function Intro({ lumi, title, body, children }: IntroProps) {
  return (
    <Appear key={title} className="items-center gap-3">
      <LumiAnimation state={lumi} size={144} />
      <Text
        role="heading"
        accessibilityLiveRegion="polite"
        className="text-xl font-display text-primary dark:text-dark-foreground text-center"
      >
        {title}
      </Text>
      <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed mb-4">
        {body}
      </Text>
      {children}
    </Appear>
  );
}

const IS_PHONE = Platform.OS !== "web";
const COPIED_MS = 2_000;
const QR_SIZE = 208;

function Setup({ setup, onDone }: { setup: AuthenticatorSetup; onDone: () => Promise<void> }) {
  const { iconPrimary } = useThemeColors();
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const openApp = () =>
    Linking.openURL(setup.uri).catch(() =>
      showAlert("info", "No authenticator app found", "Install one first, for example Google Authenticator."),
    );

  const copyKey = async () => {
    await Clipboard.setStringAsync(setup.secret);
    setCopied(true);
    setTimeout(() => setCopied(false), COPIED_MS);
  };

  const check = async (entered: string) => {
    if (checking) return;
    setChecking(true);
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await confirmCode(setup.factorId, entered);
      await onDone();
    } catch (err) {
      setChecking(false);
      setCode("");
      setError(authErrorMessage(err));
    }
  };

  return (
    <View className="gap-4">
      <StepTitle>1. Add Lumi to your authenticator app</StepTitle>
      {IS_PHONE && <Button label="Open my authenticator app" variant="secondary" onPress={openApp} />}

      <View className="items-center gap-3">
        {/* White in dark mode too, or cameras can't read it. */}
        <View className="bg-white rounded-2xl p-2" role="img" aria-label="QR code for your authenticator app">
          <Svg width={QR_SIZE} height={QR_SIZE} viewBox={`0 0 ${setup.qr.size} ${setup.qr.size}`}>
            <Path d={setup.qr.path} fill="black" />
          </Svg>
        </View>
        <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground text-center">
          {IS_PHONE
            ? "Is the app on another phone? Scan this with it, or type in the key."
            : "Scan this with the app, or type in the key."}
        </Text>
      </View>

      <View className="flex-row items-center gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl pl-4 pr-2 py-2">
        <Text
          selectable
          accessibilityLabel={`Key: ${setup.secret}`}
          className="flex-1 text-sm font-medium text-foreground dark:text-dark-foreground tracking-wider"
        >
          {setup.secret.match(/.{1,4}/g)?.join(" ")}
        </Text>
        <Pressable
          onPress={copyKey}
          accessibilityRole="button"
          accessibilityLabel="Copy the key"
          className="flex-row items-center gap-1.5 min-h-[44px] px-3 active:opacity-70"
        >
          {copied ? <Check size={18} color={iconPrimary} /> : <Copy size={18} color={iconPrimary} />}
          <Text className="text-sm font-semibold text-primary dark:text-dark-foreground">
            {copied ? "Copied" : "Copy"}
          </Text>
        </Pressable>
      </View>

      <LumiAlert
        tone="warning"
        title="Save this key somewhere safe"
        message="If you lose your phone, you need it to get your codes back."
      />

      <View className="mt-4">
        <StepTitle>2. Enter the code the app shows</StepTitle>
      </View>
      <CodeInput value={code} onChange={setCode} onComplete={check} />
      <FormMessage message={error} />
      <Button label="Turn it on" onPress={() => check(code)} loading={checking} disabled={code.length < 6} />
      <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground text-center">
        This signs you out on your other devices.
      </Text>
    </View>
  );
}

function StepTitle({ children }: { children: string }) {
  return (
    <Text role="heading" className="text-base font-semibold text-foreground dark:text-dark-foreground">
      {children}
    </Text>
  );
}
