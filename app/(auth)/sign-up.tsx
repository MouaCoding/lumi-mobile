import { useRef, useState, type ComponentRef } from "react";
import { View, Text, Pressable, KeyboardAvoidingView, ScrollView, type TextInput } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { supabase } from "@/lib/supabase";
import { authErrorMessage, isValidEmail } from "@/lib/auth/messages";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { SocialSignIn } from "@/features/auth/components/SocialSignIn";
import { useThemeColors } from "@/hooks/useThemeColors";

export default function SignUpScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [isTypingPassword, setIsTypingPassword] = useState(false);
  const { iconMuted } = useThemeColors();

  const handleSignUp = async () => {
    if (loading) return;
    const nextEmailError = isValidEmail(email) ? "" : "Enter a valid email address.";
    const nextPasswordError = password.length >= 8 ? "" : "Use at least 8 characters.";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    setNotice(null);
    if (nextEmailError || nextPasswordError) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() || undefined } },
      });
      if (error) throw error;
      // With a session the button keeps its spinner until AuthGate opens
      // onboarding. Without one, the project requires confirming the email.
      if (!data.session) {
        setLoading(false);
        setNotice("Check your email. We sent a link to confirm your account.");
      }
    } catch (err) {
      setLoading(false);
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
                  Create account
                </Text>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
                  Three quick questions, then your first digest.
                </Text>
              </View>
              {/* Lumi covers its eyes while you type your password. */}
              <LumiAnimation state={isTypingPassword ? "shy" : "hello"} size={104} />
            </View>
          </View>

          <View className="gap-4">
            <Input
              label="Name (optional)"
              value={name}
              onChangeText={setName}
              autoComplete="name"
              textContentType="name"
              placeholder="Your name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />

            <Input
              ref={emailRef}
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
              autoComplete="new-password"
              textContentType="newPassword"
              error={passwordError}
              hint="At least 8 characters"
              returnKeyType="go"
              onSubmitEditing={handleSignUp}
            />

            <FormMessage message={formError} />
            <FormMessage message={notice} tone="info" />

            <Button label="Create account" onPress={handleSignUp} loading={loading} />

            <SocialSignIn />
          </View>

          <View className="flex-row justify-center mt-8 gap-1">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
              Already have an account?
            </Text>
            <Link href="/(auth)/sign-in" replace asChild>
              <Pressable accessibilityRole="link">
                <Text className="text-accent font-semibold text-sm">Sign in</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
