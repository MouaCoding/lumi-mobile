import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { authErrorMessage, newPasswordError } from "@/lib/auth/messages";
import { saveNewPassword } from "@/lib/auth/passwordReset";
import { showAlert } from "@/lib/dialog";
import { useAppStore } from "@/lib/store";

/** Where the link in a password reset email ends. AuthGate opens it and moves on from it. */
export default function NewPasswordScreen() {
  const userEmail = useAppStore((s) => s.userEmail);
  const setChoosingPassword = useAppStore((s) => s.setChoosingPassword);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const save = async () => {
    if (saving) return;
    const problem = newPasswordError(password);
    setPasswordError(problem);
    setFormError(null);
    if (problem) return;

    setSaving(true);
    try {
      await saveNewPassword(password);
      setChoosingPassword(false);
      showAlert("success", "Your new password is saved");
    } catch (err) {
      setSaving(false);
      setFormError(authErrorMessage(err));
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
                Choose a new password
              </Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-1 text-sm">
                For {userEmail}
              </Text>
            </View>
            {/* Lumi covers its eyes while you type your password. */}
            <LumiAnimation state={isTyping ? "shy" : "hello"} size={104} />
          </View>

          <View className="gap-4">
            <PasswordInput
              label="New password"
              value={password}
              onChangeText={setPassword}
              onFocus={() => setIsTyping(true)}
              onBlur={() => setIsTyping(false)}
              autoComplete="new-password"
              textContentType="newPassword"
              hint="At least 8 characters"
              error={passwordError}
              returnKeyType="go"
              onSubmitEditing={save}
            />
            <FormMessage message={formError} />
            <Button label="Save password" onPress={save} loading={saving} />
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setChoosingPassword(false)}
            className="self-center mt-8 py-2 active:opacity-70"
          >
            <Text className="text-accent font-semibold text-sm">Not now</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
