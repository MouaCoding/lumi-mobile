import { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sparkles, Bell, Send, Settings2 } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";
import { toDbChannels } from "@/constants/channels";
import { useThemeColors } from "@/hooks/useThemeColors";
import { streamChat } from "@/features/chat/lib/stream-chat";
import { parseDigestConfigFromMessage } from "@/features/digest/types/digestConfig";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { LumiAnimation } from "@/components/LumiAnimation";
import { COLORS } from "@/constants/theme";

type Mode = "choose" | "ai" | "manual";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const WELCOME: ChatMessage = {
  id: "0",
  role: "assistant",
  content:
    "Hi! Tell me what you want to track and how often, and I'll configure the perfect notification setup for you. For example: \"Alert me to major AI news immediately, and send a morning digest at 8am.\"",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { userId, preferences, setPreferences } = useAppStore();
  const { iconPrimary, placeholder } = useThemeColors();

  const [mode, setMode] = useState<Mode>("choose");
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Manual mode: push only by default
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(preferences.channels.includes("email"));

  const applyAiResponse = useCallback((accumulated: string) => {
    const config = parseDigestConfigFromMessage(accumulated);
    if (config) {
      setPushEnabled(config.notifications.push);
      setEmailEnabled(config.notifications.email);
      return;
    }
    // Infer channels from natural language
    const lower = accumulated.toLowerCase();
    if (lower.includes("email")) setEmailEnabled(true);
  }, []);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setIsStreaming(true);
    setChatError(null);
    setAiConfigured(false);

    let accumulated = "";
    const chatMessages = next
      .filter((m) => m.id !== "0")
      .map((m) => ({ role: m.role, content: m.content }));

    const onDelta = (chunk: string) => {
      accumulated += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant" && last.id.startsWith("ai-")) {
          return prev.map((m, i) =>
            i === prev.length - 1 ? { ...m, content: accumulated } : m,
          );
        }
        return [
          ...prev,
          { id: `ai-${Date.now()}`, role: "assistant", content: accumulated },
        ];
      });
      scrollRef.current?.scrollToEnd({ animated: false });
    };

    const onDone = () => {
      setIsStreaming(false);
      applyAiResponse(accumulated);
      setAiConfigured(true);
      scrollRef.current?.scrollToEnd({ animated: true });
    };

    try {
      await streamChat({ messages: chatMessages, onDelta, onDone, functionName: "notification-ai" });
    } catch {
      // notification-ai not deployed — fall back to general chat with notification context
      try {
        const contextMessages = [
          { role: "user" as const, content: "I am setting up notification preferences for my Lumi AI news digest app." },
          { role: "assistant" as const, content: WELCOME.content },
          ...chatMessages,
        ];
        await streamChat({ messages: contextMessages, onDelta, onDone, functionName: "chat" });
      } catch {
        setIsStreaming(false);
        const fallback = "I'll set up push notifications for you. You'll get alerts whenever your digest is ready. You can add email delivery any time in Settings.";
        setMessages((prev) => [
          ...prev,
          { id: `ai-${Date.now()}`, role: "assistant", content: fallback },
        ]);
        setPushEnabled(true);
        setAiConfigured(true);
      }
    }
  }, [input, isStreaming, messages, applyAiResponse]);

  const handleNext = async () => {
    setSaving(true);
    try {
      const channels: string[] = [];
      if (pushEnabled) channels.push("push");
      if (emailEnabled) channels.push("email");
      if (channels.length === 0) channels.push("push");

      setPreferences({ channels });

      if (userId) {
        await supabase.from("user_preferences").upsert(
          {
            user_id: userId,
            delivery_channels: toDbChannels(channels),
          },
          { onConflict: "user_id" },
        );
        await supabase.from("profiles").update({ onboarding_step: 4 }).eq("id", userId);
      }

      router.push("/(onboarding)/preview");
    } catch {
      Alert.alert("Error", "Could not save notification settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="px-6 pt-6">
        <ProgressBar step={4} totalSteps={5} />
      </View>

      <View className="flex-1">
        {mode === "choose" && (
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-6 pb-10"
            showsVerticalScrollIndicator={false}
          >
            <View className="pt-8 pb-4 items-center">
              <LumiAnimation state="calm" size={64} />
            </View>

            <View className="pb-6">
              <Text className="text-3xl font-display text-primary dark:text-dark-foreground leading-tight">
                {"Create your first\nnotification"}
              </Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground mt-2 text-sm leading-relaxed">
                {"Choose how you'd like to set up your alerts."}
              </Text>
            </View>

            <View className="gap-3">
              {/* AI-Guided */}
              <Pressable
                className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-5 active:opacity-80"
                onPress={() => setMode("ai")}
              >
                <View className="flex-row items-center gap-3 mb-2">
                  <View className="w-11 h-11 rounded-full bg-accent items-center justify-center">
                    <Sparkles size={20} color={COLORS.primaryForeground} />
                  </View>
                  <View>
                    <Text className="text-foreground dark:text-dark-foreground font-semibold text-base">
                      AI-Guided Setup
                    </Text>
                    <Text className="text-accent text-xs font-semibold uppercase tracking-wider">
                      Recommended
                    </Text>
                  </View>
                </View>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed">
                  {"Tell Lumi what you want to track and I'll create the perfect notification for you."}
                </Text>
              </Pressable>

              {/* Manual setup */}
              <Pressable
                className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-5 active:opacity-80"
                onPress={() => setMode("manual")}
              >
                <View className="flex-row items-center gap-3 mb-2">
                  <View className="w-11 h-11 rounded-full bg-muted dark:bg-dark-muted items-center justify-center">
                    <Settings2 size={20} color={iconPrimary} />
                  </View>
                  <Text className="text-foreground dark:text-dark-foreground font-semibold text-base">
                    Manual Setup
                  </Text>
                </View>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed">
                  Choose your channels and timing yourself.
                </Text>
              </Pressable>

              {/* Skip */}
              <Pressable
                className="items-center py-3 active:opacity-70"
                onPress={handleNext}
                disabled={saving}
              >
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">
                  Skip for now
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        )}

        {mode === "ai" && (
          <KeyboardAvoidingView
            className="flex-1"
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              ref={scrollRef}
              className="flex-1"
              contentContainerClassName="px-4 pt-6 pb-4 gap-3"
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
            >
              {messages.map((msg) => (
                <View
                  key={msg.id}
                  className={`flex-row ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    <View className="w-7 h-7 rounded-full bg-primary/10 items-center justify-center mr-2 mt-0.5 flex-shrink-0">
                      <Sparkles size={12} color={COLORS.primary} />
                    </View>
                  )}
                  <View
                    className={`rounded-2xl px-4 py-3 max-w-[82%] ${
                      msg.role === "user"
                        ? "bg-primary"
                        : "bg-card dark:bg-dark-card border border-border dark:border-dark-border"
                    }`}
                  >
                    <Text
                      className={`text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "text-primary-foreground"
                          : "text-foreground dark:text-dark-foreground"
                      }`}
                    >
                      {msg.content}
                    </Text>
                  </View>
                </View>
              ))}
              {isStreaming && messages[messages.length - 1]?.role !== "assistant" && (
                <View className="flex-row items-center gap-3">
                  <View className="w-7 h-7 rounded-full bg-primary/10 items-center justify-center flex-shrink-0">
                    <LumiAnimation state="orb-loading" size={16} />
                  </View>
                  <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3">
                    <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm italic">
                      Thinking…
                    </Text>
                  </View>
                </View>
              )}
              {chatError && (
                <View className="bg-red-50 dark:bg-red-950/40 rounded-xl px-4 py-3">
                  <Text className="text-red-600 dark:text-red-400 text-sm">{chatError}</Text>
                </View>
              )}
              {aiConfigured && !isStreaming && (
                <Pressable
                  className="self-start ml-9 bg-primary rounded-2xl px-5 py-3 flex-row items-center gap-2 active:opacity-80 mt-1"
                  onPress={handleNext}
                  disabled={saving}
                >
                  <Sparkles size={14} color={COLORS.primaryForeground} />
                  <Text className="text-primary-foreground font-semibold text-sm">
                    {saving ? "Saving…" : "Set this up ✦"}
                  </Text>
                </Pressable>
              )}
            </ScrollView>

            <View className="flex-row items-end gap-2 px-4 py-3 border-t border-border dark:border-dark-border">
              <TextInput
                className="flex-1 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3 text-foreground dark:text-dark-foreground text-sm min-h-[44px] max-h-24"
                placeholder="e.g. Alert me to major AI news immediately…"
                placeholderTextColor={placeholder}
                value={input}
                onChangeText={setInput}
                onSubmitEditing={handleSend}
                returnKeyType="send"
                multiline
                editable={!isStreaming}
              />
              <Pressable
                className="w-11 h-11 rounded-full bg-primary items-center justify-center active:opacity-70 disabled:opacity-40 flex-shrink-0"
                onPress={handleSend}
                disabled={isStreaming || !input.trim()}
              >
                <Send size={18} color={COLORS.primaryForeground} />
              </Pressable>
            </View>

            <View className="px-4 pb-6 pt-2 flex-row gap-3">
              <Button
                label="Back"
                onPress={() => setMode("choose")}
                variant="secondary"
                fullWidth={false}
                style={{ flex: 1 }}
              />
              <Button
                label="Continue"
                onPress={handleNext}
                loading={saving}
                variant={aiConfigured ? "secondary" : "primary"}
                fullWidth={false}
                style={{ flex: 1 }}
              />
            </View>
          </KeyboardAvoidingView>
        )}

        {mode === "manual" && (
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-6 pb-10"
            showsVerticalScrollIndicator={false}
          >
            <View className="pt-8 pb-6">
              <Text className="text-2xl font-display text-primary dark:text-dark-foreground leading-tight mb-1">
                Notification channels
              </Text>
              <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm leading-relaxed">
                Choose where you want to receive your digest.
              </Text>
            </View>

            <View className="gap-3 mb-8">
              <Pressable
                onPress={() => setPushEnabled((v) => !v)}
                className={`flex-row items-center justify-between p-4 rounded-2xl border active:opacity-80 ${
                  pushEnabled
                    ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                    : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                }`}
              >
                <View className="flex-row items-center gap-3">
                  <Bell size={20} color={iconPrimary} />
                  <View>
                    <Text className="text-foreground dark:text-dark-foreground font-medium">
                      Push notifications
                    </Text>
                    <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                      Alerts on your device
                    </Text>
                  </View>
                </View>
                <View
                  className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                    pushEnabled ? "bg-primary border-primary" : "border-border dark:border-dark-border"
                  }`}
                >
                  {pushEnabled && <Text className="text-[8px] text-white font-bold">✓</Text>}
                </View>
              </Pressable>

              <Pressable
                onPress={() => setEmailEnabled((v) => !v)}
                className={`flex-row items-center justify-between p-4 rounded-2xl border active:opacity-80 ${
                  emailEnabled
                    ? "bg-primary/5 dark:bg-primary/15 border-primary/30"
                    : "bg-card dark:bg-dark-card border-border dark:border-dark-border"
                }`}
              >
                <View className="flex-row items-center gap-3">
                  <Bell size={20} color={iconPrimary} />
                  <View>
                    <Text className="text-foreground dark:text-dark-foreground font-medium">
                      Email digest
                    </Text>
                    <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
                      Daily email summary
                    </Text>
                  </View>
                </View>
                <View
                  className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                    emailEnabled ? "bg-primary border-primary" : "border-border dark:border-dark-border"
                  }`}
                >
                  {emailEnabled && <Text className="text-[8px] text-white font-bold">✓</Text>}
                </View>
              </Pressable>
            </View>
          </ScrollView>
        )}
      </View>

      {(mode === "manual" || mode === "choose") && (
        <View className="px-6 pb-8 pt-3 border-t border-border dark:border-dark-border bg-background/95 dark:bg-dark-background/95 flex-row gap-3">
          <Button
            label="Back"
            onPress={() => (mode === "manual" ? setMode("choose") : router.back())}
            variant="secondary"
            disabled={saving}
            fullWidth={false}
            style={{ flex: 1 }}
          />
          <Button
            label="Continue"
            onPress={handleNext}
            loading={saving}
            fullWidth={false}
            style={{ flex: 1 }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}
