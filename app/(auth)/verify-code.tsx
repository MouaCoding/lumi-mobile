import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { CodeInput } from "@/features/auth/components/CodeInput";
import { authErrorMessage } from "@/lib/auth/messages";
import { confirmSignIn } from "@/lib/auth/mfa";
import { supabase } from "@/lib/supabase";

/** The second step of signing in. AuthGate opens it and moves on from it. */
export default function VerifyCodeScreen() {
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = async (entered: string) => {
    if (checking) return;
    setChecking(true);
    setError(null);
    try {
      await confirmSignIn(entered);
      // The spinner stays until AuthGate moves on once the profile has loaded.
    } catch (err) {
      setChecking(false);
      setCode("");
      setError(authErrorMessage(err));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pt-14 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center gap-3 pb-8">
            <View className="flex-1">
              <Text className="text-3xl font-display text-primary dark:text-dark-foreground">
                Enter your code
              </Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
                Open your authenticator app and type the code it shows for Lumi.
              </Text>
            </View>
            <LumiAnimation state="info" size={104} />
          </View>

          <View className="gap-4">
            <CodeInput value={code} onChange={setCode} onComplete={check} autoFocus />
            <FormMessage message={error} />
            <Button label="Continue" onPress={() => check(code)} loading={checking} disabled={code.length < 6} />
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed">
              New phone? Add the key you saved during set-up to your authenticator app, and it shows
              your codes again.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => supabase.auth.signOut({ scope: "local" })}
            className="self-center mt-8 py-2 active:opacity-70"
          >
            <Text className="text-accent font-semibold text-sm">Use a different account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
