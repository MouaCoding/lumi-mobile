import { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Send, Sparkles } from "lucide-react-native";
import { streamChat } from "@/lib/stream-chat";
import { LumiAnimation } from "@/components/LumiAnimation";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const WELCOME: ChatMessage = {
  id: "0",
  role: "assistant",
  content:
    "Hi, I'm Lumi ✦ Ask me anything about today's news, or tell me what topics you want to explore. I'll synthesize intelligence from trusted sources.",
};

export default function ChatScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const { iconPrimary, placeholder } = useThemeColors();

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setIsStreaming(true);
    setError(null);

    let accumulated = "";

    try {
      await streamChat({
        messages: next
          .filter((m) => m.id !== "0")
          .map((m) => ({ role: m.role, content: m.content })),
        onDelta: (chunk) => {
          accumulated += chunk;
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role === "assistant" && last.id.startsWith("ai-")) {
              return prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, content: accumulated } : m,
              );
            }
            return [...prev, { id: `ai-${Date.now()}`, role: "assistant", content: accumulated }];
          });
          scrollRef.current?.scrollToEnd({ animated: false });
        },
        onDone: () => {
          setIsStreaming(false);
          scrollRef.current?.scrollToEnd({ animated: true });
        },
        functionName: "chat",
      });
    } catch (e: any) {
      setIsStreaming(false);
      setError(e.message ?? "Failed to reach Lumi. Please try again.");
    }
  }, [input, isStreaming, messages]);

  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background" edges={["top", "bottom"]}>
      {/* Header */}
      <View className="px-5 py-4 border-b border-border dark:border-dark-border flex-row items-center gap-3">
        <Sparkles size={18} color={iconPrimary} />
        <View>
          <Text className="text-foreground dark:text-dark-foreground font-semibold text-base">
            Ask Lumi
          </Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">
            Powered by AI · grounded in trusted sources
          </Text>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="p-4 gap-3"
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

          {/* Streaming indicator */}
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
            <Send size={18} color="#f9f5f0" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
