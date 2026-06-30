import { useRef, useCallback, useState } from "react";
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
import { Send, Sparkles, Trash2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { streamChat } from "@/lib/stream-chat";
import { useChatStore } from "@/lib/chatStore";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LumiAnimation } from "@/components/LumiAnimation";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

const WELCOME_CONTENT =
  "Hi, I'm Lumi ✦ Ask me anything about today's news, or tell me what topics you want to explore. I'll synthesize intelligence from trusted sources.";

const WELCOME_ID = "lumi-welcome";

export default function ChatScreen() {
  const { messages, addMessage, updateLastMessage, clearHistory } = useChatStore();
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const { iconPrimary, iconMuted, placeholder } = useThemeColors();

  // The welcome message is shown when there are no persisted messages
  const displayMessages =
    messages.length === 0
      ? [{ id: WELCOME_ID, role: "assistant" as const, content: WELCOME_CONTENT, timestamp: 0 }]
      : messages;

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg = {
      id: Date.now().toString(),
      role: "user" as const,
      content: text,
      timestamp: Date.now(),
    };
    addMessage(userMsg);
    setInput("");
    setIsStreaming(true);
    setError(null);

    // Build the message history to send (exclude welcome message, include new user msg)
    const history = [
      ...messages.filter((m) => m.id !== WELCOME_ID),
      userMsg,
    ].map((m) => ({ role: m.role, content: m.content }));

    // Add placeholder assistant message for streaming
    const assistantId = `ai-${Date.now()}`;
    addMessage({ id: assistantId, role: "assistant", content: "", timestamp: Date.now(), isStreaming: true });

    let accumulated = "";

    try {
      await streamChat({
        messages: history,
        onDelta: (chunk) => {
          accumulated += chunk;
          updateLastMessage(accumulated, false);
          scrollRef.current?.scrollToEnd({ animated: false });
        },
        onDone: () => {
          updateLastMessage(accumulated, true);
          setIsStreaming(false);
          scrollRef.current?.scrollToEnd({ animated: true });
        },
        functionName: "chat",
      });
    } catch (e: unknown) {
      setIsStreaming(false);
      // Remove the empty assistant placeholder on error
      updateLastMessage("", true);
      setError((e instanceof Error ? e.message : null) ?? "Failed to reach Lumi. Please try again.");
    }
  }, [input, isStreaming, messages, addMessage, updateLastMessage]);

  function handleClearHistory() {
    Alert.alert(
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
          <Pressable onPress={handleClearHistory} className="p-1 active:opacity-70">
            <Trash2 size={18} color={iconMuted} />
          </Pressable>
        )}
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="p-4 gap-3"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {displayMessages.map((msg) => (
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
      </KeyboardAvoidingView>
    </View>
    </ErrorBoundary>
  );
}
