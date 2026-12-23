import React, { useRef, useCallback, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { showAlert } from "@/lib/dialog";
import { Send, Sparkles, Trash2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useChatStore, type ChatMessage } from "@/features/chat/stores/chatStore";
import { useStreamingChat } from "@/features/chat/hooks/useStreamingChat";
import { stripDigestConfig } from "@/features/digest/types/digestConfig";
import { useApplyDigestConfig } from "@/features/preferences/hooks/useApplyDigestConfig";
import { submitOnEnter } from "@/lib/submitOnEnter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LumiAnimation } from "@/components/LumiAnimation";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

const WELCOME_CONTENT =
  "Hi, I'm Lumi ✦ Ask me anything about today's news, or tell me the topics, tone or schedule you want and I'll update your digest.";

const WELCOME_ID = "lumi-welcome";

export default function ChatScreen() {
  const { messages, addMessage, updateLastMessage, removeLastMessage, clearHistory } = useChatStore();
  const [input, setInput] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const applyDigestConfig = useApplyDigestConfig();
  const { iconPrimary, iconMuted, placeholder } = useThemeColors();

  const { send, isStreaming, error, setError } = useStreamingChat<ChatMessage>({
    messages,
    getRole: (m) => m.role,
    getContent: (m) => m.content,
    getId: (m) => m.id,
    welcomeId: WELCOME_ID,
    createUserMessage: (content) => ({
      id: Date.now().toString(),
      role: "user",
      content,
      timestamp: Date.now(),
    }),
    createAssistantPlaceholder: () => ({
      id: `ai-${Date.now()}`,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
    }),
    addMessage,
    updateLastMessage,
    removeLastMessage,
    onDelta: () => scrollRef.current?.scrollToEnd({ animated: false }),
    onStreamDone: (fullText) => {
      applyDigestConfig(fullText).then(setConfirmation);
      scrollRef.current?.scrollToEnd({ animated: true });
    },
  });

  // The welcome message is shown when there are no persisted messages
  const displayMessages =
    messages.length === 0
      ? [{ id: WELCOME_ID, role: "assistant" as const, content: WELCOME_CONTENT, timestamp: 0 }]
      : messages;

  const handleSend = useCallback(() => {
    const text = input.trim();
    if (!text || isStreaming) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput("");
    setConfirmation(null);
    send(text);
  }, [input, isStreaming, send]);

  function handleClearHistory() {
    showAlert(
      "Clear conversation?",
      "This will remove all messages from this chat.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            clearHistory();
            setError(null);
            setConfirmation(null);
          },
        },
      ],
    );
  }

  return (
    <ErrorBoundary>
    <View className="flex-1 bg-background dark:bg-dark-background">
      {/* Header */}
      <View className="px-5 py-4 border-b border-border dark:border-dark-border flex-row items-center gap-3">
        <Sparkles size={18} color={iconPrimary} />
        <View className="flex-1">
          <Text className="text-foreground dark:text-dark-foreground font-semibold text-base">
            Ask Lumi
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
            Powered by AI · grounded in trusted sources
          </Text>
        </View>
        {messages.length > 0 && (
          <Pressable onPress={handleClearHistory} accessibilityRole="button" accessibilityLabel="Clear conversation" className="p-1 active:opacity-70">
            <Trash2 size={18} color={iconMuted} />
          </Pressable>
        )}
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "web" ? undefined : "padding"}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="p-4 gap-3"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {displayMessages.filter((m) => m.content !== "").map((msg) => (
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
                  {stripDigestConfig(msg.content) || "All set."}
                </Text>
              </View>
            </View>
          ))}

          {/* Streaming "Thinking…" indicator (only when no partial content yet) */}
          {isStreaming && (messages[messages.length - 1]?.content ?? "") === "" && (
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

          {confirmation && (
            <Text accessibilityLiveRegion="polite" className="text-accent text-sm font-semibold pl-9">
              {confirmation}
            </Text>
          )}

          {/* Error */}
          {error && (
            <View className="bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900 rounded-xl px-4 py-3">
              <Text className="text-red-600 dark:text-red-400 text-sm">{error}</Text>
            </View>
          )}
        </ScrollView>

        {/* Input row */}
        <View className="flex-row items-end gap-2 px-4 py-3 border-t border-border dark:border-dark-border bg-background dark:bg-dark-background">
          <TextInput
            className="flex-1 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3 text-foreground dark:text-dark-foreground text-sm min-h-[44px] max-h-28"
            placeholder="Ask about today's news…"
            placeholderTextColor={placeholder}
            value={input}
            onChangeText={setInput}
            accessibilityLabel="Message Lumi"
            multiline
            {...submitOnEnter(handleSend)}
          />
          <Pressable
            className="w-11 h-11 rounded-full bg-primary items-center justify-center active:opacity-70 disabled:opacity-40 flex-shrink-0"
            onPress={handleSend}
            disabled={isStreaming || !input.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send"
          >
            <Send size={18} color={COLORS.primaryForeground} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
    </ErrorBoundary>
  );
}
