import { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Sparkles, Send, ChevronUp, ChevronDown } from 'lucide-react-native';
import { streamChat } from '@/lib/stream-chat';
import { parseDigestConfigFromMessage } from '@/lib/digest-config-types';
import type { DigestConfig } from '@/lib/digest-config-types';
import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/useThemeColors';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface Props {
  isOpen: boolean;
  onToggle: () => void;
  onConfigExtracted?: (config: DigestConfig) => void;
}

const INIT_MESSAGE: ChatMessage = {
  id: '0',
  role: 'assistant',
  content:
    "Hi! I'm Lumi ✦ Tell me what topics, tone, or schedule you'd like for your digest and I'll update your settings automatically.",
};

export function DigestAIChat({ isOpen, onToggle, onConfigExtracted }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([INIT_MESSAGE]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const { iconPrimary, iconMuted, placeholder } = useThemeColors();

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setIsStreaming(true);
    setError(null);

    let accumulated = '';

    try {
      await streamChat({
        messages: next.filter((m) => m.id !== '0').map((m) => ({ role: m.role, content: m.content })),
        onDelta: (chunk) => {
          accumulated += chunk;
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role === 'assistant' && last.id.startsWith('ai-')) {
              return prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, content: accumulated } : m
              );
            }
            return [...prev, { id: `ai-${Date.now()}`, role: 'assistant', content: accumulated }];
          });
          scrollRef.current?.scrollToEnd({ animated: false });
        },
        onDone: () => {
          setIsStreaming(false);
          const config = parseDigestConfigFromMessage(accumulated);
          if (config && onConfigExtracted) onConfigExtracted(config);
          scrollRef.current?.scrollToEnd({ animated: true });
        },
        functionName: 'chat',
      });
    } catch (e: any) {
      setIsStreaming(false);
      setError(e.message || 'Failed to reach Lumi');
    }
  }, [input, isStreaming, messages, onConfigExtracted]);

  return (
    <View className="bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl overflow-hidden">
      {/* Toggle row */}
      <Pressable
        className="flex-row items-center justify-between px-4 py-3 active:opacity-70"
        onPress={onToggle}
      >
        <View className="flex-row items-center gap-2">
          <Sparkles size={20} color={iconPrimary} />
          <Text className="text-foreground dark:text-dark-foreground font-semibold">Ask Lumi</Text>
          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs">· configure your digest</Text>
        </View>
        {isOpen ? <ChevronUp size={18} color={iconMuted} /> : <ChevronDown size={18} color={iconMuted} />}
      </Pressable>

      {isOpen && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* Messages */}
          <ScrollView
            ref={scrollRef}
            className="max-h-72 border-t border-border dark:border-dark-border"
            contentContainerClassName="p-3 gap-2"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          >
            {messages.map((msg) => (
              <View
                key={msg.id}
                className={`flex-row ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <View
                  className={`max-w-xs rounded-2xl px-3 py-2 ${
                    msg.role === 'user'
                      ? 'bg-primary'
                      : 'bg-muted dark:bg-dark-muted'
                  }`}
                >
                  <Text
                    className={`text-sm leading-relaxed ${
                      msg.role === 'user' ? 'text-primary-foreground' : 'text-foreground dark:text-dark-foreground'
                    }`}
                  >
                    {msg.content}
                  </Text>
                </View>
              </View>
            ))}
            {isStreaming && messages[messages.length - 1]?.role !== 'assistant' && (
              <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs italic">Lumi is thinking…</Text>
              </View>
            )}
            {error && (
              <View className="bg-red-50 dark:bg-red-950/40 rounded-xl px-3 py-2">
                <Text className="text-red-600 dark:text-red-400 text-xs">{error}</Text>
              </View>
            )}
          </ScrollView>

          {/* Input row */}
          <View className="flex-row items-center gap-2 border-t border-border dark:border-dark-border px-3 py-2">
            <TextInput
              className="flex-1 bg-background dark:bg-dark-muted rounded-xl px-3 py-2 text-foreground dark:text-dark-foreground text-sm"
              placeholder="e.g. Focus on AI and finance, casual tone…"
              placeholderTextColor={placeholder}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              editable={!isStreaming}
            />
            <Pressable
              className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-70 disabled:opacity-40"
              onPress={handleSend}
              disabled={isStreaming || !input.trim()}
            >
              <Send size={16} color="#faf7f5" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
