import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useThemeColors } from "@/hooks/useThemeColors";
export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const { iconMuted } = useThemeColors();

  const handleSignIn = async () => {
    setEmailError("");
    if (!email || !password) {
      setEmailError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoading(false);
        // "Network request failed" means the phone can't reach Supabase.
        // Surface a more actionable hint instead of the generic fetch error.
        const isNetworkError = /network request failed|failed to fetch/i.test(
          error.message,
        );
        Alert.alert(
          "Sign in failed",
          isNetworkError
            ? "Could not reach the server. Check that your phone has internet, is not on a restricted WiFi, and is not using a VPN."
            : error.message,
        );
        console.error("[sign-in] supabase error:", error);
      }
      // On success keep loading=true; AuthGate will navigate away once
      // useAuth finishes syncing the session into the store.
    } catch (e) {
      setLoading(false);
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert("Sign in failed", msg);
      console.error("[sign-in] threw:", e);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      Alert.alert("Reset password", "Enter your email address first.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) {
      Alert.alert("Error", error.message);
    } else {
      Alert.alert("Check your email", "A password reset link has been sent.");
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
            <Link href="/(auth)/welcome" asChild>
              <Pressable className="mb-6 flex-row items-center gap-1">
                <ArrowLeft size={16} color={iconMuted} />
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">Back</Text>
              </Pressable>
            </Link>
            <Text className="text-3xl font-display text-primary dark:text-dark-foreground">
              Welcome back
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
              Sign in to continue your daily ritual.
            </Text>
          </View>

          <View className="gap-4">
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="you@example.com"
              error={emailError}
            />

            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              placeholder="••••••••"
            />

            <Pressable onPress={handleForgotPassword} className="self-end">
              <Text className="text-accent text-sm">Forgot password?</Text>
            </Pressable>

            <Button
              label="Sign in"
              onPress={handleSignIn}
              loading={loading}
              style={{ marginTop: 8 }}
            />
          </View>

          <View className="flex-row justify-center mt-8 gap-1">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">No account?</Text>
            <Link href="/(auth)/sign-up" asChild>
              <Pressable>
                <Text className="text-accent font-semibold text-sm">Sign up</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
