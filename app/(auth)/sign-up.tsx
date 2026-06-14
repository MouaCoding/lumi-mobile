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

export default function SignUpScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const { iconMuted } = useThemeColors();

  const handleSignUp = async () => {
    setPasswordError("");
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields.");
      return;
    }
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() || undefined },
      },
    });
    if (error) {
      setLoading(false);
      Alert.alert("Sign up failed", error.message);
    } else if (data.session) {
      // Email confirmation is disabled — session is live; AuthGate will
      // navigate away once useAuth finishes syncing the profile.
    } else {
      setLoading(false);
      Alert.alert(
        "Check your email",
        "We sent a confirmation link to activate your account."
      );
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
              Create account
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
              Start your personalized news journey.
            </Text>
          </View>

          <View className="gap-4">
            <Input
              label="Name (optional)"
              value={name}
              onChangeText={setName}
              autoComplete="name"
              placeholder="Your name"
            />

            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="you@example.com"
            />

            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              placeholder="Min 8 characters"
              error={passwordError}
              hint="At least 8 characters"
            />

            <Button
              label="Create account"
              onPress={handleSignUp}
              loading={loading}
            />
          </View>

          <View className="flex-row justify-center mt-8 gap-1">
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
              Already have an account?
            </Text>
            <Link href="/(auth)/sign-in" asChild>
              <Pressable>
                <Text className="text-accent font-semibold text-sm">Sign in</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
