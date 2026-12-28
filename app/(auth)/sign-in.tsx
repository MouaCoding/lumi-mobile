import { useRef, useState, type ComponentRef } from "react";
import { View, Text, Pressable, KeyboardAvoidingView, ScrollView, type TextInput } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { supabase } from "@/lib/supabase";
import { authErrorMessage, isValidEmail } from "@/lib/auth/messages";
import { sendResetLink } from "@/lib/auth/passwordReset";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { SocialSignIn } from "@/features/auth/components/SocialSignIn";
import { useThemeColors } from "@/hooks/useThemeColors";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [isTypingPassword, setIsTypingPassword] = useState(false);
  const { iconMuted } = useThemeColors();

  const resetMessages = () => {
    setPasswordError("");
    setFormError(null);
    setNotice(null);
  };

  const handleSignIn = async () => {
    if (loading) return;
    resetMessages();
    const nextEmailError = isValidEmail(email) ? "" : "Enter a valid email address.";
    setEmailError(nextEmailError);
    if (!password) setPasswordError("Enter your password.");
    if (nextEmailError || !password) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      // The spinner stays until AuthGate moves on once the profile has loaded.
    } catch (err) {
      setLoading(false);
      setFormError(authErrorMessage(err));
    }
  };

  const handleForgotPassword = async () => {
    resetMessages();
    if (!isValidEmail(email)) {
      setEmailError("Enter your email address first, then tap “Forgot password?”.");
      return;
    }
    setEmailError("");
    try {
      await sendResetLink(email.trim());
      setNotice("Check your email. If you have an account, a reset link is on its way. Open it on this device.");
    } catch (err) {
      setFormError(authErrorMessage(err));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          <View className="pt-6 pb-8">
            <Link href="/(auth)/welcome" dismissTo asChild>
              <Pressable accessibilityRole="button" hitSlop={12} className="mb-4 flex-row items-center gap-1 self-start active:opacity-70">
                <ArrowLeft size={18} color={iconMuted} />
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">Back</Text>
              </Pressable>
            </Link>
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-3xl font-display text-primary dark:text-dark-foreground">
                  Welcome back
                </Text>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
                  Sign in to read today&apos;s digest.
                </Text>
              </View>
              {/* Lumi covers its eyes while you type your password. */}
              <LumiAnimation state={isTypingPassword ? "shy" : "hello"} size={104} />
            </View>
          </View>

          <View className="gap-4">
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              placeholder="you@example.com"
              error={emailError}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <PasswordInput
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={setPassword}
              onFocus={() => setIsTypingPassword(true)}
              onBlur={() => setIsTypingPassword(false)}
              autoComplete="current-password"
              textContentType="password"
              error={passwordError}
              returnKeyType="go"
              onSubmitEditing={handleSignIn}
            />

            <Pressable
              accessibilityRole="button"
              onPress={handleForgotPassword}
              className="self-end py-1 active:opacity-70"
            >
              <Text className="text-accent text-sm">Forgot password?</Text>
            </Pressable>

            <FormMessage message={formError} />
            <FormMessage message={notice} tone="info" />

            <Button label="Sign in" onPress={handleSignIn} loading={loading} />

            <SocialSignIn />
          </View>

          <View className="flex-row justify-center mt-8 gap-1">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">No account?</Text>
            <Link href="/(auth)/sign-up" replace asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-accent font-semibold text-sm">Sign up</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
