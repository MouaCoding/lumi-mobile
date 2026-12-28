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
import { PaperPlaneTilt, Trash } from "@/components/icons";
import * as Haptics from "expo-haptics";
import { useChatStore, type ChatMessage } from "@/features/chat/stores/chatStore";
import { useStreamingChat } from "@/features/chat/hooks/useStreamingChat";
import { stripDigestConfig } from "@/features/digest/types/digestConfig";
import { useApplyDigestConfig } from "@/features/preferences/hooks/useApplyDigestConfig";
import { submitOnEnter } from "@/lib/submitOnEnter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LumiAnimation, LumiPortrait } from "@/components/LumiAnimation";
import { Appear } from "@/components/Motion";
import { LumiAlert } from "@/components/ui/LumiAlert";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

const WELCOME_CONTENT =
  "Hi, I'm Lumi. Ask me anything about today's news, or tell me the topics, tone or schedule you want and I'll update your digest.";

const WELCOME_ID = "lumi-welcome";

export default function ChatScreen() {
  const { messages, addMessage, updateLastMessage, removeLastMessage, clearHistory } = useChatStore();
  const [input, setInput] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const applyDigestConfig = useApplyDigestConfig();
  const { iconMuted, placeholder } = useThemeColors();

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
      "warning",
      "Clear this chat?",
      "All its messages will be deleted from this device.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Clear chat",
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
        <View className="flex-1">
          <Text className="text-foreground dark:text-dark-foreground font-semibold text-base">
            Ask Lumi
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
            AI answers can be wrong. Double-check what matters.
          </Text>
        </View>
        {messages.length > 0 && (
          <Pressable onPress={handleClearHistory} accessibilityRole="button" accessibilityLabel="Clear conversation" hitSlop={8} className="p-1 active:opacity-70">
            <Trash size={20} color={iconMuted} />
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
          {messages.length === 0 && (
            <View className="items-center pt-4">
              <LumiAnimation state="hello" size={132} />
            </View>
          )}

          {displayMessages.filter((m) => m.content !== "").map((msg) => (
            <Appear
              key={msg.id}
              once={`chat-${msg.id}`}
              className={`flex-row ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <View className="mr-2 flex-shrink-0">
                  <LumiPortrait size={30} />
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
            </Appear>
          ))}

          {/* Streaming "Thinking…" indicator (only when no partial content yet) */}
          {isStreaming && (messages[messages.length - 1]?.content ?? "") === "" && (
            <Appear className="flex-row items-center gap-2">
              <LumiAnimation state="loading" size={52} />
              <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3">
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm italic">
                  Thinking…
                </Text>
              </View>
            </Appear>
          )}

          {confirmation && (
            <Appear>
              <LumiAlert tone="success" message={confirmation} />
            </Appear>
          )}

          {/* Error */}
          {error && (
            <Appear>
              <LumiAlert tone="danger" message={error} />
            </Appear>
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
            <PaperPlaneTilt size={20} weight="fill" color={COLORS.primaryForeground} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
    </ErrorBoundary>
  );
}
